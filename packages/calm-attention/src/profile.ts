import type { SupportKind } from "./events";

import { FEATURE_NAMES, type LabelledWindow } from "./logistic";

/** What the extension has learned about one learner. It lives on their device and nowhere else. */
export type LearnerProfile = {
  checkins: { confirmed: number; shown: number };
  /** When drift was first evidenced in each of the last sessions, in ms from the lesson start. */
  driftOnsetsMs: number[];
  /** The learner's own probe answers with the window each was given for. Oldest are dropped first. */
  examples: LabelledWindow[];
  preferences: Preferences;
  selfCaught: number;
  sessions: number;
  /** Per support kind: how often it was chosen and followed by a reflection, and how much it helped. */
  supports: Partial<Record<SupportKind, { helped: number; tried: number }>>;
  version: 1;
};

export type Preferences = {
  /** A short break is offered this long into a lesson. */
  breakAfterMs: null | number;
  preferredSupport: null | SupportKind;
  /** Shifts the decider's log-odds: negative asks less often, positive more often. */
  sensitivity: number;
};

export const MAX_EXAMPLES = 200;
export const MAX_ONSETS = 10;
export const SENSITIVITY_LIMIT = 2;
const MIN_BREAK_MS = 60_000;
const MAX_BREAK_MS = 3_600_000;
const SUPPORT_KINDS: readonly SupportKind[] = [
  "continue",
  "reread_section",
  "worked_example",
  "practice",
  "hint",
  "noticing",
];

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

type Raw = Record<string, unknown>;

const isRecord = (v: unknown): v is Raw => typeof v === "object" && v !== null;
const finiteNumber = (v: unknown): null | number => (typeof v === "number" && Number.isFinite(v) ? v : null);
const count = (v: unknown): number => {
  const n = finiteNumber(v);
  return n !== null && n >= 0 ? Math.floor(n) : 0;
};
const isUnit = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1;
const isWeight = (v: unknown): v is number => typeof v === "number" && v > 0 && v <= 1;
const isLabel = (v: unknown): v is 0 | 1 => v === 0 || v === 1;
const isOnset = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0;

function parseExample(raw: unknown): LabelledWindow | null {
  if (!isRecord(raw)) {
    return null;
  }
  const { x, y, weight } = raw;
  const features: unknown = x;
  if (!Array.isArray(features) || features.length !== FEATURE_NAMES.length || !features.every(isUnit)) {
    return null;
  }
  if (!isLabel(y) || !isWeight(weight)) {
    return null;
  }
  return { x: [...features], y, weight };
}

function parseExamples(raw: unknown): LabelledWindow[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw
    .map(parseExample)
    .filter((e): e is LabelledWindow => e !== null)
    .slice(-MAX_EXAMPLES);
}

function parseSupport(raw: unknown): null | { helped: number; tried: number } {
  if (!isRecord(raw)) {
    return null;
  }
  const tried = count(raw.tried);
  const helped = finiteNumber(raw.helped);
  return { tried, helped: Math.min(tried, helped === null ? 0 : Math.max(0, helped)) };
}

function parseSupports(raw: unknown): LearnerProfile["supports"] {
  if (!isRecord(raw)) {
    return {};
  }
  const entries = SUPPORT_KINDS.flatMap((kind) => {
    const support = parseSupport(raw[kind]);
    return support === null ? [] : [[kind, support] as const];
  });
  return Object.fromEntries(entries);
}

function parseCheckins(raw: unknown): LearnerProfile["checkins"] {
  const c: Raw = isRecord(raw) ? raw : {};
  const shown = count(c.shown);
  return { shown, confirmed: Math.min(shown, count(c.confirmed)) };
}

function parsePreferences(raw: unknown): Preferences {
  const p: Raw = isRecord(raw) ? raw : {};
  const breakAfterMs = finiteNumber(p.breakAfterMs);
  const sensitivity = finiteNumber(p.sensitivity);
  return {
    preferredSupport: SUPPORT_KINDS.find((k) => k === p.preferredSupport && k !== "continue") ?? null,
    breakAfterMs:
      breakAfterMs !== null && breakAfterMs >= MIN_BREAK_MS && breakAfterMs <= MAX_BREAK_MS ? breakAfterMs : null,
    sensitivity: sensitivity === null ? 0 : Math.min(SENSITIVITY_LIMIT, Math.max(-SENSITIVITY_LIMIT, sensitivity)),
  };
}

function parseOnsets(raw: unknown): number[] {
  return Array.isArray(raw) ? raw.filter(isOnset).slice(-MAX_ONSETS) : [];
}

/** Reads a stored profile from untrusted JSON, keeping what is valid and an empty profile otherwise. */
export function parseProfile(raw: unknown): LearnerProfile {
  if (!isRecord(raw) || raw.version !== 1) {
    return emptyProfile();
  }
  return {
    version: 1,
    sessions: count(raw.sessions),
    examples: parseExamples(raw.examples),
    supports: parseSupports(raw.supports),
    checkins: parseCheckins(raw.checkins),
    selfCaught: count(raw.selfCaught),
    driftOnsetsMs: parseOnsets(raw.driftOnsetsMs),
    preferences: parsePreferences(raw.preferences),
  };
}
