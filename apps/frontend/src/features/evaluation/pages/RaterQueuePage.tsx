"use client";

import Link from "next/link";

import { Card } from "@/shared/components/ui/Card";

import { RaterIdentityForm } from "../components/RaterIdentityForm";
import { RaterQueueTable } from "../components/RaterQueueTable";
import { useEvaluationQueue } from "../hooks/useEvaluation";
import { useRaterSession } from "../hooks/useRaterSession";
import { EvaluationHypothesis } from "../types";

type RaterQueuePageProps = {
  hypothesis: EvaluationHypothesis;
};

/** Renders one rater queue at a time so H1 and H2 stay operationally separate. */
export function RaterQueuePage({ hypothesis }: RaterQueuePageProps) {
  const { session, isHydrated, createSession } = useRaterSession();
  const queueQuery = useEvaluationQueue(hypothesis, session?.rater_id);
  const packets = queueQuery.data ?? [];
  const nextPacket = packets.find((packet) => !packet.rating);
  const scoredCount = packets.filter((packet) => packet.rating).length;

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 py-10">
      <header className="max-w-3xl space-y-3">
        <div className="inline-flex rounded-full bg-[color:var(--accent-soft)] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[color:var(--accent-deep)]">
          {hypothesis} queue
        </div>
        <h1 className="text-4xl font-semibold tracking-tight text-[color:var(--ink)]">
          {hypothesis === "H1" ? "Reading-note review packet queue" : "Personalization packet queue"}
        </h1>
      </header>

      {!isHydrated ? (
        <p className="text-sm text-[color:var(--muted)]">Restoring rater workspace…</p>
      ) : !session ? (
        <RaterIdentityForm
          isLoading={createSession.isPending}
          onSubmit={(displayName) => createSession.mutateAsync(displayName).then(() => undefined)}
        />
      ) : (
        <Card padding="lg" className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
                Queue
              </p>
              <h2 className="text-lg font-semibold text-[color:var(--ink)]">
                {scoredCount} of {packets.length} packets scored
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {nextPacket ? (
                <Link
                  className="inline-flex items-center rounded-full bg-[color:var(--accent)] px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90"
                  href={`/rater/${hypothesis.toLowerCase()}/${nextPacket.evaluation_packet_id}`}
                >
                  {scoredCount > 0 ? "Continue next packet" : "Start scoring"}
                </Link>
              ) : packets.length > 0 ? (
                <span className="inline-flex items-center rounded-full bg-emerald-100 px-4 py-2 text-sm font-semibold text-emerald-700">
                  All packets scored ✓
                </span>
              ) : null}
              <Link
                className="text-sm font-semibold text-[color:var(--accent-deep)] hover:underline"
                href="/rater"
              >
                Back to rater home
              </Link>
            </div>
          </div>
          <RaterQueueTable
            hypothesis={hypothesis}
            packets={packets}
            raterId={session.rater_id}
          />
        </Card>
      )}
    </main>
  );
}
