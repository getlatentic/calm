import { describe, expect, it } from "vitest";

import type { ViewComment } from "@/features/mcp-app/viewMessage";

import type { Material } from "./attachments";

import { commentAsMessage } from "./pickedVersion";

const deck: Material = {
  contentId: "AT-1",
  type: "slide-deck",
  label: "Slide deck",
  approvedVersion: 1,
  newestVersion: 3,
  status: "pending",
};

const comment = (over: Partial<ViewComment>): ViewComment => ({
  contentId: "AT-1",
  text: "Change v2.",
  highlight: null,
  baseVersion: null,
  ...over,
});

describe("commentAsMessage", () => {
  it("sends a page's text alone when the page is about no one material, such as the plan step", () => {
    expect(commentAsMessage(comment({ contentId: null, text: "Write the lesson plan." }), [deck])).toEqual({
      text: "Write the lesson plan.",
      attached: [],
    });
  });

  it("attaches the version a page chose", () => {
    expect(commentAsMessage(comment({ baseVersion: 2 }), [deck])).toEqual({
      text: "Change v2.",
      attached: [{ contentId: "AT-1", version: 2 }],
    });
  });

  it("attaches the newest version when the page chose none, and quotes what was selected", () => {
    const given = comment({ text: "Simpler.", highlight: { selected_text: "3/4" } });
    expect(commentAsMessage(given, [deck])).toEqual({
      text: 'About "3/4": Simpler.',
      attached: [{ contentId: "AT-1", version: 3 }],
    });
  });

  it("attaches the version open beside the chat when the page chose none", () => {
    const open = { contentId: "AT-1", version: 2 };
    expect(commentAsMessage(comment({ text: "Simpler." }), [deck], open)?.attached).toEqual([open]);
    expect(
      commentAsMessage(comment({ text: "Simpler." }), [deck], { contentId: "AT-9", version: 2 })?.attached,
    ).toEqual([{ contentId: "AT-1", version: 3 }]);
  });

  it("is none for a page about content that is not a material of the lesson", () => {
    expect(commentAsMessage(comment({ contentId: "AT-elsewhere" }), [deck])).toBeNull();
  });
});
