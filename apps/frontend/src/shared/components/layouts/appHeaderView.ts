export type AppHeaderView = { kind: "hidden" } | { kind: "shown"; links: readonly AppHeaderLink[] };

export type AppHeaderLink = {
  active: boolean;
  href: string;
  title: string;
};

const OWN_HEADER = new Set(["/", "/home", "/sign-in", "/student", "/study", "/teach", "/try"]);
const AREAS_WITH_OWN_HEADER = ["/research", "/app", "/admin", "/learn", "/study/", "/try/"];

/**
 * Whether the app-wide top bar shows on this page, and which links it carries. The research shell,
 * the app, the learner area, the rater packet and the public site pages carry their own header, so
 * the bar shows on the remaining pages with the one link to Research.
 */
export function appHeaderView(pathname: string): AppHeaderView {
  if (OWN_HEADER.has(pathname) || AREAS_WITH_OWN_HEADER.some((area) => pathname.startsWith(area))) {
    return { kind: "hidden" };
  }
  const researchActive = pathname.startsWith("/research") || pathname.startsWith("/experiments");
  return { kind: "shown", links: [{ href: "/research", title: "Research", active: researchActive }] };
}
