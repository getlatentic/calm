import { describe, expect, it } from "vitest";

import { VIEW_TOOLS, callForView, versionOf } from "./viewCalls";

const SHOWN = { content_id: "AT-1" };

describe("callForView", () => {
  it("allows the three tools and no other", () => {
    expect([...VIEW_TOOLS]).toEqual(["comment_on_content", "conversation_state", "show_content"]);
    for (const name of ["start_draft", "submit_draft", "add_part", "revise_part", "read_draft"]) {
      expect(() => callForView({ name }, SHOWN)).toThrow("may not call");
    }
  });

  it("fixes the content to the one shown, whatever the view names", () => {
    const call = callForView(
      { name: "conversation_state", arguments: { content_id: "AT-OTHER" } },
      SHOWN
    );

    expect(call).toEqual({ name: "conversation_state", arguments: { content_id: "AT-1" } });
  });

  it("passes a comment's text and where it points, and nothing else", () => {
    const call = callForView(
      {
        name: "comment_on_content",
        arguments: {
          comment: "Simpler.",
          unit_id: "s2",
          path: "worked_examples.0.answer",
          selected_text: "3/4",
          content_id: "AT-OTHER",
          draft_id: "CDR-1",
        },
      },
      SHOWN
    );

    expect(call.arguments).toEqual({
      comment: "Simpler.",
      unit_id: "s2",
      path: "worked_examples.0.answer",
      selected_text: "3/4",
      content_id: "AT-1",
    });
  });

  it("drops an argument that is not text, and arguments a read does not take", () => {
    expect(
      callForView({ name: "comment_on_content", arguments: { comment: "x", path: 7 } }, SHOWN)
        .arguments
    ).toEqual({ comment: "x", content_id: "AT-1" });
    expect(
      callForView({ name: "show_content", arguments: { comment: "x", path: "p" } }, SHOWN).arguments
    ).toEqual({ content_id: "AT-1" });
  });
});

describe("versionOf", () => {
  it("reads the version of a conversation's state", () => {
    expect(versionOf({ structuredContent: { version: 3, working: false } })).toBe(3);
    expect(versionOf({ structuredContent: { working: false } })).toBeNull();
    expect(versionOf({})).toBeNull();
    expect(versionOf({ structuredContent: "3" })).toBeNull();
  });
});
