export type SidebarCollapsible = "icon" | "none" | "offcanvas";

export type SidebarMode =
  { collapsedMode: "" | SidebarCollapsible; kind: "desktop" } | { kind: "mobile" } | { kind: "static" };

/** How the sidebar is drawn: fixed in place, as a sheet on a phone, or collapsible beside the page. */
export function resolveSidebarMode(input: {
  collapsible: SidebarCollapsible;
  isMobile: boolean;
  state: "collapsed" | "expanded";
}): SidebarMode {
  if (input.collapsible === "none") {
    return { kind: "static" };
  }
  if (input.isMobile) {
    return { kind: "mobile" };
  }
  return { kind: "desktop", collapsedMode: input.state === "collapsed" ? input.collapsible : "" };
}
