import { formatDistanceToNow } from "date-fns";
import { PlanVersionSummary } from "../hooks/useSessionPlans";
import { Button } from "@/shared/components/ui/Button";

interface SessionHistoryCardProps {
  versions: PlanVersionSummary[];
  onResume: (versionId: string) => void;
  onPreview: (artefactId: string) => void;
  onNewVersion: () => void;
}

export function SessionHistoryCard({
  versions,
  onResume,
  onPreview,
  onNewVersion,
}: SessionHistoryCardProps) {
  const latestVersion = versions[0];
  if (!latestVersion) return null;

  return (
    <div className="animate-fade-in rounded-2xl border border-gray-200 bg-white p-5 shadow-sm lg:p-6">
      <div className="flex items-start justify-between mb-4">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">
            Existing Lesson Plan Versions
          </h3>
          <p className="mt-1 text-sm text-gray-500">
            Versions created for{" "}
            <span className="font-medium text-gray-700">
              {latestVersion.subtopic || "this session"}
            </span>
            .
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={onNewVersion}>
          Start Fresh
        </Button>
      </div>

      <div className="space-y-3">
        {versions.map((version) => {
          const isApproved = version.status === "approved";
          const hasPack = version.artefact_id;
          return (
            <div
              key={version.version_id}
              className="flex items-center justify-between border-t border-gray-100 pt-3 first:border-0 first:pt-0"
            >
              <div className="flex flex-col">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-gray-500 font-mono">
                    {version.version_id.slice(0, 8)}...
                  </span>
                  <span
                    className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] uppercase font-bold tracking-wide ${
                      isApproved
                        ? "bg-green-100 text-green-800"
                        : "bg-yellow-100 text-yellow-800"
                    }`}
                  >
                    {version.status}
                  </span>
                </div>
                <div className="text-xs text-gray-400 mt-1">
                  {formatDistanceToNow(new Date(version.created_at), {
                    addSuffix: true,
                  })}
                </div>
              </div>

              <div className="flex gap-2">
                {hasPack && (
                  <Button
                    variant="secondary"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() => onPreview(version.artefact_id!)}
                  >
                    Preview Pack
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs"
                  onClick={() => onResume(version.version_id)}
                >
                  Open
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
