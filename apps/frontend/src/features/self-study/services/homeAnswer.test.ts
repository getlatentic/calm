import { describe, expect, it } from "vitest";

import type { Topic } from "@/features/self-study/api/selfStudy";

import { resolveHomeAnswer } from "./homeAnswer";

const topic = (id: string, title: string) => ({ plan_version_id: id, title, topic: null }) as unknown as Topic;
const fractions = topic("a", "Equivalent fractions");
const others = Array.from({ length: 8 }, (_, i) => topic(`o${i}`, `Rivers ${i}`));

describe("resolveHomeAnswer", () => {
  it("says nothing before a request, or for an empty one", () => {
    expect(resolveHomeAnswer(null, [fractions]).kind).toBe("notAskedYet");
    expect(resolveHomeAnswer("", [fractions]).kind).toBe("notAskedYet");
  });

  it("offers the one matching lesson", () => {
    expect(resolveHomeAnswer("equivalent fractions", [fractions, ...others])).toMatchObject({
      kind: "matches",
      intro: "This lesson matches:",
      lessons: [fractions],
    });
  });

  it("offers the first six ready lessons when nothing matches", () => {
    const answer = resolveHomeAnswer("volcanoes", [fractions, ...others]);
    expect(answer.kind).toBe("noMatch");
    expect(answer.kind === "noMatch" && answer.lessons).toHaveLength(6);
  });
});
