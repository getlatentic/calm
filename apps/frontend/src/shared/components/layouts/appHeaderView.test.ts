import { expect, it } from "vitest";

import { appHeaderView } from "./appHeaderView";

it("hides the bar where the page carries its own header", () => {
  const paths = [
    "/",
    "/sign-in",
    "/teach",
    "/research",
    "/research/rater/h1/abc",
    "/app/x",
    "/admin",
    "/learn/pack-runner",
    "/study/a",
    "/try/b",
  ];
  paths.forEach((path) => {
    expect(appHeaderView(path)).toEqual({ kind: "hidden" });
  });
});

it("shows the Research link elsewhere, active under experiments", () => {
  expect(appHeaderView("/other")).toEqual({
    kind: "shown",
    links: [{ href: "/research", title: "Research", active: false }],
  });
  expect(appHeaderView("/experiments/x")).toEqual({
    kind: "shown",
    links: [{ href: "/research", title: "Research", active: true }],
  });
});
