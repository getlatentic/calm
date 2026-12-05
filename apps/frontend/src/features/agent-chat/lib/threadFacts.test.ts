import { describe, expect, it } from "vitest";

import { threadFacts } from "./threadFacts";

describe("threadFacts", () => {
  it("offers to start only when idle and able to", () => {
    expect(threadFacts("idle", true).offersStart).toBe(true);
    expect(threadFacts("idle", false).offersStart).toBe(false);
    expect(threadFacts("writing", true).offersStart).toBe(false);
  });

  it("names how a draft ended, and only then", () => {
    expect(threadFacts("failed", true).ended).toBe("failed");
    expect(threadFacts("stopped", true).ended).toBe("stopped");
    expect(threadFacts("done", true).ended).toBeNull();
  });

  it("shows the made block or the held list, never both", () => {
    (["idle", "writing", "done", "failed", "stopped"] as const).forEach((phase) => {
      const facts = threadFacts(phase, true);
      expect(facts.isDone).not.toBe(facts.showsHeld);
    });
  });

  it("marks writing", () => {
    expect(threadFacts("writing", true).isWriting).toBe(true);
    expect(threadFacts("done", true).isWriting).toBe(false);
  });
});
