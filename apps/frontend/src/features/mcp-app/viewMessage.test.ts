import { describe, expect, it } from "vitest";

import { commentFromMessage } from "./viewMessage";

const params = (meta: unknown) => ({
  role: "user",
  content: [{ type: "text", text: "  Simpler.  ", _meta: meta }],
});

describe("commentFromMessage", () => {
  it("takes the text and where the teacher pointed", () => {
    const comment = commentFromMessage(
      params({
        highlight: {
          selected_text: "3/4",
          step_id: "s2",
          block_id: "b1",
          junk: "x",
          path: 7,
        },
      }),
      "AT-1",
    );

    expect(comment).toEqual({
      contentId: "AT-1",
      text: "Simpler.",
      highlight: { selected_text: "3/4", step_id: "s2", block_id: "b1" },
    });
  });

  it("has no highlight when no text was selected", () => {
    expect(
      commentFromMessage(params({ highlight: null }), "AT-1")?.highlight,
    ).toBeNull();
    expect(commentFromMessage(params(undefined), "AT-1")?.highlight).toBeNull();
    expect(
      commentFromMessage(params({ highlight: { step_id: "s2" } }), "AT-1")
        ?.highlight,
    ).toBeNull();
  });

  it("is none without text or without content to name", () => {
    expect(
      commentFromMessage({ content: [{ type: "text", text: " " }] }, "AT-1"),
    ).toBeNull();
    expect(commentFromMessage(params(undefined), undefined)).toBeNull();
    expect(commentFromMessage("nope", "AT-1")).toBeNull();
  });
});
