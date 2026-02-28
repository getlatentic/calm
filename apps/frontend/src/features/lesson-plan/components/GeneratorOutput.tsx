import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Card, CardTitle } from "@/shared/components/ui/Card";
import { Button } from "@/shared/components/ui/Button";
import { Badge } from "@/shared/components/ui/Badge";
import { PlanGenerationResponse } from "../hooks/usePlanGenerator";
import { CompilerJobStatusResponse } from "../lib/compilerJobs";

interface GeneratorOutputProps {
  planData: PlanGenerationResponse | null;
  compileJob: CompilerJobStatusResponse | null;
  isStreamConnected: boolean;
  isApproving: boolean;
  isCompiling: boolean;
  onApprove: (id: string) => void;
  onCompile: (id: string) => void;
  onRegenerate: () => void;
  compiledPackId: string | null;
}

export const GeneratorOutput = ({
  planData,
  compileJob,
  isStreamConnected,
  isApproving,
  isCompiling,
  onApprove,
  onCompile,
  onRegenerate,
  compiledPackId,
}: GeneratorOutputProps) => {
  const [viewMode, setViewMode] = useState<"rendered" | "raw">("rendered");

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
              Compile Pack
            </Button>
          )}
          <Button variant="ghost" onClick={onRegenerate}>
            Regenerate
          </Button>
        </div>
      </div>

      {compileJob && (
        <div className="bg-gray-50 rounded-xl p-4 border border-(--line)">
          <div className="flex justify-between items-center mb-2">
            <span className="text-sm font-semibold">Compilation Job</span>
            <Badge
              variant={
                compileJob.status === "completed" ? "success" : "warning"
              }
            >
              {compileJob.status}
            </Badge>
          </div>
          <p className="text-xs text-gray-500 font-mono">{compileJob.job_id}</p>
          {compileJob.error_message && (
            <p className="text-xs text-rose-500 mt-1">
              {compileJob.error_message}
            </p>
          )}
        </div>
      )}

      {compiledPackId && (
        <div className="bg-emerald-50 rounded-xl p-4 border border-emerald-100 flex items-center justify-between">
          <div>
            <p className="text-green-800 font-semibold mb-1">
              Pack Compiled Successfully!
            </p>
            <p className="text-green-600 text-sm">ID: {compiledPackId}</p>
          </div>
          <Button
            variant="primary"
            size="sm"
            onClick={() =>
              (window.location.href = `/teacher/lesson-preview/${compiledPackId}`)
            }
          >
            Preview Lesson
          </Button>
        </div>
      )}

      <div className="mt-4">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider">
            Content Preview
          </h3>
          <div className="flex bg-gray-100 p-1 rounded-full">
            <button
              onClick={() => setViewMode("rendered")}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${
                viewMode === "rendered"
                  ? "bg-white shadow-xs text-gray-900"
                  : "text-gray-500"
              }`}
            >
              Rendered
            </button>
            <button
              onClick={() => setViewMode("raw")}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${
                viewMode === "raw"
                  ? "bg-white shadow-xs text-gray-900"
                  : "text-gray-500"
              }`}
            >
              Raw
            </button>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-(--line) p-6 min-h-[400px]">
          {viewMode === "rendered" ? (
            <article className="prose prose-sm prose-orange max-w-none">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {planData.lesson_plan_markdown}
              </ReactMarkdown>
            </article>
          ) : (
            <pre className="text-xs font-mono whitespace-pre-wrap text-gray-600 bg-gray-50 p-4 rounded-lg overflow-auto max-h-[600px]">
              {planData.lesson_plan_markdown}
            </pre>
          )}
        </div>
      </div>
    </Card>
  );
};
