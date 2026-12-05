import { useState } from "react";

import { Button, buttonVariants } from "@/shared/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/shared/components/ui/empty";
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@/shared/components/ui/item";
import { Link } from "@/shared/router";

import type { LearnerOverview as Overview } from "../lib/learnerOverview";

import { needsHelpView, overviewStats, type StatView } from "../lib/learnerOverviewView";
import { lessonShort } from "../lib/lessonTitle";
import { objectiveShort } from "../lib/objectiveText";
import { HelpAndChart, Notice, OverviewLayout, StatGrid } from "./LearnerParts";
import { ScoreBar } from "./LearnerScores";
import { ScoresChart } from "./ScoresChart";

const evidenceHref = (lessonPeriodId: string, studentId: string) =>
  `/app/lessons/${encodeURIComponent(lessonPeriodId)}/evidence/${encodeURIComponent(studentId)}`;

function Stat({ label, value, detail }: StatView) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardTitle className="text-xl">{value}</CardTitle>
        {detail && <CardDescription>{detail}</CardDescription>}
      </CardHeader>
    </Card>
  );
}

/** The four things to know first: latest score, the way it is going, objectives, the note. */
function Stats({ overview }: { overview: Overview }) {
  return (
    <StatGrid>
      {overviewStats(overview).map((stat) => (
        <Stat key={stat.label} {...stat} />
      ))}
    </StatGrid>
  );
}

/** The objectives the learner has a gap in, each with their answers; a line when there are none. */
function GapList({ gaps, studentId }: { gaps: Overview["gaps"]; studentId: string }) {
  if (gaps.length === 0) {
    return <Notice>No gaps in their tests so far.</Notice>;
  }
  return (
    <ItemGroup className="gap-1">
      {gaps.map((gap, index) => (
        <Item key={`${gap.lesson_period_id}-${index}`} className="px-0 max-sm:flex-wrap" size="sm">
          <ItemContent>
            <ItemTitle className="line-clamp-2" title={gap.objective_text}>
              {objectiveShort(gap.objective_text)}
            </ItemTitle>
            <ItemDescription>{lessonShort(gap.lesson_title)}</ItemDescription>
          </ItemContent>
          <ItemActions className="max-sm:basis-full">
            <ScoreBar score={gap} />
            <Link className="text-sm text-primary hover:underline" href={evidenceHref(gap.lesson_period_id, studentId)}>
              See answers
            </Link>
          </ItemActions>
        </Item>
      ))}
    </ItemGroup>
  );
}

/** The objectives the learner has a gap in, each with their answers, and the note that covers them. */
function NeedsHelp({ overview, studentId, firstName }: { firstName: string; overview: Overview; studentId: string }) {
  const [showAll, setShowAll] = useState(false);
  const toggleShowAll = () => setShowAll((all) => !all);
  const { shown, canToggle, toggleLabel, reviewNote } = needsHelpView(overview, showAll);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Where {firstName} needs help</CardTitle>
        <CardDescription>Objectives marked as gaps, the newest test first</CardDescription>
      </CardHeader>
      <CardContent>
        <GapList gaps={shown} studentId={studentId} />
        {canToggle && (
          <Button className="mt-2" size="sm" variant="ghost" onClick={toggleShowAll}>
            {toggleLabel}
          </Button>
        )}
      </CardContent>
      {reviewNote && (
        <CardFooter className="justify-between gap-3">
          <span className="text-sm text-muted-foreground">
            Their revision note for {reviewNote.lessonTitle} is waiting for you.
          </span>
          <Link className={buttonVariants({ size: "sm" })} href={reviewNote.href}>
            Review note
          </Link>
        </CardFooter>
      )}
    </Card>
  );
}

/** A learner's page, first tab: where they stand, then what to do about it. */
export function LearnerOverview({
  overview,
  studentId,
  firstName,
}: {
  firstName: string;
  overview: Overview;
  studentId: string;
}) {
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
    <OverviewLayout>
      <Stats overview={overview} />
      <HelpAndChart>
        <NeedsHelp firstName={firstName} overview={overview} studentId={studentId} />
        <ScoresChart history={overview.history} />
      </HelpAndChart>
    </OverviewLayout>
  );
}
