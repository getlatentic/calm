import { describe, expect, it } from "vitest";

import { rowsWithSignIn, signInCardsSubtitle } from "./signInCards";

describe("rowsWithSignIn", () => {
  it("keeps the rows that have a username", () => {
    const rows = [{ username: "a" }, { username: null }];
    expect(rowsWithSignIn(rows)).toEqual([{ username: "a" }]);
    expect(rowsWithSignIn(undefined)).toEqual([]);
  });
});

describe("signInCardsSubtitle", () => {
  it("names the class, and the learners without a sign-in only when there are some", () => {
    expect(signInCardsSubtitle("Class A", 0)).toBe("Class A");
    expect(signInCardsSubtitle("Class A", 2)).toBe("Class A · 2 without a sign-in: reset one from the learner's page");
  });
});
