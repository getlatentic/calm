"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { fetchAuthMe } from "@/shared/api/auth";
import { Button } from "@/shared/components/ui/Button";
import { Card } from "@/shared/components/ui/Card";
import { useRefreshAuthMe } from "@/shared/hooks/useAuthMe";
import { clearAuthCode, setAuthCode } from "@/shared/lib/auth";

/**
 * The landing page is a sign-in, not a "pick your role" screen — your role is
 * who you are, not a choice. Entering your access code resolves your role and
 * takes you straight to your workspace (research-manager → research, teacher →
 * teacher). It doubles as the persona switch: sign in with a different code to
 * land in that workspace. Students and raters sign in at their own portals
 * (different identity), linked below.
 */
export default function HomePage() {
  const router = useRouter();
  const refreshAuthMe = useRefreshAuthMe();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const signIn = async () => {
    const trimmed = code.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    setError(null);
    setAuthCode(trimmed);
    refreshAuthMe();
    try {
      const me = await fetchAuthMe();
      if (me.role === "research_manager") {
        router.push("/research");
      } else if (me.role === "teacher") {
        router.push("/research/teacher");
      } else {
        clearAuthCode();
        refreshAuthMe();
        setError("That code isn't recognised. If you're a student or rater, use the options below.");
      }
    } catch {
      clearAuthCode();
      refreshAuthMe();
      setError("We couldn't reach the service. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-6">
      <div className="w-full max-w-md space-y-8 animate-fade-up">
        <div className="space-y-3 text-center">
          <h1 className="font-display text-3xl font-bold tracking-tight text-(--ink)">
            Plan-to-Tutor
          </h1>
          <p className="text-(--muted)">Sign in to go to your workspace.</p>
        </div>

        <Card padding="lg" className="space-y-4">
          <label className="block space-y-2">
            <span className="text-xs font-semibold uppercase tracking-[0.16em] text-(--muted)">
              Your access code
            </span>
            <input
              autoFocus
              className="w-full rounded-2xl border border-(--line) bg-(--surface) px-4 py-3 text-sm text-(--ink) outline-none transition focus:border-(--accent)"
              placeholder="e.g. uncle-tosin"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") void signIn();
              }}
            />
          </label>
          {error ? <p className="text-sm text-(--danger-ink)">{error}</p> : null}
          <Button className="w-full" isLoading={busy} onClick={() => void signIn()}>
            Sign in
          </Button>
        </Card>

        <div className="space-y-1 text-center text-sm text-(--muted)">
          <p>Not a teacher or researcher?</p>
          <div className="flex items-center justify-center gap-5">
            <Link className="font-semibold text-(--accent-deep) hover:underline" href="/research/student">
              I&apos;m a student →
            </Link>
            <Link className="font-semibold text-(--accent-deep) hover:underline" href="/research/rater">
              I&apos;m a rater →
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
