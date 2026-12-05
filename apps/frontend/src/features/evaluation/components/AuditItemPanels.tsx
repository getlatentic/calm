import { TextbookImage } from "@calm/react";

import { citedSourceSuffix, figureAlt, objectiveText, sourceExcerptText } from "../services/auditDisplay";
import { SourceAuditItemDetail } from "../types";
import { AuditMarkdown } from "./AuditMarkdown";
import { AuditCard } from "./AuditParts";
import { Eyebrow } from "./Eyebrow";

export function ObjectiveCard({ detail }: { detail: SourceAuditItemDetail }) {
  return (
    <AuditCard gap="small">
      <Eyebrow>Lesson objective</Eyebrow>
      <p className="text-sm text-foreground">{objectiveText(detail)}</p>
      {detail.scope_boundary && (
        <p className="text-xs text-muted-foreground/70">Scope: {detail.scope_boundary}</p>
      )}
    </AuditCard>
  );
}

export function ExcerptCard({ text }: { text: string }) {
  return (
    <AuditCard gap="small">
      <Eyebrow>Generated excerpt</Eyebrow>
      <AuditMarkdown text={text} tone="ink" />
    </AuditCard>
  );
}

function SourceFigure({ url, caption }: { caption?: null | string; url: string; }) {
  return (
    <figure className="mt-2 flex flex-col items-center rounded-md border border-border bg-[color:var(--surface-sunken)] p-3">
      <TextbookImage alt={figureAlt(caption)} className="max-h-64 rounded" src={url} />
      {caption && (
        <figcaption className="mt-2 text-xs italic text-muted-foreground">{caption}</figcaption>
      )}
    </figure>
  );
}

export function SourceCard({ detail }: { detail: SourceAuditItemDetail }) {
  return (
    <AuditCard gap="small">
      <Eyebrow>Cited source {citedSourceSuffix(detail)}</Eyebrow>
      <AuditMarkdown text={sourceExcerptText(detail)} tone="muted" />
      {detail.figure_url && <SourceFigure caption={detail.figure_caption} url={detail.figure_url} />}
    </AuditCard>
  );
}

export function ScoreCard({ children }: { children: React.ReactNode }) {
  return (
    <AuditCard gap="medium">
      <h2 className="text-lg font-semibold text-foreground">Source-grounding score</h2>
      <p className="text-xs text-muted-foreground">
        0 = fail · 1 = partial/unclear · 2 = pass. Judge the source against the excerpt only.
      </p>
      {children}
    </AuditCard>
  );
}
