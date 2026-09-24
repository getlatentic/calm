import { Link } from "@/shared/router";

import { Badge } from "@/shared/components/ui/Badge";
import { Button } from "@/shared/components/ui/Button";

import { useGenerateMaterial, useLessonMaterials, useMaterialTypes } from "../hooks/useMaterials";
import { audienceLine, currentMaterial, materialStatus } from "../status";
import { MaterialSummary, MaterialTypeInfo } from "../types";

function SpecDetails({ info }: { info: MaterialTypeInfo }) {
  const { spec } = info;
  return (
    <details className="text-xs text-(--ink-2)">
      <summary className="cursor-pointer text-(--accent-deep)">
        What this material must do (spec revision {spec.revision})
      </summary>
      <div className="mt-2 space-y-2">
        <p className="font-semibold">Structure</p>
        <ul className="list-disc pl-5">
          {spec.structure.map((part) => (
            <li key={part}>{part}</li>
          ))}
        </ul>
        <p className="font-semibold">Requirements</p>
        <ul className="list-disc pl-5">
          {spec.requirements.map((requirement) => (
            <li key={requirement}>{requirement}</li>
          ))}
        </ul>
        {spec.adaptable.length > 0 ? (
          <p>
            <span className="font-semibold">Adapted to a learner in:</span>{" "}
            {spec.adaptable.join(", ")}
          </p>
        ) : (
          <p>Never adapted to a learner.</p>
        )}
      </div>
    </details>
  );
}

function MaterialRow({
  info,
  material,
  planVersionId,
}: {
  info: MaterialTypeInfo;
  material: MaterialSummary | undefined;
  planVersionId: string;
}) {
  const generate = useGenerateMaterial(planVersionId);
  const status = materialStatus(material);
  return (
    <li className="space-y-2 border-t border-(--line) pt-3 first:border-t-0 first:pt-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-(--ink)">{info.spec.material}</p>
        <Badge variant={status.variant}>{status.label}</Badge>
      </div>
      <p className="text-xs text-(--muted)">For {audienceLine(info.spec.audience)}</p>
      <SpecDetails info={info} />
      <div className="flex flex-wrap items-center gap-4">
        {material ? (
          <Link
            href={`/research/teacher/materials/${material.id}`}
            className="text-sm font-semibold text-(--accent-deep) hover:underline"
          >
            Review it →
          </Link>
        ) : (
          <Button
            size="sm"
            variant="secondary"
            isLoading={generate.isPending}
            onClick={() => generate.mutate(info.type)}
          >
            Create it
          </Button>
        )}
        {generate.isError ? (
          <span className="text-xs text-(--danger-ink)">Couldn&apos;t create it — try again.</span>
        ) : null}
      </div>
    </li>
  );
}

/**
 * Every material type for this lesson, from the server's list of types: where each stands,
 * what it must do, and the teacher's next action. A type added on the server appears here.
 */
export function LessonMaterialsCard({ planVersionId }: { planVersionId: string }) {
  const types = useMaterialTypes();
  const materials = useLessonMaterials(planVersionId);
  const loaded = materials.data ?? [];

  return (
    <section className="space-y-3 rounded-2xl border border-(--line) bg-(--surface) p-5">
      <div className="space-y-1">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-(--accent-deep)">
          Materials for this lesson
        </p>
        <p className="text-sm text-(--ink-2)">
          Each is generated from your accepted plan and reaches no one until you approve it.
        </p>
      </div>
      {types.isLoading || materials.isLoading ? (
        <p className="text-sm text-(--muted)">Loading…</p>
      ) : types.isError || materials.isError ? (
        <p className="text-sm text-(--danger-ink)">Couldn&apos;t load the materials.</p>
      ) : (
        <ul className="space-y-3">
          {(types.data ?? []).map((info) => (
            <MaterialRow
              key={info.type}
              info={info}
              material={currentMaterial(loaded, info.type)}
              planVersionId={planVersionId}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
