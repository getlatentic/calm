import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { cn } from "@/shared/lib/utils";

import type { LearnerTest } from "../types";

import { BAND_FILL } from "../lib/bands";
import { barHeight } from "../lib/barHeight";
import { lessonShort, weekOf } from "../lib/lessonTitle";
import { BarValue, ScoreBarItem, ScoreBars, WeekCaption, WeekLabel, WeekLabels } from "./LearnerParts";

const scoreLabel = (test: LearnerTest) => (test.correct === null ? "Taken" : test.correct);

const weekLabel = (test: LearnerTest) => weekOf(test.lesson_title) ?? "·";

const share = (test: LearnerTest) => (test.correct === null || !test.out_of ? null : test.correct / test.out_of);

/** Every class test as a bar, oldest first; the bar's colour is the band it put the learner in. */
export function ScoresChart({ history }: { history: LearnerTest[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Scores</CardTitle>
        <CardDescription>Each class test, oldest first</CardDescription>
      </CardHeader>
      <CardContent>
        <ScoreBars label="Scores, oldest first">
          {history.map((test) => {
            const height = barHeight(share(test), 6);
            return (
              <ScoreBarItem key={`${test.lesson_period_id}-${test.taken_at}`}>
                <BarValue>{scoreLabel(test)}</BarValue>
                <span
                  aria-hidden="true"
                  className={cn("w-full max-w-10 rounded-t-sm", BAND_FILL[test.band])}
                  style={{ height }}
                />
                <span className="sr-only">{lessonShort(test.lesson_title)}</span>
              </ScoreBarItem>
            );
          })}
        </ScoreBars>
        <WeekLabels>
          {history.map((test) => (
            <WeekLabel key={`${test.lesson_period_id}-${test.taken_at}`} title={lessonShort(test.lesson_title)}>
              {weekLabel(test)}
            </WeekLabel>
          ))}
        </WeekLabels>
        <WeekCaption />
      </CardContent>
    </Card>
  );
}
