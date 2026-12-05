import { expect, it } from "vitest";

import { resolveSidebarMode } from "./sidebarMode";

it("keeps a non-collapsible sidebar in place on every screen, before the phone check", () => {
  expect(resolveSidebarMode({ collapsible: "none", isMobile: true, state: "collapsed" })).toEqual({ kind: "static" });
  expect(resolveSidebarMode({ collapsible: "none", isMobile: false, state: "expanded" })).toEqual({ kind: "static" });
});

it("draws a collapsible sidebar as a sheet on a phone", () => {
  expect(resolveSidebarMode({ collapsible: "icon", isMobile: true, state: "expanded" })).toEqual({ kind: "mobile" });
});

it("collapses the desktop sidebar the way it was asked to, only while collapsed", () => {
  expect(resolveSidebarMode({ collapsible: "icon", isMobile: false, state: "collapsed" })).toEqual({
    kind: "desktop",
    collapsedMode: "icon",
  });
  expect(resolveSidebarMode({ collapsible: "offcanvas", isMobile: false, state: "collapsed" })).toEqual({
    kind: "desktop",
    collapsedMode: "offcanvas",
  });
  expect(resolveSidebarMode({ collapsible: "offcanvas", isMobile: false, state: "expanded" })).toEqual({
    kind: "desktop",
    collapsedMode: "",
  });
});
