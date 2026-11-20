/** The admin's pages: the admin home and the platform tools it opens. */
export const ADMIN_HOME = "/admin";

export const ADMIN_PAGES = [
  { href: "/admin/users", label: "Users", body: "Every account, and the role of each." },
  { href: "/admin/schools", label: "Schools", body: "Teachers' own workspaces and the study school." },
  { href: "/admin/learners", label: "All learners", body: "Every learner across schools." },
  { href: "/admin/ops", label: "Operations", body: "The worker and the jobs it runs." },
];

/** Paths the admin's tools live under, shown in the teacher's frame for an admin. */
export const ADMIN_PATHS = [ADMIN_HOME, ...ADMIN_PAGES.map((page) => page.href)];

export function isAdminPath(pathname: string): boolean {
  return ADMIN_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}
