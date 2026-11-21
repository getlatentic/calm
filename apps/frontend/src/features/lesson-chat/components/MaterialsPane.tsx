import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Link } from "@/shared/router";

import type { Attached, Material } from "../lib/attachments";
import type { PlanState, ToMake } from "../lib/notMade";
import { MaterialDetail } from "./MaterialDetail";

const state = (material: Material): string =>
  material.approvedVersion === null
    ? `v${material.newestVersion} · draft`
    : material.newestVersion > material.approvedVersion
      ? `v${material.approvedVersion} approved · v${material.newestVersion} waiting`
      : `v${material.approvedVersion} approved`;

function MaterialCard({
  material,
  onOpen,
  onChange,
}: {
  material: Material;
  onOpen: () => void;
  onChange: () => void;
}) {
  return (
    <li className="rounded-xl border border-border bg-card px-4 py-3" data-material={material.contentId}>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="mr-auto text-sm font-semibold text-foreground">{material.label}</h3>
        {material.approvedVersion !== null ? <Badge variant="success">Approved</Badge> : <Badge variant="outline">Draft</Badge>}
      </div>
      <p className="mt-0.5 text-xs text-muted-foreground">{state(material)}</p>
      <div className="mt-2 flex gap-2">
        <Button size="xs" variant="outline" onClick={onOpen} data-testid={`open-${material.contentId}`}>
          Open
        </Button>
        <Button size="xs" variant="ghost" onClick={onChange}>
          Change
        </Button>
      </div>
    </li>
  );
}

function NotMade({ toMake, onMake }: { toMake: readonly ToMake[]; onMake: (item: ToMake) => void }) {
  if (toMake.length === 0) return null;
  return (
    <section aria-label="Not made" className="mt-5 flex flex-col gap-2">
      <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground/70">Not made</h3>
      <ul className="flex flex-col">
        {toMake.map((item) => (
          <li
            key={item.type}
            className="flex items-center gap-3 border-t border-border py-2 first:border-t-0"
            data-not-made={item.type}
          >
            <span className="mr-auto text-sm text-foreground">{item.label}</span>
            {item.ways ? (
              <Link href={item.ways} className="text-xs text-muted-foreground hover:text-foreground">
                Import, write or reuse
              </Link>
            ) : null}
            <Button size="xs" variant="outline" onClick={() => onMake(item)} data-testid={`make-${item.type}`}>
              + Make
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * The materials of the lesson beside its chats: each with what it is at; one opened shows its
 * page, its versions, and the chat that made each.
 */
export function MaterialsPane({
  materials,
  isLoading,
  open,
  chatNameOf,
  onOpen,
  onClose,
  onChange,
  toMake,
  onMake,
  planState,
}: {
  materials: readonly Material[];
  isLoading: boolean;
  /** The material and version open, if one is. */
  open: Attached | null;
  chatNameOf: (chatId: string) => string | null;
  onOpen: (contentId: string, version: number) => void;
  onClose: () => void;
  /** Attach a version of a material to the next message. */
  onChange: (contentId: string, version: number) => void;
  /** What the lesson can have and has not. */
  toMake: readonly ToMake[];
  /** Ask the chat's agent to make one. */
  onMake: (item: ToMake) => void;
  /** Where the lesson's plan stands. */
  planState: PlanState;
}) {
  if (isLoading) return <p className="text-sm text-muted-foreground">Loading the materials…</p>;
  const opened = open ? materials.find((m) => m.contentId === open.contentId) : undefined;
  if (open && opened) {
    return (
      <MaterialDetail
        material={opened}
        version={open.version}
        chatNameOf={chatNameOf}
        onVersion={(version) => onOpen(open.contentId, version)}
        onBack={onClose}
        onChange={(version) => onChange(open.contentId, version)}
      />
    );
  }
  return (
    <div>
      {materials.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {toMake.length > 0
            ? "Nothing is made for this lesson yet."
            : "Nothing is made for this lesson yet. Materials open once its plan is approved."}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {materials.map((material) => (
            <MaterialCard
              key={material.contentId}
              material={material}
              onOpen={() => onOpen(material.contentId, material.newestVersion)}
              onChange={() => onChange(material.contentId, material.newestVersion)}
            />
          ))}
        </ul>
      )}
      {planState === "draft" ? (
        <p className="mt-4 text-xs text-muted-foreground">
          Read the plan and approve it, and the other materials can be made.
        </p>
      ) : null}
      <NotMade toMake={toMake} onMake={onMake} />
    </div>
  );
}
