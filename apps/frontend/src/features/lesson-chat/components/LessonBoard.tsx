import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { Button } from "@/shared/components/ui/button";
import { ErrorText, MutedText } from "@/shared/components/ui/Text";
import { assertNever } from "@/shared/lib/assertNever";

import { type BoardMaking, useLessonBoardScreen } from "../hooks/useLessonBoardScreen";
import { useLessonHeading } from "../hooks/useLessonHeading";
import { type Board, stillToAdd, type WritingPlan } from "../lib/boardView";
import { makeLabel, type ToMake, toMake as toMakeFor } from "../lib/notMade";
import { BoardGrid, StepPager } from "./BoardBody";
import {
  AddChip,
  AddToLesson,
  BoardHeader,
  ChangedPlanNotice,
  CloseBoardButton,
  PhoneFoot,
  StatusPill,
  WritingSteps,
} from "./BoardParts";
import { PlanReview } from "./PlanReview";

type Screen = ReturnType<typeof useLessonBoardScreen>;

function MoreToMake({ toMake, onMake }: { onMake: (item: ToMake) => void; toMake: readonly ToMake[] }) {
  if (toMake.length === 0) {
    return null;
  }
  return (
    <AddToLesson>
      {toMake.map((item) => (
        <AddChip key={item.type} label={item.label} onAdd={() => onMake(item)} />
      ))}
    </AddToLesson>
  );
}

/** The lesson has no plan and none is being written: the way to start one. */
function NoPlan({ busy, onMake }: { busy: boolean; onMake: (item: ToMake) => void }) {
  const [plan] = toMakeFor("none", [], []);
  return (
    <div className="flex flex-col items-start gap-3">
      <MutedText>This lesson has no plan yet.</MutedText>
      <Button disabled={busy} onClick={() => onMake(plan)}>
        {makeLabel(plan.label)}
      </Button>
    </div>
  );
}

function PlanChanged({ board, screen }: { board: Board; screen: Screen }) {
  return (
    <ChangedPlanNotice parts={board.outOfDate}>
      <Button size="sm" onClick={() => screen.updateMaterials(board.updateRequest)}>
        Rewrite {board.outOfDate}
      </Button>
      {board.planIsDraft && (
        <Button disabled={screen.undoing} size="sm" variant="outline" onClick={screen.undoChange}>
          Undo the change
        </Button>
      )}
    </ChangedPlanNotice>
  );
}

/** Every step across on a wide screen; one step at a time on a phone. */
function BoardSteps({ board, screen }: { board: Board; screen: Screen }) {
  if (screen.wide) {
    return <BoardGrid columns={board.columns} openOf={screen.openOf} rows={board.rows} />;
  }
  const page = screen.pageOf(board);
  return page && <StepPager move={screen.move} openOf={screen.openOf} page={page} />;
}

type BoardScreenProps = { board: Board; making: BoardMaking; screen: Screen; title: string };

function BoardScreen({ board, screen, making, title }: BoardScreenProps) {
  const toAdd = stillToAdd(making.toMake, board.rows);
  return (
    <article aria-label="This lesson" className="flex min-h-full flex-col">
      {screen.besideChat && (
        <BoardHeader length={board.duration} title={title}>
          <StatusPill status={board.status} />
          <Button variant={board.reviewVariant} onClick={screen.openReview}>
            Review plan
          </Button>
          <CloseBoardButton onClose={making.onClose} />
        </BoardHeader>
      )}
      {board.changed && <PlanChanged board={board} screen={screen} />}
      {screen.problem && <ErrorText>{screen.problem}</ErrorText>}
      <BoardSteps board={board} screen={screen} />
      <MoreToMake toMake={toAdd} onMake={making.onMake} />
      {screen.tabbed && (
        <PhoneFoot>
          <Button className="h-11 w-full" variant={board.reviewVariant} onClick={screen.openReview}>
            Review plan
          </Button>
        </PhoneFoot>
      )}
      {screen.reading && <PlanReview approval={screen.approval} reading={screen.reading} sheet={screen.sheet} />}
    </article>
  );
}

function WritingScreen({ plan, making, title }: { making: BoardMaking; plan: WritingPlan; title: string }) {
  return (
    <article aria-label="This lesson" className="flex min-h-full flex-col">
      <BoardHeader length={plan.progress} title={title}>
        <StatusPill status={plan.status} />
        <CloseBoardButton onClose={making.onClose} />
      </BoardHeader>
      <WritingSteps columns={plan.columns} />
    </article>
  );
}

/**
 * The lesson beside its chat: the plan's steps across the top and each material made from it as
 * a row of parts, one under each step. It fills in as the agent writes, shows what a plan change
 * touches, and opens the plan to be read through and approved.
 */
export function LessonBoard({ lessonId, making }: { lessonId: string; making: BoardMaking }) {
  const screen = useLessonBoardScreen(lessonId, making);
  // The lesson's own name, as the chat's header gives it, not the plan's long title.
  const { title } = useLessonHeading(lessonId);
  const { view } = screen;
  switch (view.kind) {
    case "board":
      return <BoardScreen board={view} making={making} screen={screen} title={title} />;
    case "loading":
      return <ContentSkeleton label="Reading the lesson" lines={5} />;
    case "noPlan":
      return <NoPlan busy={making.busy} onMake={making.onMake} />;
    case "writing":
      return <WritingScreen making={making} plan={view} title={title} />;
    default:
      return assertNever(view);
  }
}
