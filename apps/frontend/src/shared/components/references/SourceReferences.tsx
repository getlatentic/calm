import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { getTextbookRecord } from "@/shared/api/textbookRecords";
import { Button } from "@/shared/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/shared/components/ui/collapsible";
import { groupReferencesByChapter } from "@/shared/utils/references";
import { ExplanationBlock } from "@calm/react";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";

/** One source chunk row: click to fetch + reveal its textbook content inline. */
function SourceRecordRow({ recordId, label }: { recordId: string; label: string }) {
  const [open, setOpen] = useState(false);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const { data, isLoading, isError } = useQuery({
    queryKey: ["textbookRecord", recordId],
    queryFn: () => getTextbookRecord(recordId),
    enabled: open,
  });

  // The source content loads asynchronously (after the page's one-shot MathJax
  // typeset), so its `\(…\)` / `\[…\]` math must be typeset on arrival.
  useEffect(() => {
    const element = contentRef.current;
    const mathJax = (
      window as unknown as {
        MathJax?: {
          startup?: { promise?: Promise<unknown> };
          typesetPromise?: (els?: Element[]) => Promise<unknown>;
        };
      }
    ).MathJax;
    if (!data || !element || !mathJax?.typesetPromise) return;
    void (async () => {
      try {
        await mathJax.startup?.promise;
        await mathJax.typesetPromise?.([element]);
      } catch {
        /* best-effort — leave raw if typesetting fails */
      }
    })();
  }, [data]);

  return (
    <li className="overflow-hidden rounded-lg border border-border bg-white">
      <Button
        variant="ghost"
        onClick={() => setOpen((value) => !value)}
        className="h-auto w-full justify-between gap-2 rounded-none px-3 py-1.5 text-left font-normal whitespace-normal hover:bg-transparent"
      >
        {/* Show a friendly "Source N" label, not the raw record id — the id is
            internal provenance, kept on hover for anyone who needs it. */}
        <span className="text-xs text-primary" title={recordId}>{label}</span>
        <span className="text-[11px] text-muted-foreground">{open ? "Hide" : "Read source"}</span>
      </Button>
      {open ? (
        <div
          ref={contentRef}
          className="border-t border-border px-3 py-2 text-xs text-foreground"
        >
          {isLoading ? <ContentSkeleton label="Loading source" /> : null}
          {isError ? <p className="text-destructive">Couldn&apos;t load this source.</p> : null}
          {data ? (
            <div className="space-y-1">
              {data.heading ? (
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{data.heading}</p>
              ) : null}
              {/* Textbook source is Markdown + LaTeX — render it, don't dump raw. */}
              <ExplanationBlock
                block={{ id: `${recordId}-source`, type: "explanation", content: data.content }}
              />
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
    <div className="space-y-1">
      {groups.map((group) => (
        <Collapsible key={group.label}>
          <CollapsibleTrigger className="flex w-full cursor-pointer items-center gap-2 py-1 text-left text-sm text-foreground">
            <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{group.label}</span>
            {group.records.length ? (
              <span className="shrink-0 text-[11px] text-muted-foreground">
                {group.records.length} source{group.records.length > 1 ? "s" : ""}
              </span>
            ) : null}
          </CollapsibleTrigger>
          <CollapsibleContent>
          {group.records.length ? (
            <ul className="space-y-1 pb-2 pl-4">
              {group.records.map((record, index) => (
                <SourceRecordRow
                  key={record.recordId}
                  recordId={record.recordId}
                  label={`Source ${index + 1}`}
                />
              ))}
            </ul>
          ) : null}
          </CollapsibleContent>
        </Collapsible>
      ))}
    </div>
  );
}
