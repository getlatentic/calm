import { ContentChat } from "@/features/content-chat/ContentChat";
import { LessonContentCard } from "@/features/content/components/LessonContentCard";
import { Card, CardTitle } from "@/shared/components/ui/Card";
import { Button } from "@/shared/components/ui/Button";
import { Badge } from "@/shared/components/ui/Badge";
import { PlanGenerationResponse } from "../hooks/usePlanGenerator";
import { SessionPlanView } from "./SessionPlanView";
import { useTextSelection } from "../hooks/useTextSelection";

interface GeneratorOutputProps {
  planData: PlanGenerationResponse | null;
  isApproving: boolean;
  onApprove: (id: string) => void;
  onRegenerate: () => void;
}

/**
 * Renders a generated lesson plan with its approve / regenerate actions and the
 * chat with the agent that wrote it. Once approved, the lesson's content (lesson note, class
 * test, revision note) is created and reviewed below the plan.
 */
export const GeneratorOutput = ({
  planData,
  isApproving,
  onApprove,
  onRegenerate,
}: GeneratorOutputProps) => {
  const { selection, clear } = useTextSelection();
  if (!planData) {
    return (
      <Card
        variant="glass"
        className="h-full flex items-center justify-center p-10 animate-fade-up delay-2"
      >
        <div className="text-center space-y-2">
          <CardTitle className="text-(--faint)">Nothing generated yet</CardTitle>
          <p className="text-(--faint)">
            Select a session and generate to see results.
          </p>
        </div>
      </Card>
    );
  }

  const isApproved = planData.version_status === "approved";

  return (
    <Card className="animate-fade-up delay-2 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <CardTitle>Generated Plan</CardTitle>
          <div className="flex items-center gap-2 mt-2">
            <Badge variant={isApproved ? "success" : "default"}>
              {planData.version_status?.toUpperCase() ?? "DRAFT"}
            </Badge>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!isApproved ? (
            <ContentChat
              contentId={planData.plan_id}
              highlight={selection}
              onSent={clear}
            />
          ) : null}
          {!isApproved ? (
            <Button
              onClick={() => onApprove(planData.version_id)}
              isLoading={isApproving}
            >
              Approve Plan
            </Button>
          ) : null}
          <Button variant="ghost" onClick={onRegenerate}>
            Regenerate
          </Button>
        </div>
      </div>

      {isApproved && (
        <div className="rounded-xl border border-(--success-tint) bg-(--success-tint) p-4">
          <p className="text-sm font-semibold text-green-800">Plan approved</p>
          <p className="mt-1 text-sm text-green-700">
            Next: create and approve this lesson&apos;s lesson note, class test and revision
            note below. Each student&apos;s own revision note is made when they submit their
            class test.
          </p>
        </div>
      )}

      {isApproved && <LessonContentCard planVersionId={planData.version_id} />}

      <div className="mt-4">
        <h3 className="text-sm font-semibold text-(--ink-2) uppercase tracking-wider mb-4">
          Content Preview
        </h3>
        <SessionPlanView sessionPlan={planData.session_plan} />
      </div>
    </Card>
  );
};
