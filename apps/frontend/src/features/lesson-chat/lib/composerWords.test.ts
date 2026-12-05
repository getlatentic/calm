import { describe, expect, it } from "vitest";

import { composerWords } from "./composerWords";

describe("composerWords", () => {
  it("asks what to change when something is attached", () => {
    expect(composerWords("Changing Quiz v2", false).placeholder).toBe("Say what to change");
    expect(composerWords(null, false).placeholder).toBe("Ask for a material, or a change");
  });

  it("says the message waits only while the agent is working", () => {
    expect(composerWords(null, true).hint).toBe("Will send when the agent is done");
    expect(composerWords(null, false).hint).toBeNull();
  });
});
