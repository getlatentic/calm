import { describe, expect, it } from "vitest";

import { composerWords } from "./composerWords";

const idle = { busy: false, changing: null, started: false };

describe("composerWords", () => {
  it("invites a question or a material before the chat starts, then questions about the lesson", () => {
    expect(composerWords(idle).placeholder).toBe("Ask a question or make a material…");
    expect(composerWords({ ...idle, started: true }).placeholder).toBe("Ask about this lesson…");
  });

  it("asks what to change when something is attached", () => {
    expect(composerWords({ ...idle, started: true, changing: "Changing Quiz v2" }).placeholder).toBe(
      "Say what to change",
    );
  });

  it("says the message waits only while the agent is working", () => {
    expect(composerWords({ ...idle, busy: true }).hint).toBe("Will send when the agent is done");
    expect(composerWords(idle).hint).toBeNull();
  });
});
