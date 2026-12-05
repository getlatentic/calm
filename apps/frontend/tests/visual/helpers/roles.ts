import path from "node:path";

export const ROLES = ["anon", "teacher", "researcher", "admin", "student", "rater"] as const;
export type Role = (typeof ROLES)[number];
export type SignedInRole = Exclude<Role, "anon">;

type Account = { code: string; home: string };

/** The access codes the backend seeds for local development, and the page each one lands on. */
export const ACCOUNTS: Record<SignedInRole, Account> = {
  teacher: { code: "teacher-1", home: "/app" },
  researcher: { code: "researcher", home: "/research" },
  admin: { code: "admin", home: "/admin" },
  student: { code: "student-1", home: "/learn" },
  rater: { code: "rater-1", home: "/research/rater" },
};

export const signedInRoles = Object.keys(ACCOUNTS) as SignedInRole[];

export const authFile = (role: SignedInRole): string => path.join(__dirname, "..", ".auth", `${role}.json`);
