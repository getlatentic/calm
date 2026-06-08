"use client";

import Link from "next/link";

import { Card } from "@/shared/components/ui/Card";

import { RaterIdentityForm } from "../components/RaterIdentityForm";
import { RaterLaneCard } from "../components/RaterLaneCard";
import { RaterStudyBanner } from "../components/RaterStudyBanner";
import { useAuditQueue, useEvaluationMeta, useEvaluationQueue } from "../hooks/useEvaluation";
import { useRaterSession } from "../hooks/useRaterSession";
import { auditEntries, packetEntries, summarizeLane } from "../services/laneProgress";

/** Renders the top-level entry for named H1/H2/audit raters. */
export function RaterLandingPage() {
  const { session, isHydrated, createSession, clearSession } = useRaterSession();
  const meta = useEvaluationMeta();
  const h1Queue = useEvaluationQueue("H1", session?.rater_id);
  const h2Queue = useEvaluationQueue("H2", session?.rater_id);
  const auditQueue = useAuditQueue(session?.rater_id);

  const lanes = [
    {
      key: "h1",
      short: "reading-note review",
      eyebrow: "Reading-note queue",
      title: "Rate revision notes",
      blurb: "Lesson-aligned review of a take-home revision note.",
      href: "/rater/h1",
      progress: summarizeLane(packetEntries(h1Queue.data ?? []), "/rater/h1"),
    },
    {
      key: "h2",
      short: "personalised review",
      eyebrow: "Personalised queue",
      title: "Rate personalised revision notes",
      blurb: "Compare a personalised revision note with the class version for one learner.",
      href: "/rater/h2",
      progress: summarizeLane(packetEntries(h2Queue.data ?? []), "/rater/h2"),
    },
    {
      key: "audit",
      short: "source audit",
      eyebrow: "Source audit",
      title: "Audit source grounding",
      blurb: "Check cited excerpts against the textbook.",
      href: "/rater/audit",
      progress: summarizeLane(auditEntries(auditQueue.data ?? []), "/rater/audit"),
    },
  ];

  const nextLane = lanes.find((lane) => lane.progress.nextHref);

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 py-10">
      <RaterStudyBanner meta={meta.data} />

      <header className="max-w-3xl space-y-3">
        <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[color:var(--accent)]">
          Rater workspace
        </div>
        <h1 className="text-4xl font-semibold tracking-tight text-[color:var(--ink)]">
          Review blinded revision notes
        </h1>
        <p className="text-base leading-relaxed text-[color:var(--muted)]">
          Pick a lane below. Revision notes are blinded and shuffled, each takes about 5–10 minutes,
          and your scores stay anonymous.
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
          <Card
            variant="glass"
            padding="lg"
            className="flex flex-wrap items-center justify-between gap-3"
          >
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
                Signed in as
              </p>
              <p className="mt-1 text-lg font-semibold text-[color:var(--ink)]">
                {session.display_name}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              {nextLane?.progress.nextHref ? (
                <Link
                  className="bg-[color:var(--accent)] px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90"
                  href={nextLane.progress.nextHref}
                >
                  Continue {nextLane.short} →
                </Link>
              ) : null}
              <button
                className="text-sm font-semibold text-[color:var(--accent-deep)] hover:underline"
                onClick={clearSession}
                type="button"
              >
                Switch rater
              </button>
            </div>
          </Card>

          <div className="grid gap-4 md:grid-cols-3">
            {lanes.map((lane) => (
              <RaterLaneCard
                key={lane.key}
                blurb={lane.blurb}
                eyebrow={lane.eyebrow}
                href={lane.href}
                progress={lane.progress}
                title={lane.title}
              />
            ))}
          </div>
        </>
      )}
    </main>
  );
}
