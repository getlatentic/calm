import { initialsOf } from "@/shared/components/layouts/initials";
import { Avatar, AvatarFallback } from "@/shared/components/ui/avatar";
import { Badge } from "@/shared/components/ui/badge";

import { BAND_BADGE, BAND_LABEL } from "../lib/bands";
import type { ClassBand } from "../types";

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
      <div className="flex min-w-0 flex-col gap-1">
        <h1 className="truncate text-2xl font-semibold text-foreground">{name}</h1>
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          {line ? <span>{line}</span> : null}
          {band ? <Badge variant={BAND_BADGE[band]}>{BAND_LABEL[band]}</Badge> : null}
        </div>
      </div>
    </header>
  );
}
