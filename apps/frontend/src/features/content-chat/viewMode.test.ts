import { describe, expect, it } from "vitest";

import type { Line } from "./transcript";

import { viewMode } from "./viewMode";

type ViewLine = Extract<Line, { from: "view" }>;
const line = (extra: Partial<ViewLine> = {}): ViewLine => ({
  id: "v",
  from: "view",
  tool: "show_content",
  input: { content_id: "A", version: 3 },
  version: 3,
  ...extra,
});
const base = { open: true, shown: false, name: "Slides", canOpenBeside: false };

describe("viewMode", () => {
  it("is a card that opens the content when the page shows content beside the chat", () => {
    expect(viewMode({ ...base, line: line(), canOpenBeside: true })).toEqual({
      kind: "card",
      contentId: "A",
      version: 3,
      name: "Slides",
    });
    expect(viewMode({ ...base, line: line(), canOpenBeside: true, name: undefined })).toMatchObject({
      name: "Material",
    });
  });
  it("keeps the version picker a page even beside the chat", () => {
    expect(viewMode({ ...base, line: line({ tool: "choose_version" }), canOpenBeside: true })).toEqual({
      kind: "picker",
      heading: "Choose a version",
    });
  });
  it("is a button for an earlier view until it is shown", () => {
    expect(viewMode({ ...base, line: line(), open: false })).toEqual({ kind: "collapsed", label: "Show Slides" });
    expect(viewMode({ ...base, line: line(), open: false, name: undefined })).toEqual({
      kind: "collapsed",
      label: "Show the content",
    });
    expect(viewMode({ ...base, line: line({ tool: "choose_version" }), open: false })).toEqual({
      kind: "collapsed",
      label: "Show the versions",
    });
    expect(viewMode({ ...base, line: line(), open: false, shown: true })).toMatchObject({ kind: "content" });
  });
  it("names the content and its version in the open view", () => {
    expect(viewMode({ ...base, line: line() })).toEqual({
      kind: "content",
      heading: "Slides now · version 3",
      contentId: "A",
      version: 3,
    });
    expect(viewMode({ ...base, line: line({ version: null, input: { content_id: "A" } }), name: undefined })).toEqual({
      kind: "content",
      heading: "The content now",
      contentId: "A",
      version: null,
    });
  });
  it("reads only a whole version number from the input", () => {
    expect(viewMode({ ...base, line: line({ input: { content_id: "A", version: 0 } }) })).toMatchObject({
      version: null,
    });
    expect(viewMode({ ...base, line: line({ input: { content_id: "A", version: 1.5 } }) })).toMatchObject({
      version: null,
    });
  });
});
