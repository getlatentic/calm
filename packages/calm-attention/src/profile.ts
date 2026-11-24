import type { SupportKind } from "./events";
import { FEATURE_NAMES, type LabelledWindow } from "./logistic";

/** What the extension has learned about one learner. It lives on their device and nowhere else. */
export interface LearnerProfile {
  version: 1;
  sessions: number;
  /** The learner's own probe answers with the window each was given for. Oldest are dropped first. */
  examples: LabelledWindow[];
  /** Per support kind: how often it was chosen and followed by a reflection, and how much it helped. */
  supports: Partial<Record<SupportKind, { tried: number; helped: number }>>;
  checkins: { shown: number; confirmed: number };
  selfCaught: number;
  /** When drift was first evidenced in each of the last sessions, in ms from the lesson start. */
  driftOnsetsMs: number[];
  preferences: Preferences;
}

export interface Preferences {
  preferredSupport: SupportKind | null;
  /** A short break is offered this long into a lesson. */
  breakAfterMs: number | null;
  /** Shifts the decider's log-odds: negative asks less often, positive more often. */
  sensitivity: number;
}

export const MAX_EXAMPLES = 200;
export const MAX_ONSETS = 10;
export const SENSITIVITY_LIMIT = 2;
export const SUPPORT_KINDS: readonly SupportKind[] = ["continue", "reread_section", "worked_example", "practice", "hint", "noticing"];

export function emptyProfile(): LearnerProfile {
  return {
    version: 1,
    sessions: 0,
    examples: [],
    supports: {},
    checkins: { shown: 0, confirmed: 0 },
    selfCaught: 0,
    driftOnsetsMs: [],
    preferences: { preferredSupport: null, breakAfterMs: null, sensitivity: 0 },
  };
}

const count = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);

function parseExample(raw: unknown): LabelledWindow | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { x, y, weight } = raw as { x?: unknown; y?: unknown; weight?: unknown };
  const valid = Array.isArray(x) && x.length === FEATURE_NAMES.length && x.every((v) => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1);
  if (!valid || (y !== 0 && y !== 1) || typeof weight !== "number" || !(weight > 0 && weight <= 1)) return null;
  return { x: [...(x as number[])], y, weight };
}

/** Reads a stored profile from untrusted JSON, keeping what is valid and an empty profile otherwise. */
export function parseProfile(raw: unknown): LearnerProfile {
  const fresh = emptyProfile();
  if (typeof raw !== "object" || raw === null || (raw as { version?: unknown }).version !== 1) return fresh;
  const r = raw as Record<string, unknown>;
  const examples = Array.isArray(r.examples) ? r.examples.map(parseExample).filter((e): e is LabelledWindow => e !== null).slice(-MAX_EXAMPLES) : [];
  const supports: LearnerProfile["supports"] = {};
  if (typeof r.supports === "object" && r.supports !== null) {
    for (const kind of SUPPORT_KINDS) {
      const s = (r.supports as Record<string, { tried?: unknown; helped?: unknown } | undefined>)[kind];
      if (s !== undefined && s !== null) supports[kind] = { tried: count(s.tried), helped: Math.min(count(s.tried), Number.isFinite(s.helped) ? Math.max(0, Number(s.helped)) : 0) };
    }
  }
  const c = (typeof r.checkins === "object" && r.checkins !== null ? r.checkins : {}) as { shown?: unknown; confirmed?: unknown };
  const p = (typeof r.preferences === "object" && r.preferences !== null ? r.preferences : {}) as Partial<Record<keyof Preferences, unknown>>;
  const shown = count(c.shown);
  return {
    version: 1,
    sessions: count(r.sessions),
    examples,
    supports,
    checkins: { shown, confirmed: Math.min(shown, count(c.confirmed)) },
    selfCaught: count(r.selfCaught),
    driftOnsetsMs: Array.isArray(r.driftOnsetsMs) ? r.driftOnsetsMs.filter((v): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0).slice(-MAX_ONSETS) : [],
    preferences: {
      preferredSupport: SUPPORT_KINDS.find((k) => k === p.preferredSupport && k !== "continue") ?? null,
      breakAfterMs: typeof p.breakAfterMs === "number" && Number.isFinite(p.breakAfterMs) && p.breakAfterMs >= 60_000 && p.breakAfterMs <= 3_600_000 ? p.breakAfterMs : null,
      sensitivity: typeof p.sensitivity === "number" && Number.isFinite(p.sensitivity) ? Math.min(SENSITIVITY_LIMIT, Math.max(-SENSITIVITY_LIMIT, p.sensitivity)) : 0,
    },
  };
}
