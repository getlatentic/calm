import type { ReactNode } from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { useAuthMe } from "@/shared/hooks/useAuthMe";
import { Link, usePathname } from "@/shared/router";

/**
 * Which roles may render each `/research` area. Mirrors the backend Casbin
 * matrix (`migrations/data/casbin_policy_seed.py`) — the backend remains the
 * real enforcement (every researcher API 403s for other roles); this guard
 * stops the UI from even mounting a page the caller can't use.
 *
 * Note: admin holds the teacher's permissions and the admin pages' (users, schools,
 * learners, operations); the experiments UI stays researcher-only.
 */
const AREA_RULES: { allowed: readonly string[]; prefix: string; }[] = [
  { prefix: "/app", allowed: ["teacher", "admin", "research_manager"] },
  { prefix: "/admin", allowed: ["admin", "research_manager"] },
  { prefix: "/learn", allowed: ["student", "research_manager"] },
  { prefix: "/research/rater", allowed: ["rater", "research_manager"] },
];

/**
 * Everything under `/research` not claimed above (experiments, h1, h2,
 *  investigations, story) is a researcher analysis surface.
 */
const RESEARCHER_ONLY = ["research_manager"] as const;

function withoutTrailingSlashes(path: string): string {
  let end = path.length;
  while (end > 0 && path[end - 1] === "/") end -= 1;
  return path.slice(0, end);
}

/**
 * Roles allowed on `pathname`, or `null` when every signed-in role may pass
 * (the `/research` home itself — it branches by role).
 */
function allowedRolesFor(address: string): null | readonly string[] {
  // The router matches a path without its trailing slash and without regard to case.
  const pathname = withoutTrailingSlashes(address.toLowerCase()) || "/";
  // The two homes branch by role, so every signed-in role may open them.
  if (pathname === "/research" || pathname === "/app") return null;
  const rule = AREA_RULES.find(
    ({ prefix }) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  return rule ? rule.allowed : RESEARCHER_ONLY;
}

/**
 * Blocks `/research/*` pages whose area belongs to a different role.
 *
 * Sits INSIDE `ResearchManagerGate`, so the caller is always authenticated by
 * the time this renders — anonymous never reaches it. Found 2026-06-11: a
 * teacher who signed in while parked on a researcher URL (an experiment detail
 * left behind by a previous sign-out) rendered the whole researcher surface,
 * because the gate only checked "signed in", not "signed in as whom".
 */
export function ResearchRoleGuard({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { data: actor } = useAuthMe();
  const role = actor?.role ?? "anonymous";
  const allowed = allowedRolesFor(pathname);

  if (allowed === null || allowed.includes(role)) {
    return <>{children}</>;
  }

  return (
    <div className="flex justify-center py-16">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>This page isn&apos;t part of your workspace</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-muted-foreground">
          <p>
            You&apos;re signed in as <span className="font-medium text-foreground">{role}</span>, and
            this page belongs to a different role. Head back to your home to pick up where you
            left off.
          </p>
          <Link
            className="inline-block font-semibold text-primary underline hover:no-underline"
            href="/app"
          >
            Go to your home
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
