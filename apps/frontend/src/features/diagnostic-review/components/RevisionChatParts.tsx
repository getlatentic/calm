import type { ReactNode } from "react";

import { RevisionSummary } from "@calm/react";

import { Badge } from "@/shared/components/ui/badge";
import { nonEmpty } from "@/shared/lib/nonEmpty";

import { DiagnosticRevisionTurn } from "../types";

export function ChatHeader({ turnCount }: { turnCount: number }) {
  const plural = turnCount === 1 ? "" : "s";
  return (
    <header className="flex items-center justify-between">
      <h3 className="text-base font-semibold text-foreground">Revise with feedback</h3>
      <Badge variant="default">
        {turnCount} turn{plural}
      </Badge>
    </header>
  );
}

function NoRevisions() {
  return (
    <p className="text-xs text-muted-foreground/70 italic">No revisions yet — this is the generated diagnostic.</p>
  );
}

function Turn({ turn }: { turn: DiagnosticRevisionTurn }) {
  const summary = nonEmpty(turn.summary) ?? "Updated the diagnostic.";
  return (
    <li className="space-y-1">
      <div className="rounded-lg bg-accent/40 p-2 text-sm text-foreground">{turn.instruction}</div>
      <div className="rounded-lg border border-border p-2 text-xs text-muted-foreground">
        <span className="font-semibold text-muted-foreground">Revised:</span>{" "}
        <RevisionSummary className="inline" text={summary} />
      </div>
    </li>
  );
}

function TurnList({ turns }: { turns: DiagnosticRevisionTurn[] }) {
  return (
    <ol className="max-h-64 space-y-3 overflow-y-auto pr-1">
      {turns.map((turn) => (
        <Turn key={turn.revision_turn_id} turn={turn} />
      ))}
    </ol>
  );
}

function FooterStatus({ error }: { error: boolean }) {
  if (error) {
    return <p className="text-xs text-destructive">Revision failed — please try again.</p>;
  }
  return <span />;
}

/** The turns so far, or a note that there are none. */
export function RevisionHistory({ turns }: { turns: DiagnosticRevisionTurn[] }) {
  if (turns.length === 0) {
    return <NoRevisions />;
  }
  return <TurnList turns={turns} />;
}

export function ChatFooter({ error, children }: { children: ReactNode; error: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <FooterStatus error={error} />
      {children}
    </div>
  );
}
