import { materialsToMake } from "@/features/lesson-home/lib/lessonHome";
import { useContentTypes, useGenerateContent } from "@/features/content/hooks/useContent";
import type { ContentTypeInfo } from "@/features/content/types";
import { Button } from "@/shared/components/ui/Button";

function MakeButton({ info, planVersionId }: { info: ContentTypeInfo; planVersionId: string }) {
  const generate = useGenerateContent(planVersionId, info.type);
  return (
    <Button
      size="sm"
      variant="secondary"
      isLoading={generate.isPending}
      onClick={() => generate.create({})}
    >
      {generate.isPending ? "Creating…" : `Create ${info.label.toLowerCase()}`}
    </Button>
  );
}

/** Once a plan is approved: a button for each material the class can be given from it. */
export function MakeMaterials({ planVersionId }: { planVersionId: string }) {
  const types = useContentTypes();
  const toMake = materialsToMake(types.data ?? []);
  if (toMake.length === 0) return null;
  return (
    <section aria-label="Make the class materials" className="flex flex-col gap-2">
      <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-(--faint)">Make the class materials</h2>
      <div className="flex flex-wrap gap-2">
        {toMake.map((info) => (
          <MakeButton key={info.type} info={info} planVersionId={planVersionId} />
        ))}
      </div>
    </section>
  );
}
