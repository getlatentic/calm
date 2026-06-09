"use client";

import Link from "next/link";

import { Card } from "@/shared/components/ui/Card";

import { RaterIdentityForm } from "../components/RaterIdentityForm";
import { useAuditQueue } from "../hooks/useEvaluation";
import { useRaterSession } from "../hooks/useRaterSession";

/** Source-grounding audit queue: lists audit items awaiting a 0/1/2 score. */
export function AuditQueuePage() {
  const { session, isHydrated, createSession } = useRaterSession();
  const queueQuery = useAuditQueue(session?.rater_id);
  const items = queueQuery.data ?? [];
  const pending = items.filter((item) => !item.rated).length;

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
      <header className="max-w-3xl space-y-3">
        <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[color:var(--accent)]">
          Source-grounding audit
        </div>
        <h1 className="text-4xl font-semibold tracking-tight text-[color:var(--ink)]">
          Source-grounding audit queue
        </h1>
        <p className="text-base leading-relaxed text-[color:var(--muted)]">
          Check whether each cited textbook source actually supports the generated excerpt. This is
          a separate evidence layer from the reading-note quality ratings.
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
        <Card padding="lg" className="space-y-4">
          <p className="text-sm text-[color:var(--muted)]">
            {pending} of {items.length} audit items still need a score.
          </p>
          {items.length === 0 ? (
            <p className="text-sm text-[color:var(--muted)]">
              No audit items yet. They appear once an experiment has been run and the audit pack
              has been built.
            </p>
          ) : (
            <ul className="divide-y divide-[color:var(--line)]">
              {items.map((item) => (
                <li key={item.audit_item_id}>
                  <Link
                    className="flex items-center justify-between gap-3 py-3 transition hover:text-[color:var(--accent-deep)]"
                    href={`/research/rater/audit/${item.audit_item_id}`}
                  >
                    <span className="min-w-0 text-sm text-[color:var(--ink)]">
                      <span className="font-semibold">
                        {item.objective_text ?? "Objective —"}
                      </span>
                      {" · cited "}
                      {item.source_ref ?? "—"}
                    </span>
                    <span
                      className={`shrink-0 rounded-none px-2.5 py-1 text-xs font-semibold ${
                        item.rated
                          ? "bg-[color:var(--accent-soft)] text-[color:var(--accent-deep)]"
                          : "bg-[color:var(--panel)] text-[color:var(--muted)]"
                      }`}
                    >
                      {item.rated ? "Scored" : "Needs score"}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </main>
  );
}
