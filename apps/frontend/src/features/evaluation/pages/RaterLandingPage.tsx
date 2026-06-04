"use client";

import Link from "next/link";

import { Card } from "@/shared/components/ui/Card";

import { RaterIdentityForm } from "../components/RaterIdentityForm";
import { useAuditQueue, useEvaluationQueue } from "../hooks/useEvaluation";
import { useRaterSession } from "../hooks/useRaterSession";

/** Renders the top-level entry for named H1/H2/audit raters. */
export function RaterLandingPage() {
  const { session, isHydrated, createSession, clearSession } = useRaterSession();
  const h1Queue = useEvaluationQueue("H1", session?.rater_id);
  const h2Queue = useEvaluationQueue("H2", session?.rater_id);
  const auditQueue = useAuditQueue(session?.rater_id);

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 py-10">
      <header className="max-w-3xl space-y-3">
        <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[color:var(--accent)]">
          Rater workspace
        </div>
        <h1 className="text-4xl font-semibold tracking-tight text-[color:var(--ink)]">
          Review blinded packets by lane
        </h1>
        <p className="text-base leading-relaxed text-[color:var(--muted)]">
          H1 and H2 use different packet contexts and different rubrics, so each queue stays
          separate.
        </p>
      </header>

      {!isHydrated ? (
        <p className="text-sm text-[color:var(--muted)]">Restoring rater workspace…</p>
      ) : !session ? (
        <RaterIdentityForm
          isLoading={createSession.isPending}
          onSubmit={(displayName) => createSession.mutateAsync(displayName).then(() => undefined)}
        />
      ) : (
        <>
          <Card variant="glass" padding="lg" className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
                Signed in as
              </p>
              <p className="mt-1 text-lg font-semibold text-[color:var(--ink)]">
                {session.display_name}
              </p>
            </div>
            <button
              className="text-sm font-semibold text-[color:var(--accent-deep)] hover:underline"
              onClick={clearSession}
              type="button"
            >
              Switch rater
            </button>
          </Card>

          <div className="grid gap-4 md:grid-cols-3">
            <Link href="/rater/h1">
              <Card variant="glass" padding="lg" className="h-full space-y-3 transition hover:border-[color:var(--accent)]">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
                  H1 queue
                </p>
                <h2 className="text-xl font-semibold text-[color:var(--ink)]">Rate H1 packets</h2>
                <p className="text-sm text-[color:var(--muted)]">
                  {h1Queue.data?.length ?? 0} packets ready for curriculum-alignment review.
                </p>
              </Card>
            </Link>
            <Link href="/rater/h2">
              <Card variant="glass" padding="lg" className="h-full space-y-3 transition hover:border-[color:var(--accent)]">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
                  H2 queue
                </p>
                <h2 className="text-xl font-semibold text-[color:var(--ink)]">Rate H2 packets</h2>
                <p className="text-sm text-[color:var(--muted)]">
                  {h2Queue.data?.length ?? 0} packets ready for personalization review.
                </p>
              </Card>
            </Link>
            <Link href="/rater/audit">
              <Card variant="glass" padding="lg" className="h-full space-y-3 transition hover:border-[color:var(--accent)]">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
                  Source audit
                </p>
                <h2 className="text-xl font-semibold text-[color:var(--ink)]">Audit source grounding</h2>
                <p className="text-sm text-[color:var(--muted)]">
                  {auditQueue.data?.length ?? 0} cited excerpts to check against the textbook (C2–C4).
                </p>
              </Card>
            </Link>
          </div>
        </>
      )}
    </main>
  );
}
