import type { ReactNode } from "react";

import { MutedText } from "@/shared/components/ui/Text";

/** The column a lesson's home is set in. */
export function LessonLayout({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-5">{children}</div>;
}

/** The lesson's name, and the week it falls in once the lesson is known. */
export function LessonHeader({ title, week }: { title: string; week?: number }) {
  const hasWeek = week !== undefined;
  return (
    <header className="flex flex-col gap-1">
      <h1 className="text-2xl font-semibold text-foreground">{title}</h1>
      {hasWeek && <MutedText size="xs">Week {week}</MutedText>}
    </header>
  );
}
