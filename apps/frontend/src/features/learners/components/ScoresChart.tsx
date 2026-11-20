import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { cn } from "@/shared/lib/utils";

import { BAND_FILL } from "../lib/bands";
import { lessonShort, weekOf } from "../lib/lessonTitle";
import type { LearnerTest } from "../types";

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
        <ol aria-label="Scores, oldest first" className="flex h-36 items-end gap-3 border-b pb-1">
          {history.map((test) => {
            const part = share(test);
            return (
              <li key={`${test.lesson_period_id}-${test.taken_at}`} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                <span className="text-xs tabular-nums text-muted-foreground">
                  {test.correct === null ? "Taken" : test.correct}
                </span>
                <span
                  aria-hidden="true"
                  className={cn("w-full max-w-10 rounded-t-sm", BAND_FILL[test.band])}
                  style={{ height: `${Math.max(6, Math.round((part ?? 0.5) * 100))}%` }}
                />
                <span className="sr-only">{lessonShort(test.lesson_title)}</span>
              </li>
            );
          })}
        </ol>
        <ol aria-hidden="true" className="mt-1.5 flex gap-3">
          {history.map((test) => (
            <li key={`${test.lesson_period_id}-${test.taken_at}`} className="flex-1 truncate text-center text-[11px] text-muted-foreground" title={lessonShort(test.lesson_title)}>
              {weekOf(test.lesson_title) ?? "·"}
            </li>
          ))}
        </ol>
        <p aria-hidden="true" className="mt-1 text-center text-[11px] text-muted-foreground">
          Week
        </p>
      </CardContent>
    </Card>
  );
}
