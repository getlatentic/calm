export type ResearchNavItem = { href: string; label: string; owns: string[] };

/**
 * The destinations of the researcher's tab rail. Each owns route prefixes so its tab stays lit as
 * you go deeper: an experiment lives under Experiments, learners under Setup.
 */
export const RESEARCH_NAV: ResearchNavItem[] = [
  // The home is the studies portfolio; a study's page lives under it.
  { href: "/research", label: "Studies", owns: ["/research/investigations"] },
  {
    href: "/research/experiments",
    label: "Experiments",
    owns: ["/research/experiments", "/research/h1", "/research/h2", "/research/story"],
  },
  { href: "/admin/schools", label: "Setup", owns: ["/admin/schools", "/admin/learners"] },
  { href: "/research/plugins", label: "Plugins", owns: ["/research/plugins"] },
  { href: "/admin/ops", label: "Ops", owns: ["/admin/ops"] },
];

const isUnder = (pathname: string, prefix: string): boolean => pathname === prefix || pathname.startsWith(`${prefix}/`);

/** How well the tab matches the page: the longest owned prefix it is under, or 0 for none. */
function matchLength(item: ResearchNavItem, pathname: string): number {
  // "Studies" ("/research") owns the home exactly, not every route under it by bare prefix.
  if (item.href === "/research" && pathname === "/research") {
    return item.href.length;
  }
  const hits = item.owns.filter((prefix) => isUnder(pathname, prefix));
  return Math.max(0, ...hits.map((prefix) => prefix.length));
}

/** The tab to light for the page: the best match, the earlier tab on a tie; none when nothing matches. */
export function activeNavHref(pathname: string): null | string {
  const scored = RESEARCH_NAV.map((item) => ({ href: item.href, length: matchLength(item, pathname) }));
  const best = scored.reduce((top, each) => (each.length > top.length ? each : top), {
    href: null as null | string,
    length: 0,
  });
  return best.href;
}
