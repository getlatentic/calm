import { expect, it } from "vitest";

import { activeNavHref } from "./researchNav";

it("lights Studies on the home and under a study", () => {
  expect(activeNavHref("/research")).toBe("/research");
  expect(activeNavHref("/research/investigations/i1")).toBe("/research");
});

it("lights Experiments for an experiment, its rubric forms and its story", () => {
  const paths = [
    "/research/experiments",
    "/research/experiments/e1",
    "/research/h1/x",
    "/research/h2",
    "/research/story/s",
  ];
  paths.forEach((path) => {
    expect(activeNavHref(path)).toBe("/research/experiments");
  });
});

it("lights Setup for schools and learners, Plugins and Ops for their own pages", () => {
  expect(activeNavHref("/admin/schools/s1")).toBe("/admin/schools");
  expect(activeNavHref("/admin/learners")).toBe("/admin/schools");
  expect(activeNavHref("/research/plugins")).toBe("/research/plugins");
  expect(activeNavHref("/admin/ops/jobs")).toBe("/admin/ops");
});

it("lights nothing for a page no tab owns, and matches whole path segments only", () => {
  expect(activeNavHref("/research/unowned")).toBeNull();
  expect(activeNavHref("/research/pluginsx")).toBeNull();
  expect(activeNavHref("/app/home")).toBeNull();
});
