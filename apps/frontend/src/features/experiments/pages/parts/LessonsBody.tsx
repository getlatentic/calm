import { assertNever } from "@/shared/lib/assertNever";

import { emptyLessonsCopy, type LessonsView } from "../lessonsView";
import { LessonList } from "./LessonList";
import { LoadingPanel } from "./LoadingPanel";
import { Panel } from "./Panel";
import { MutedText } from "./Text";

function EmptyLessons({ all }: { all: boolean }) {
  const { heading, detail } = emptyLessonsCopy(all);
  return (
    <Panel>
      <h3 className="font-semibold text-foreground">{heading}</h3>
      <MutedText className="mt-1">{detail}</MutedText>
    </Panel>
  );
}

/** What the teacher's lessons page shows below its tabs. */
export function LessonsBody({ view }: { view: LessonsView }) {
  switch (view.kind) {
    case "empty":
      return <EmptyLessons all={view.all} />;
    case "lessons":
      return <LessonList lessons={view.lessons} />;
    case "loading":
      return <LoadingPanel label="Loading your lessons" />;
    case "signed-out":
      return (
        <Panel>
          <MutedText>Sign in with a teacher code to see your lessons.</MutedText>
        </Panel>
      );
    default:
      return assertNever(view);
  }
}
