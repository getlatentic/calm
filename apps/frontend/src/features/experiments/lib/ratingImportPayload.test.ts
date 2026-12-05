import { describe, expect, it } from "vitest";

import { parseRatingImport } from "./ratingImportPayload";

describe("parseRatingImport", () => {
  it("reads a bare array and an object with ratings", () => {
    expect(parseRatingImport('[{"packet_code":"P","rater_name":"R","overall_score":3}]')).toMatchObject({
      rows: [{ packet_code: "P" }],
    });
    expect(parseRatingImport('{"ratings":[{"packet_code":"Q"}]}')).toMatchObject({ rows: [{ packet_code: "Q" }] });
  });
  it("rejects anything else with a message", () => {
    expect(parseRatingImport('{"a":1}')).toEqual({ error: "Expected an array of rating rows." });
    expect(parseRatingImport("null")).toEqual({ error: "Expected an array of rating rows." });
    expect("error" in parseRatingImport("{oops")).toBe(true);
  });
});
