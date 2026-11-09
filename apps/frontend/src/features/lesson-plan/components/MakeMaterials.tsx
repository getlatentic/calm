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

/** One material to make: its button, or a way into it once it exists. The agent's work is in its tab. */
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
  const stopped =
    !generate.isPending && (generate.failure !== null || generate.isError);
  const label = info.label.toLowerCase();

  if (made && !generate.isPending) {
    return (
      <Link
        href={`/research/teacher/content/${made.id}`}
        className={buttonClass({ variant: "outline", size: "sm" })}
      >
        {made.review_status === "approved"
          ? `Open ${label}`
          : `Review ${label}`}
      </Link>
    );
  }
  return (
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
