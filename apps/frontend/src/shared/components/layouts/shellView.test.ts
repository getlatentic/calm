import { expect, it } from "vitest";

import { chooseShell, type ShellFacts } from "./shellView";

const FACTS: ShellFacts = {
  pathname: "/research",
  passwordChangeRequired: false,
  actorLoading: false,
  isAdmin: false,
};
const choose = (facts: Partial<ShellFacts>) => chooseShell({ ...FACTS, ...facts }).kind;

it("asks for a new password before any page, packet or teacher frame", () => {
  expect(choose({ passwordChangeRequired: true, pathname: "/research/rater/h1/p1" })).toBe(
    "change-password",
  );
  expect(choose({ passwordChangeRequired: true, pathname: "/app/home" })).toBe("change-password");
});

it("draws a rater packet edge to edge, but not the rater's list page", () => {
  expect(choose({ pathname: "/research/rater/h2/packet" })).toBe("immersive");
  expect(choose({ pathname: "/research/rater/h1" })).toBe("research");
});

it("frames a teacher page for a teacher, needing a class", () => {
  expect(chooseShell({ ...FACTS, pathname: "/app" })).toEqual({ kind: "teacher", needsAClass: true });
  expect(chooseShell({ ...FACTS, pathname: "/app/lessons" })).toEqual({
    kind: "teacher",
    needsAClass: true,
  });
  expect(choose({ pathname: "/apple" })).toBe("research");
});

it("frames an admin's tools for an admin, or while the person loads, without needing a class", () => {
  expect(chooseShell({ ...FACTS, pathname: "/admin/users", isAdmin: true })).toEqual({
    kind: "teacher",
    needsAClass: false,
  });
  expect(chooseShell({ ...FACTS, pathname: "/admin/ops", actorLoading: true })).toEqual({
    kind: "teacher",
    needsAClass: false,
  });
  expect(choose({ pathname: "/admin/users" })).toBe("research");
});
