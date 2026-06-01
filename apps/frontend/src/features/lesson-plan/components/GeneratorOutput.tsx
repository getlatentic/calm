"use client";

import { Card, CardTitle } from "@/shared/components/ui/Card";
import { Button } from "@/shared/components/ui/Button";
import { Badge } from "@/shared/components/ui/Badge";
import { PlanGenerationResponse } from "../hooks/usePlanGenerator";
import { ArtefactJobStatusResponse } from "../lib/artefactJobs";
import { SessionPlanView } from "./SessionPlanView";
import { RevisionChatPanel } from "./RevisionChatPanel";

interface GeneratorOutputProps {
  planData: PlanGenerationResponse | null;
  artefactJob: ArtefactJobStatusResponse | null;
  isStreamConnected: boolean;
  isApproving: boolean;
  isCompiling: boolean;
  onApprove: (id: string) => void;
  onCompile: (id: string) => void;
  onRegenerate: () => void;
  compiledArtefactId: string | null;
}

export const GeneratorOutput = ({
  planData,
  artefactJob,
  isStreamConnected,
  isApproving,
  isCompiling,
  onApprove,
  onCompile,
  onRegenerate,
  compiledArtefactId,
}: GeneratorOutputProps) => {
  if (!planData) {
    return (
      <Card
        variant="glass"
        className="h-full flex items-center justify-center p-10 animate-fade-up delay-2"
      >
        <div className="text-center space-y-2">
          <CardTitle className="text-gray-400">Nothing generated yet</CardTitle>
          <p className="text-gray-400">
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
            {isStreamConnected && <Badge variant="accent">LIVE</Badge>}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!isApproved ? (
            <Button
              onClick={() => onApprove(planData.version_id)}
              isLoading={isApproving}
            >
              Approve Plan
            </Button>
          ) : (
            <Button
              onClick={() => onCompile(planData.version_id)}
              isLoading={isCompiling}
            >
              Create Pack
            </Button>
          )}
          <Button variant="ghost" onClick={onRegenerate}>
            Regenerate
          </Button>
        </div>
      </div>

      {artefactJob && (
        <div className="bg-gray-50 rounded-xl p-4 border border-(--line)">
          <div className="flex justify-between items-center mb-2">
            <span className="text-sm font-semibold">Artefact Job</span>
            <Badge
              variant={
                artefactJob.status === "completed" ? "success" : "warning"
              }
            >
              {artefactJob.status}
            </Badge>
          </div>
          <p className="text-xs text-gray-500 font-mono">
            {artefactJob.artefact_build_job_id}
          </p>
          {artefactJob.error_message && (
            <p className="text-xs text-rose-500 mt-1">
              {artefactJob.error_message}
            </p>
          )}
        </div>
      )}

      {compiledArtefactId && (
        <div className="bg-emerald-50 rounded-xl p-4 border border-emerald-100 flex items-center justify-between">
          <div>
            <p className="text-green-800 font-semibold mb-1">
              Pack Compiled Successfully!
            </p>
            <p className="text-green-600 text-sm">ID: {compiledArtefactId}</p>
          </div>
          <Button
            variant="primary"
            size="sm"
            onClick={() =>
              (window.location.href = `/teacher/lesson-preview/${compiledArtefactId}`)
            }
          >
            Preview Pack
          </Button>
        </div>
      )}

      <div className="mt-4">
        <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-4">
          Content Preview
        </h3>
        <SessionPlanView
          sessionPlan={planData.session_plan}
          metadata={{
            subject: planData.session_plan.subject,
            grade: planData.session_plan.grade,
            term: planData.session_plan.term,
            week: planData.session_plan.week,
            topic: planData.session_plan.topic,
            subtopic: planData.session_plan.subtopic,
            track: planData.session_plan.track,
          }}
        />
      </div>

      {!isApproved && (
        <div className="mt-2">
          <RevisionChatPanel planId={planData.plan_id} />
        </div>
      )}
    </Card>
  );
};
