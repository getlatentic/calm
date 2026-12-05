import { Card, CardContent } from "@/shared/components/ui/card";

import { BackToLessonPreparation } from "./BackToLessonPreparation";
import { SectionLabel } from "./SectionLabel";

export function ClassworkLockedCard({ experimentId }: { experimentId: string }) {
  return (
    <Card as="section">
      <CardContent className="space-y-2">
        <SectionLabel>Locked</SectionLabel>
        <p className="text-sm text-foreground">
          This assessment has been released to students, so its classwork is frozen and can no
          longer be edited.
        </p>
        <BackToLessonPreparation experimentId={experimentId} />
      </CardContent>
    </Card>
  );
}
