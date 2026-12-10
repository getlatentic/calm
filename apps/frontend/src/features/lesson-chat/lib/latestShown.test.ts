import { describe, expect, it } from "vitest";

import type { Line } from "@/features/content-chat/transcript";

import { latestShown } from "./latestShown";

const view = (id: string, tool: string, content_id: string, version: null | number): Line => ({
  id,
  from: "view",
  tool,
  input: { content_id },
  version,
});

describe("latestShown", () => {
  it("is the last content the chat showed while the page watched, at that version", () => {
    const lines: Line[] = [
      view("e1", "show_content", "AT-1", 1),
      { id: "e2", from: "note", text: "Saved." },
      view("e3", "show_content", "AT-2", 3),
      view("e4", "choose_version", "AT-1", null),
    ];
    expect(latestShown({ lines, pastLines: 0 })).toEqual({ contentId: "AT-2", version: 3, lineId: "e3" });
  });

  it("leaves shut what the chat showed in its past, and everything until the past has arrived", () => {
    const lines: Line[] = [view("e1", "show_content", "AT-1", 1)];
    expect(latestShown({ lines, pastLines: 1 })).toBeNull();
    expect(latestShown({ lines, pastLines: null })).toBeNull();
  });

  it("is none when nothing was shown, or the version is not known", () => {
    expect(latestShown({ lines: [], pastLines: 0 })).toBeNull();
    expect(latestShown({ lines: [view("e1", "show_content", "AT-1", null)], pastLines: 0 })).toBeNull();
  });
});
