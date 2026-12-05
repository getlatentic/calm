import type { GazeFeatures, SupportKind, ThoughtState } from "./events";

import { featureVector, fitLogistic, type Model } from "./logistic";
import {
  emptyProfile,
  type LearnerProfile,
  MAX_EXAMPLES,
  MAX_ONSETS,
  type Preferences,
  SENSITIVITY_LIMIT,
} from "./profile";

/** How much each kind of answer is trusted as a label of what the window was like. */
const LABEL_WEIGHT = { random: 1, detector_triggered: 0.5, self_caught: 0.5 } as const;
export type LabelOrigin = keyof typeof LABEL_WEIGHT;

/** A support kind needs this many tries before its record can change what is recommended. */
const MIN_TRIES = 2;
const MIN_RATE = 0.6;

export type ProfileChange = { preferences: Partial<Preferences> };

/**
 * The learner's profile and the model fitted to it. Every observation updates the profile and
 * tells the owner, who stores it; nothing here reads a clock or the network.
 */
export class LearnerModel {
  get profile(): LearnerProfile {
    return this.current;
  }
  private current: LearnerProfile;

  private fitted: Model | null = null;

  constructor(
    profile: LearnerProfile = emptyProfile(),
    private readonly onChange: (profile: LearnerProfile) => void = () => {},
  ) {
    this.current = profile;
  }

  applyChange(change: ProfileChange): void {
    const preferences = { ...this.current.preferences, ...change.preferences };
    preferences.sensitivity = Math.min(SENSITIVITY_LIMIT, Math.max(-SENSITIVITY_LIMIT, preferences.sensitivity));
    this.update({ preferences });
  }

  endSession(driftOnsetMs: null | number): void {
    const onsets =
      driftOnsetMs === null
        ? this.current.driftOnsetsMs
        : [...this.current.driftOnsetsMs, driftOnsetMs].slice(-MAX_ONSETS);
    this.update({ sessions: this.current.sessions + 1, driftOnsetsMs: onsets });
  }

  /** How often a support helped when tried, smoothed so one try does not read as certainty. */
  helpedRate(kind: SupportKind): number {
    const s = this.current.supports[kind];
    return ((s?.helped ?? 0) + 1) / ((s?.tried ?? 0) + 2);
  }

  /** The decision model for this learner: the prior, moved by their labelled windows. */
  model(): Model {
    this.fitted ??= fitLogistic(this.current.examples);
    return this.fitted;
  }

  observeCheckin(): void {
    this.update({ checkins: { ...this.current.checkins, shown: this.current.checkins.shown + 1 } });
  }

  observeCheckinConfirmed(): void {
    const { shown, confirmed } = this.current.checkins;
    this.update({ checkins: { shown, confirmed: Math.min(shown, confirmed + 1) } });
  }

  observeSelfCaught(): void {
    this.update({ selfCaught: this.current.selfCaught + 1 });
  }

  /** `helped` is 1 for "yes", 0.5 for "somewhat" and 0 for "no". */
  observeSupport(kind: SupportKind, helped: number): void {
    if (kind === "continue") {
      return;
    }
    const before = this.current.supports[kind] ?? { tried: 0, helped: 0 };
    this.update({
      supports: { ...this.current.supports, [kind]: { tried: before.tried + 1, helped: before.helped + helped } },
    });
  }

  /** A probe or a report said what the learner was thinking while this window was observed. */
  observeThought(features: GazeFeatures, thought: ThoughtState, origin: LabelOrigin): boolean {
    if (thought === "unsure") {
      return false;
    }
    const example = {
      x: featureVector(features),
      y: thought === "task_unrelated" ? (1 as const) : (0 as const),
      weight: LABEL_WEIGHT[origin],
    };
    this.update({ examples: [...this.current.examples, example].slice(-MAX_EXAMPLES) }, true);
    return true;
  }

  /** Support kinds to recommend first: the learner's chosen one, then what has helped them most. */
  ranking(): SupportKind[] {
    const learned = (Object.keys(this.current.supports) as SupportKind[])
      .filter((k) => (this.current.supports[k]?.tried ?? 0) >= MIN_TRIES && this.helpedRate(k) >= MIN_RATE)
      .sort((a, b) => this.helpedRate(b) - this.helpedRate(a));
    const preferred = this.current.preferences.preferredSupport;
    return preferred === null ? learned : [preferred, ...learned.filter((k) => k !== preferred)];
  }

  reset(): void {
    this.current = emptyProfile();
    this.fitted = null;
    this.onChange(this.current);
  }

  private update(next: Partial<LearnerProfile>, refit = false): void {
    this.current = { ...this.current, ...next };
    if (refit) {
      this.fitted = null;
    }
    this.onChange(this.current);
  }
}
