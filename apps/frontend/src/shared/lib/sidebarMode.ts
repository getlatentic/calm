export type SidebarCollapsible = "offcanvas" | "icon" | "none"

export type SidebarMode =
  | { kind: "static" }
  | { kind: "mobile" }
  | { kind: "desktop"; collapsedMode: SidebarCollapsible | "" }

/** How the sidebar is drawn: fixed in place, as a sheet on a phone, or collapsible beside the page. */
export function resolveSidebarMode(input: {
  collapsible: SidebarCollapsible
  isMobile: boolean
  state: "expanded" | "collapsed"
}): SidebarMode {
  if (input.collapsible === "none") return { kind: "static" }
  if (input.isMobile) return { kind: "mobile" }
  return { kind: "desktop", collapsedMode: input.state === "collapsed" ? input.collapsible : "" }
}
