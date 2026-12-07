import path from "node:path";

import { seedCodes } from "../../seed-codes";

export const ROLES = ["anon", "teacher", "researcher", "admin", "student", "rater"] as const;
export type Role = (typeof ROLES)[number];
export type SignedInRole = Exclude<Role, "anon">;

type Account = { code: string; home: string };

const codes = seedCodes();

/** The persona each role signs in as, with the access code the backend seed gave it, and its page. */
export const ACCOUNTS: Record<SignedInRole, Account> = {
  teacher: { code: codes["teacher-1"] ?? "", home: "/app" },
  researcher: { code: codes.researcher ?? "", home: "/research" },
  admin: { code: codes.admin ?? "", home: "/admin" },
  student: { code: codes["student-1"] ?? "", home: "/learn" },
  rater: { code: codes["rater-1"] ?? "", home: "/research/rater" },
};

export const signedInRoles = Object.keys(ACCOUNTS) as SignedInRole[];

export const authFile = (role: SignedInRole): string => path.join(__dirname, "..", ".auth", `${role}.json`);
