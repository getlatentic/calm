import { assertNever } from "@/shared/lib/assertNever";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { WorkspacePage } from "@/shared/components/workspace/WorkspacePage";

import { LandingHeader } from "./LandingHeader";
import { StartCard, WaitingCard } from "./LandingCards";
import { LandingPanel } from "./LandingPanel";
import { LandingToolbar } from "./LandingToolbar";
import { useClassLanding, type ClassLandingView } from "./useClassLanding";
import { WeekList } from "./WeekList";

type ReadyLanding = Extract<ClassLandingView, { kind: "ready" }>;

function ReadyClass({ landing }: { landing: ReadyLanding }) {
  const hasWeeks = landing.weeks.length > 0;
  const termPicker = { terms: landing.terms, openTermId: landing.openTermId, onSwitch: landing.switchTerm };
  const weekJump = { exists: landing.hasThisWeek, onGo: landing.goToThisWeek };
  return (
    <WorkspacePage panel={<LandingPanel notesToReview={landing.packsToReview} />}>
      <div className="flex flex-col gap-5">
        <LandingHeader heading={landing.heading} subtitle={landing.subtitle} />
        <LandingToolbar termPicker={termPicker} weekJump={weekJump} nothingPlanned={landing.nothingPlanned} />
        {landing.waitingMost && <WaitingCard waiting={landing.waitingMost} />}
        {landing.toStart && <StartCard lesson={landing.toStart} />}
        {landing.schemeFailed && <p className="text-sm text-destructive">Couldn&apos;t load the weeks.</p>}
        {landing.schemeLoading && <ContentSkeleton label="Loading the weeks" />}
        {hasWeeks && <WeekList weeks={landing.weeks} isOpen={landing.isOpen} onToggle={landing.toggle} />}
      </div>
    </WorkspacePage>
  );
}

/** The class the teacher last used: its weeks and lessons, and what waits for them. */
export function ClassLandingPage() {
  const landing = useClassLanding();
  switch (landing.kind) {
    case "loading":
      return null;
    case "no-class":
      return <p className="px-8 py-6 text-sm text-muted-foreground">You are not assigned to a class yet.</p>;
    case "ready":
      return <ReadyClass landing={landing} />;
    default:
      return assertNever(landing);
  }
}
