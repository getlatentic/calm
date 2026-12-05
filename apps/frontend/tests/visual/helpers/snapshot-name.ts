import type { Role } from "./roles";

const pathSlug = (path: string): string => path.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_|_$/g, "") || "root";

/** `[teacher, app_lessons_<id>.png]`, or with a state `[teacher, app_home__sidebar-toggled.png]`; Playwright nests the segments as folders. */
export function snapshotName(role: Role, path: string, state?: string): string[] {
  const suffix = state ? `__${state}` : "";
  return [role, `${pathSlug(path)}${suffix}.png`];
}
