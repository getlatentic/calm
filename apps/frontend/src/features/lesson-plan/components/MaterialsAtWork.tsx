import { LiveWork } from "@/features/content-chat/LiveWork";
import { failureLine } from "@/features/content/failure";
import {
  useContentTypes,
  useGenerateContent,
} from "@/features/content/hooks/useContent";
import { useGenerationProgress } from "@/features/content/hooks/useGenerationProgress";
import type { ContentTypeInfo } from "@/features/content/types";
import { materialsToMake } from "@/features/lesson-home/lib/lessonHome";

/** The agent writing one material, drawn as its chat is; nothing when it is not at work. */
function WorkOn({
  info,
  planVersionId,
}: {
  info: ContentTypeInfo;
  planVersionId: string;
}) {
  const generate = useGenerateContent(planVersionId, info.type);
  const failure = generate.failure ?? (generate.isError ? "refused" : null);
  const stopped = !generate.isPending && failure !== null;
  const progress = useGenerationProgress(
    planVersionId,
    info.type,
    generate.isPending,
    stopped,
  );
  const label = info.label.toLowerCase();

  if (generate.isPending || (stopped && progress.length > 0)) {
    return (
      <LiveWork
        events={progress}
        stopped={stopped}
        title={
          stopped
            ? `The agent could not finish the ${label}`
            : `The agent is writing the ${label}`
        }
        footer={
          stopped
            ? failureLine(failure ?? "refused")
            : "It takes a few minutes. You can leave this page; the lesson page shows it when it is made."
        }
      />
    );
  }
  return stopped ? (
    <p className="text-xs text-(--danger-ink)">
      {failureLine(failure ?? "refused")}
    </p>
  ) : null;
}

/** Every material the agent is writing from this plan, one after another, at the top of the agent's tab. */
export function MaterialsAtWork({ planVersionId }: { planVersionId: string }) {
  const types = useContentTypes();
  const toMake = materialsToMake(types.data ?? []);
  return (
    <div className="flex flex-col gap-3">
      {toMake.map((info) => (
        <WorkOn key={info.type} info={info} planVersionId={planVersionId} />
      ))}
    </div>
  );
}
