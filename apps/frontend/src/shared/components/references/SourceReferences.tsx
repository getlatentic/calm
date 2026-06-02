"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { getTextbookRecord } from "@/shared/api/textbookRecords";
import { groupReferencesByChapter } from "@/shared/utils/references";

/** One source chunk row: click to fetch + reveal its textbook content inline. */
function SourceRecordRow({ recordId }: { recordId: string }) {
  const [open, setOpen] = useState(false);
  const { data, isLoading, isError } = useQuery({
    queryKey: ["textbookRecord", recordId],
    queryFn: () => getTextbookRecord(recordId),
    enabled: open,
  });

  return (
    <li className="overflow-hidden rounded-lg border border-(--line) bg-white">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left"
      >
        <span className="font-mono text-xs text-(--accent-deep)">{recordId}</span>
        <span className="text-[11px] text-(--muted)">{open ? "Hide" : "Read source"}</span>
      </button>
      {open ? (
        <div className="border-t border-(--line) px-3 py-2 text-xs text-(--ink)">
          {isLoading ? <p className="text-(--muted)">Loading source…</p> : null}
          {isError ? <p className="text-rose-600">Couldn&apos;t load this source.</p> : null}
          {data ? (
            <div className="space-y-1">
              {data.heading ? (
                <p className="text-[11px] uppercase tracking-wide text-(--muted)">{data.heading}</p>
              ) : null}
              <p className="whitespace-pre-wrap leading-relaxed">{data.content}</p>
            </div>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

/**
 * Renders a lesson plan's source references as one collapsible entry per chapter
 * (so the list no longer blows up), each expandable to its individual source chunks
 * — and each chunk is clickable to read the actual textbook content it was grounded on.
 */
export function SourceReferences({ references }: { references: string[] }) {
  const groups = groupReferencesByChapter(references);
  if (groups.length === 0) return null;

  return (
    <div className="space-y-2">
      {groups.map((group) => (
        <details key={group.label} className="rounded-xl border border-(--line) bg-white/60">
          <summary className="flex cursor-pointer items-center gap-2 px-3 py-2 text-sm text-(--ink)">
            <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{group.label}</span>
            {group.records.length ? (
              <span className="shrink-0 text-[11px] text-(--muted)">
                {group.records.length} source{group.records.length > 1 ? "s" : ""}
              </span>
            ) : null}
          </summary>
          {group.records.length ? (
            <ul className="space-y-1 px-3 pb-3">
              {group.records.map((record) => (
                <SourceRecordRow key={record.recordId} recordId={record.recordId} />
              ))}
            </ul>
          ) : null}
        </details>
      ))}
    </div>
  );
}
