"use client";

import Link from "next/link";

import { RaterLaneCard } from "../components/RaterLaneCard";
import { RaterStudyBanner } from "../components/RaterStudyBanner";
import { useAuditQueue, useEvaluationMeta, useEvaluationQueue } from "../hooks/useEvaluation";
import { useRaterSession } from "../hooks/useRaterSession";
import { auditEntries, packetEntries, summarizeLane } from "../services/laneProgress";

/** Renders the top-level entry for H1/H2/audit raters. Identity comes from the
 *  signed-in access code (like every other role) — no name form. */
export function RaterLandingPage() {
  const { session, isHydrated } = useRaterSession();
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
      href: "/research/rater/h1",
      progress: summarizeLane(packetEntries(h1Queue.data ?? []), "/research/rater/h1"),
    },
    {
      key: "h2",
      short: "personalised review",
      eyebrow: "Personalised queue",
      title: "Rate personalised revision notes",
      blurb: "Compare a personalised revision note with the class version for one learner.",
      href: "/research/rater/h2",
      progress: summarizeLane(packetEntries(h2Queue.data ?? []), "/research/rater/h2"),
    },
    {
      key: "audit",
      short: "source audit",
      eyebrow: "Source audit",
      title: "Audit source grounding",
      blurb: "Check cited excerpts against the textbook.",
      href: "/research/rater/audit",
      progress: summarizeLane(auditEntries(auditQueue.data ?? []), "/research/rater/audit"),
    },
  ];

  // Show only the lanes this rater is actually assigned — a rater allocated just
  // reading-notes shouldn't see empty Personalised / Audit cards.
  const assignedLanes = lanes.filter((lane) => !lane.progress.empty);
  const nextLane = assignedLanes.find((lane) => lane.progress.nextHref);
  const queuesLoaded = !h1Queue.isLoading && !h2Queue.isLoading && !auditQueue.isLoading;

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 py-10">
      <RaterStudyBanner meta={meta.data} />

      <header className="max-w-3xl space-y-3">
        <h1 className="text-4xl font-semibold tracking-tight text-[color:var(--ink)]">
          Review revision notes
        </h1>
        <p className="text-base leading-relaxed text-[color:var(--muted)]">
          Pick a lane below. Each note takes about 5–10 minutes to review, and your ratings
          stay anonymous.
        </p>
      </header>

      {!isHydrated || !queuesLoaded ? (
        <p className="text-sm text-[color:var(--muted)]">Loading your queues…</p>
      ) : !session ? (
        <p className="text-sm text-[color:var(--muted)]">
          You need a rater access code to review revision notes.
        </p>
      ) : assignedLanes.length === 0 ? (
        <p className="text-sm text-[color:var(--muted)]">
          You have no ratings assigned yet. A researcher will assign you revision notes to
          review; they&rsquo;ll appear here once they do.
        </p>
      ) : (
        <>
          {nextLane?.progress.nextHref ? (
            <Link
              className="w-fit bg-[color:var(--accent)] px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90"
              href={nextLane.progress.nextHref}
            >
              Continue {nextLane.short} →
            </Link>
          ) : null}

          <div className="grid gap-4 md:grid-cols-3">
            {assignedLanes.map((lane) => (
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
