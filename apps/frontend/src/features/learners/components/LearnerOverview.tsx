import { useState } from "react";

import { Button, buttonVariants } from "@/shared/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/shared/components/ui/empty";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/shared/components/ui/item";
import { Link } from "@/shared/router";

import type { LearnerOverview as Overview } from "../lib/learnerOverview";
import { lessonShort } from "../lib/lessonTitle";
import { noteHref, scoreText } from "../lib/learnerResults";
import { trendOf, type Trend } from "../lib/trend";
import { objectiveShort } from "../lib/objectiveText";
import { ScoreBar } from "./LearnerScores";
import { ScoresChart } from "./ScoresChart";

const evidenceHref = (lessonPeriodId: string, studentId: string) =>
  `/app/lessons/${encodeURIComponent(lessonPeriodId)}/evidence/${encodeURIComponent(studentId)}`;

function Stat({ label, value, detail }: { label: string; value: React.ReactNode; detail?: React.ReactNode }) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardTitle className="text-xl">{value}</CardTitle>
        {detail ? <CardDescription>{detail}</CardDescription> : null}
      </CardHeader>
    </Card>
  );
}

const NOTE_STATE = { to_review: "Waiting for you", approved: "Approved" } as const;
const TREND_WORDS: Record<Trend, string> = { up: "Going up", down: "Going down", level: "Holding level" };
const GAPS_SHOWN = 5;

const percent = (test: { correct: number | null; out_of: number | null }) =>
  test.correct === null || !test.out_of ? "—" : `${Math.round((test.correct / test.out_of) * 100)}%`;

/** The four things to know first: latest score, the way it is going, objectives, the note. */
function Stats({ overview }: { overview: Overview }) {
  const { latest, recent, trend, counts, note } = overview;
  const first = recent[0];
  const last = recent[recent.length - 1];
  // Tests out of the same total compare by score; otherwise by the share right.
  const sameTotal = recent.length >= 2 && recent.every((test) => test.out_of === first.out_of);
  const change =
    recent.length < 2 ? "—" : sameTotal ? `${first.correct ?? "—"} → ${last.correct ?? "—"}` : `${percent(first)} → ${percent(last)}`;
  const direction = trendOf(recent);
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Stat
        label="Latest test"
        value={latest ? scoreText(latest.correct, latest.out_of) : "—"}
        detail={latest ? lessonShort(latest.lesson_title) : undefined}
      />
      <Stat
        label={`Last ${recent.length} tests`}
        value={change}
        detail={trend ?? (direction ? TREND_WORDS[direction] : "Fewer than two tests to compare")}
      />
      <Stat
        label="Objectives"
        value={`${counts.gaps} ${counts.gaps === 1 ? "gap" : "gaps"}`}
        detail={`${counts.onTrack} on track · ${counts.strengths} ${counts.strengths === 1 ? "strength" : "strengths"}`}
      />
      <Stat
        label="Revision note"
        value={note && note.revision_note in NOTE_STATE ? NOTE_STATE[note.revision_note as keyof typeof NOTE_STATE] : "None yet"}
        detail={note ? lessonShort(note.lesson_title) : undefined}
      />
    </div>
  );
}

/** The objectives the learner has a gap in, each with their answers, and the note that covers them. */
function NeedsHelp({ overview, studentId, firstName }: { overview: Overview; studentId: string; firstName: string }) {
  const { gaps, note } = overview;
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? gaps : gaps.slice(0, GAPS_SHOWN);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Where {firstName} needs help</CardTitle>
        <CardDescription>Objectives marked as gaps, the newest test first</CardDescription>
      </CardHeader>
      <CardContent>
        {gaps.length === 0 ? (
          <p className="text-sm text-muted-foreground">No gaps in their tests so far.</p>
        ) : (
          <ItemGroup className="gap-1">
            {shown.map((gap, index) => (
              <Item key={`${gap.lesson_period_id}-${index}`} size="sm" className="px-0 max-sm:flex-wrap">
                <ItemContent>
                  <ItemTitle className="line-clamp-2" title={gap.objective_text}>
                    {objectiveShort(gap.objective_text)}
                  </ItemTitle>
                  <ItemDescription>{lessonShort(gap.lesson_title)}</ItemDescription>
                </ItemContent>
                <ItemActions className="max-sm:basis-full">
                  <ScoreBar score={gap} />
                  <Link href={evidenceHref(gap.lesson_period_id, studentId)} className="text-sm text-primary hover:underline">
                    See answers
                  </Link>
                </ItemActions>
              </Item>
            ))}
          </ItemGroup>
        )}
        {gaps.length > GAPS_SHOWN ? (
          <Button variant="ghost" size="sm" className="mt-2" onClick={() => setShowAll((all) => !all)}>
            {showAll ? "Show fewer" : `Show all ${gaps.length}`}
          </Button>
        ) : null}
      </CardContent>
      {note?.revision_note === "to_review" && note.revision_note_id ? (
        <CardFooter className="justify-between gap-3">
          <span className="text-sm text-muted-foreground">
            Their revision note for {lessonShort(note.lesson_title)} is waiting for you.
          </span>
          <Link href={noteHref(note.revision_note_id)} className={buttonVariants({ size: "sm" })}>
            Review note
          </Link>
        </CardFooter>
      ) : null}
    </Card>
  );
}

/** A learner's page, first tab: where they stand, then what to do about it. */
export function LearnerOverview({ overview, studentId, firstName }: { overview: Overview; studentId: string; firstName: string }) {
  if (!overview.latest) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyTitle>No class test yet</EmptyTitle>
          <EmptyDescription>Once {firstName} takes a class test, how they did shows here.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <Stats overview={overview} />
      <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
        <NeedsHelp overview={overview} studentId={studentId} firstName={firstName} />
        <ScoresChart history={overview.history} />
      </div>
    </div>
  );
}
