import type { SupportKind } from "./events";
import type { ProfileChange } from "./learner";
import type { LearnerProfile } from "./profile";

export type SuggestionId = "prefer_support" | "break_reminder" | "ask_less" | "ask_more";

/** A change to how the extension works for this learner, offered with the evidence behind it. */
export type Suggestion = {
  id: SuggestionId;
  title: string;
  detail: string;
  change: ProfileChange;
}

const SUPPORT_NAME: Record<SupportKind, string> = {
  continue: "Continuing",
  reread_section: "Rereading the section",
  worked_example: "The worked example",
  practice: "Practice questions",
  hint: "A hint",
  noticing: "A noticing pause",
};

const SENSITIVITY_STEP = 0.7;
const MIN_TRIES_TO_SUGGEST = 3;
const MIN_HELPED_SHARE = 2 / 3;
const MIN_CHECKINS_TO_JUDGE = 4;
const MAX_CONFIRMED_SHARE = 0.25;
const MIN_ONSETS = 2;
const MIN_SELF_REPORTS = 3;
const MIN_BREAK_MS = 120_000;
const BREAK_LEAD_MS = 60_000;
const BREAK_STEP_MS = 30_000;

const minutes = (ms: number): number => Math.round(ms / 6_000) / 10;
const halves = (n: number): string => String(Math.round(n * 2) / 2);

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2 : (sorted[mid] ?? 0);
}

type SupportRecord = { kind: SupportKind; tried: number; helped: number };

const helpedShare = (s: SupportRecord): number => s.helped / s.tried;

function preferSupport(profile: LearnerProfile): Suggestion | null {
  const records = (Object.entries(profile.supports) as [SupportKind, { tried: number; helped: number }][]).map(([kind, s]) => ({ kind, ...s }));
  const candidates = records.filter((s) => s.tried >= MIN_TRIES_TO_SUGGEST && helpedShare(s) >= MIN_HELPED_SHARE && s.kind !== profile.preferences.preferredSupport);
  const best = candidates.reduce<SupportRecord | null>((top, s) => (top === null || helpedShare(s) > helpedShare(top) ? s : top), null);
  if (best === null) return null;
  return {
    id: "prefer_support",
    title: `Offer “${SUPPORT_NAME[best.kind].toLowerCase()}” first`,
    detail: `${SUPPORT_NAME[best.kind]} helped ${halves(best.helped)} of the ${best.tried} times you tried it.`,
    change: { preferences: { preferredSupport: best.kind } },
  };
}

function breakReminder(profile: LearnerProfile): Suggestion | null {
  const onsets = profile.driftOnsetsMs;
  if (onsets.length < MIN_ONSETS || profile.preferences.breakAfterMs !== null) return null;
  const typical = median(onsets);
  const breakAt = Math.max(MIN_BREAK_MS, Math.round((typical - BREAK_LEAD_MS) / BREAK_STEP_MS) * BREAK_STEP_MS);
  return {
    id: "break_reminder",
    title: `Offer a short break about ${minutes(breakAt)} minutes in`,
    detail: `Your attention first drifted around minute ${minutes(typical)} in your last ${onsets.length} sessions.`,
    change: { preferences: { breakAfterMs: breakAt } },
  };
}

function askLess(profile: LearnerProfile): Suggestion | null {
  const { shown, confirmed } = profile.checkins;
  const { sensitivity } = profile.preferences;
  if (shown < MIN_CHECKINS_TO_JUDGE || confirmed / shown > MAX_CONFIRMED_SHARE) return null;
  return {
    id: "ask_less",
    title: "Ask about attention less often",
    detail: `Your answers matched the check-in ${confirmed} of ${shown} times.`,
    change: { preferences: { sensitivity: sensitivity - SENSITIVITY_STEP } },
  };
}

function askMore(profile: LearnerProfile): Suggestion | null {
  const { shown } = profile.checkins;
  const { selfCaught } = profile;
  if (selfCaught < MIN_SELF_REPORTS || shown * 2 >= selfCaught) return null;
  return {
    id: "ask_more",
    title: "Ask about attention more often",
    detail: `You noticed your mind wandering ${selfCaught} times yourself, and check-ins came ${shown} times.`,
    change: { preferences: { sensitivity: profile.preferences.sensitivity + SENSITIVITY_STEP } },
  };
}

/** What the learner's own history supports changing. Each one is optional and applied only on their say-so. */
export function suggest(profile: LearnerProfile): Suggestion[] {
  const checkinSuggestion = askLess(profile) ?? askMore(profile);
  return [preferSupport(profile), breakReminder(profile), checkinSuggestion].filter((s): s is Suggestion => s !== null);
}
