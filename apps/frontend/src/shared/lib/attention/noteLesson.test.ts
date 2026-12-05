import type { ContentBlock } from "@calm/react";

import { describe, expect, it } from "vitest";

import type { AgentNote } from "@/shared/lib/attention/noteLesson";

import { noteToManifest, sectionMinutes } from "./noteLesson";

const explanation = (words: number): ContentBlock => ({
  type: "explanation",
  id: `e${words}`,
  content: Array.from({ length: words }, () => "word").join(" "),
});
const practice = (id: string): ContentBlock => ({ type: "practice", id, question: "What is 3/4 of 8?", answer: "6" });
const example: ContentBlock = {
  type: "worked_example",
  id: "w1",
  problem: "Compare 1/2 and 2/3",
  steps: [{ label: "Step 1", content: "Use a common denominator." }],
  final_answer: "2/3",
};

const note: AgentNote = {
  artefact_id: "art-1",
  plan_version_id: "plan-1",
  subtopic: "Comparing fractions",
  steps: [
    { step_id: "a", title: "Review", blocks: [explanation(60)] },
    { step_id: "b", title: null, blocks: [explanation(300), example] },
    { step_id: "c", title: "Try it", blocks: [practice("p1"), practice("p2")] },
  ],
};

describe("sectionMinutes", () => {
  it("is words at reading pace plus a minute per practice question, and at least one", () => {
    expect(sectionMinutes([explanation(60)])).toBe(1);
    expect(sectionMinutes([explanation(300)])).toBe(3);
    expect(sectionMinutes([explanation(100), practice("p"), practice("q")])).toBe(3);
    expect(sectionMinutes([])).toBe(1);
  });
});

describe("noteToManifest", () => {
  const manifest = noteToManifest(note);

  it("makes the note a section list, titling an untitled one", () => {
    expect(manifest.sections.map((s) => [s.id, s.title])).toEqual([
      ["a", "Review"],
      ["b", "Section 2"],
      ["c", "Try it"],
    ]);
    expect(manifest.title).toBe("Comparing fractions");
    expect(manifest.approved).toBe(true);
  });

  it("offers a reread of every section, the first worked example, the first practice, and the noticing pause", () => {
    const byKind = (kind: string) => manifest.actions.filter((a) => a.kind === kind);
    expect(byKind("reread").map((a) => a.sectionId)).toEqual(["a", "b", "c"]);
    expect(byKind("worked_example").map((a) => a.sectionId)).toEqual(["b"]);
    expect(byKind("practice").map((a) => a.sectionId)).toEqual(["c"]);
    expect(byKind("noticing_support")).toHaveLength(1);
    expect(manifest.actions.every((a) => a.status === "approved" && a.approvedVersion === "art-1")).toBe(true);
  });

  it("leaves out a support the note has no material for", () => {
    const plain = noteToManifest({ ...note, steps: [{ step_id: "a", title: "Only", blocks: [explanation(10)] }] });
    expect(plain.actions.map((a) => a.kind)).toEqual(["reread", "noticing_support"]);
  });

  it("lists the practice questions with their sections", () => {
    expect(manifest.practice).toEqual([
      { id: "p1", sectionId: "c", objectiveId: "plan-1" },
      { id: "p2", sectionId: "c", objectiveId: "plan-1" },
    ]);
  });
});
