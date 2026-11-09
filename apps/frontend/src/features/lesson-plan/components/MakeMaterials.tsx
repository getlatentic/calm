import { LiveWork } from "@/features/content-chat/LiveWork";
import { failureLine } from "@/features/content/failure";
import { useGenerationProgress } from "@/features/content/hooks/useGenerationProgress";
import {
  useContentTypes,
  useGenerateContent,
  useLessonContent,
} from "@/features/content/hooks/useContent";
import { currentContent } from "@/features/content/status";
import type { ContentTypeInfo } from "@/features/content/types";
import { materialsToMake } from "@/features/lesson-home/lib/lessonHome";
import { Button, buttonClass } from "@/shared/components/ui/Button";
import { Link } from "@/shared/router";

/**
 * One material to make: its button, then the agent at work while it writes, then a way in once it
 * exists. The job runs on the server, so coming back to the page finds it still going.
 */
function MaterialMaker({
  info,
  planVersionId,
}: {
  info: ContentTypeInfo;
  planVersionId: string;
}) {
  const generate = useGenerateContent(planVersionId, info.type);
  const made = currentContent(
    useLessonContent(planVersionId).data ?? [],
    info.type,
  );
  const failure = generate.failure ?? (generate.isError ? "refused" : null);
  const stopped = !generate.isPending && failure !== null;
  const progress = useGenerationProgress(
    planVersionId,
    info.type,
    generate.isPending,
    stopped,
  );
  const label = info.label.toLowerCase();

  return (
    <>
      {made && !generate.isPending ? (
        <Link
          href={`/research/teacher/content/${made.id}`}
          className={buttonClass({ variant: "outline", size: "sm" })}
        >
          {made.review_status === "approved"
            ? `Open ${label}`
            : `Review ${label}`}
        </Link>
      ) : (
        <Button
          size="sm"
          variant="secondary"
          isLoading={generate.isPending}
          onClick={() => generate.create({})}
        >
          {generate.isPending
            ? "Creating…"
            : stopped
              ? `Try ${label} again`
              : `Create ${label}`}
        </Button>
      )}
      {generate.isPending || (stopped && progress.length > 0) ? (
        <div className="order-last w-full">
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
        </div>
      ) : stopped ? (
        <p className="order-last w-full text-xs text-(--danger-ink)">
          {failureLine(failure ?? "refused")}
        </p>
      ) : null}
    </>
  );
}

/** Once a plan is approved: a button for each material the class can be given from it. */
export function MakeMaterials({ planVersionId }: { planVersionId: string }) {
  const types = useContentTypes();
  const toMake = materialsToMake(types.data ?? []);
  if (toMake.length === 0) return null;
  return (
    <section
      aria-label="Make the class materials"
      className="flex flex-col gap-2"
    >
      <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-(--faint)">
        Make the class materials
      </h2>
      <div className="flex flex-wrap gap-2">
        {toMake.map((info) => (
          <MaterialMaker
            key={info.type}
            info={info}
            planVersionId={planVersionId}
          />
        ))}
      </div>
    </section>
  );
}
