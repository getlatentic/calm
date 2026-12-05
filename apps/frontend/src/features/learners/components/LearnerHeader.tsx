import { initialsOf } from "@/shared/components/layouts/initials";
import { Avatar, AvatarFallback } from "@/shared/components/ui/avatar";
import { Badge } from "@/shared/components/ui/badge";

import { BAND_BADGE, BAND_LABEL } from "../lib/bands";
import type { ClassBand } from "../types";
import { HeaderText, LearnerMeta, LearnerName } from "./LearnerParts";

/** The learner: their name, class and student ID, and their standing from the latest test. */
export function LearnerHeader({
  name,
  line,
  band,
}: {
  name: string;
  line: string | undefined;
  band: ClassBand | null;
}) {
  return (
    <header className="flex items-center gap-4">
      <Avatar size="lg" className="size-12" aria-hidden="true">
        <AvatarFallback>{initialsOf(name)}</AvatarFallback>
      </Avatar>
      <HeaderText>
        <LearnerName>{name}</LearnerName>
        <LearnerMeta>
          {line && <span>{line}</span>}
          {band && <Badge variant={BAND_BADGE[band]}>{BAND_LABEL[band]}</Badge>}
        </LearnerMeta>
      </HeaderText>
    </header>
  );
}
