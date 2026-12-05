import { authFile, type Role } from "./roles";

/** The Playwright option that signs a test in as the role; the anonymous role has no session. */
export const sessionFor = (role: Role): { storageState: string | undefined } => ({
  storageState: role === "anon" ? undefined : authFile(role),
});
