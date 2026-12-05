import { Button } from "@/shared/components/ui/button";

import { FinalStepModel } from "./h2StepModels";
import { RatingComments } from "./RatingComments";
import { RatingSaveControls } from "./RatingSaveControls";

type ChecklistRow = FinalStepModel["checklist"][number];

function Completion({ model }: { model: FinalStepModel }) {
  const status = model.isComplete
    ? "All section comparisons are complete."
    : "You need to finish every section before saving.";
  return (
    <div className="rounded-none border border-border bg-muted px-4 py-3 xl:w-[22rem] xl:shrink-0">
      <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
        Completion
      </h2>
      <p className="mt-2 text-base font-semibold text-foreground">
        {model.ratedCount} of {model.sectionCount} sections rated
      </p>
      <p className="mt-2 text-sm text-muted-foreground">{status}</p>
    </div>
  );
}

function FinalizeIntro({ model }: { model: FinalStepModel }) {
  return (
    <section className="shrink-0 rounded-none border border-border bg-white px-5 py-4">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
        <div className="min-w-0 flex-1 space-y-2">
          <p className="text-sm font-medium text-muted-foreground">Finalize this revision note</p>
          <h1 className="text-2xl font-semibold text-foreground">
            Finish the candidate comparison
          </h1>
          <p className="text-sm leading-6 text-muted-foreground">
            Review any missing sections, then save the revision note.
          </p>
        </div>
        <Completion model={model} />
      </div>
    </section>
  );
}

function ChecklistItem({ row }: { row: ChecklistRow }) {
  const badge = row.complete
    ? { tone: "bg-accent text-primary", label: "Rated" }
    : { tone: "bg-white text-muted-foreground", label: "Needs rating" };
  return (
    <li>
      <Button
        className="h-auto w-full justify-between whitespace-normal rounded-none border-border bg-white px-4 py-3 text-left font-normal hover:border-primary hover:bg-white"
        onClick={row.open}
        variant="ghost"
      >
        <span className="block space-y-1">
          <span className="block text-sm font-semibold text-foreground">{row.title}</span>
          <span className="block text-sm text-muted-foreground">{row.objective}</span>
        </span>
        <span className={`rounded-none px-3 py-1 text-xs font-semibold ${badge.tone}`}>{badge.label}</span>
      </Button>
    </li>
  );
}

function SectionChecklist({ rows }: { rows: ChecklistRow[] }) {
  return (
    <div className="min-h-0 min-w-0 flex-1 rounded-none border border-border bg-muted p-4 min-[1200px]:overflow-y-auto">
      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-foreground">Section checklist</h2>
        <ul className="space-y-3">
          {rows.map((row) => (
            <ChecklistItem key={row.id} row={row} />
          ))}
        </ul>
      </div>
    </div>
  );
}

function SaveSidebar({
  model,
  isSaving,
  onSave,
}: {
  model: FinalStepModel;
  isSaving: boolean;
  onSave: () => void;
}) {
  const showMissing = !model.isComplete;
  return (
    <aside className="min-h-0 shrink-0 rounded-none border border-border bg-muted p-4 min-[1200px]:w-[22rem] min-[1200px]:overflow-y-auto">
      <div className="space-y-6">
        <RatingComments summary={model.commentsSummary} {...model.comments} />
        {showMissing && (
          <div className="rounded-none border border-border bg-white px-4 py-3 text-sm text-muted-foreground">
            Finish these sections before saving: {model.missingNames}
          </div>
        )}
        <div className="space-y-3 border-t border-border pt-4">
          <RatingSaveControls
            canSave={model.canSave}
            footer={model.footer}
            isSaving={isSaving}
            onSaveAndOpenNext={onSave}
          />
        </div>
      </div>
    </aside>
  );
}

/** The last step: how many sections are rated, comments, and saving. */
export function H2FinalStep({
  model,
  isSaving,
  onSave,
}: {
  model: FinalStepModel;
  isSaving: boolean;
  onSave: () => void;
}) {
  return (
    <>
      <FinalizeIntro model={model} />
      <section className="rounded-none border border-border bg-white p-4 min-[1200px]:flex-1 min-[1200px]:min-h-0 min-[1200px]:overflow-hidden">
        <div className="flex flex-col gap-4 min-[1200px]:h-full min-[1200px]:min-h-0 min-[1200px]:flex-row">
          <SectionChecklist rows={model.checklist} />
          <SaveSidebar isSaving={isSaving} model={model} onSave={onSave} />
        </div>
      </section>
    </>
  );
}
