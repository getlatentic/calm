import type { AuthMe } from "@/shared/api/auth";

/** The first letter of up to two words of ``text``, such as a name or an email. */
export function initialsOf(text: string): string {
  const letters = text
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((segment) => segment[0]?.toUpperCase() ?? "")
    .join("");
  return letters || "?";
}

/** The person's initials, from their name, else their email or sign-in id. */
export const initialsFrom = (actor: Pick<AuthMe, "full_name" | "email" | "auth_id">): string =>
  initialsOf(actor.full_name ?? actor.email ?? actor.auth_id);
