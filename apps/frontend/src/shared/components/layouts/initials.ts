import type { AuthMe } from "@/shared/api/auth";

/** The first letter of up to two words of the person's name, else of their email or sign-in id. */
export function initialsFrom(actor: Pick<AuthMe, "full_name" | "email" | "auth_id">): string {
  const source = actor.full_name ?? actor.email ?? actor.auth_id;
  const letters = source
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((segment) => segment[0]?.toUpperCase() ?? "")
    .join("");
  return letters || "?";
}
