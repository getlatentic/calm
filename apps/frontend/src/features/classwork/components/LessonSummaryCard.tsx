import { Card, CardContent } from "@/shared/components/ui/card";

import type { ManualClassworkContext } from "../api/manualClasswork";

import { lessonHeading, lessonSubline, objectivesToTagText } from "../classworkText";
import { SectionLabel } from "./SectionLabel";

export function LessonSummaryCard({ lesson }: { lesson: ManualClassworkContext }) {
  const heading = lessonHeading(lesson);
  const subline = lessonSubline(lesson);
  const objectivesText = objectivesToTagText(lesson.objectives.length);
  return (
    <Card as="section">
      <CardContent className="space-y-1">
        <SectionLabel>Lesson</SectionLabel>
        <h2 className="text-lg font-semibold text-foreground">{heading}</h2>
        <p className="text-sm text-muted-foreground">{subline}</p>
        <p className="text-xs text-muted-foreground">{objectivesText}</p>
      </CardContent>
    </Card>
  );
}
