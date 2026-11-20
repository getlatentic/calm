import { Card, CardContent } from "@/shared/components/ui/card";
import { buttonVariants } from "@/shared/components/ui/button";
/**
 * The teacher's review of a generated lesson note, as CALM asks for it (ContentDecision). The
 * note text is an illustration of the objective.
 */
const TABS = ["Plan", "Note", "Slides", "Class test"];

export function LessonNoteReview({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      data-hero-card
      className={`w-full max-w-[500px] ${className}`}
    >
      <Card className="overflow-hidden border-primary/25 shadow-(--shadow-lift)"><CardContent>
        <div className="flex gap-1 border-b border-border bg-background px-4 pt-3">
          {TABS.map((tab) => (
            <span
              key={tab}
              className={`rounded-t-lg px-3 py-2 text-sm font-semibold ${
                tab === "Note"
                  ? "border border-b-0 border-border bg-card text-foreground"
                  : "text-muted-foreground"
              }`}
            >
              {tab}
            </span>
          ))}
        </div>
        <div className="flex items-center justify-between gap-3 border-b border-border px-6 py-3">
          <span className="text-sm font-semibold text-foreground">
            Lesson note · Mixed fractions
          </span>
          <span className="shrink-0 whitespace-nowrap rounded-full border border-primary/25 bg-accent px-2.5 py-0.5 text-xs font-semibold text-primary">
            Ready for review
          </span>
        </div>
        <div className="space-y-3 px-6 py-5 text-[15px] leading-relaxed text-foreground">
          <p className="rounded-lg bg-accent px-3 py-2 text-sm text-primary">
            Objective: convert improper fractions to mixed fractions and vice
            versa
          </p>
          <p className="font-semibold">Worked example</p>
          <p>
            To write 7/4 as a mixed fraction, divide 7 by 4. It goes 1 time with
            3 left over, so{" "}
            <span className="whitespace-nowrap">7/4 = 1 3/4</span>.
          </p>
          <p className="font-semibold">Practice</p>
          <p>Write 9/2 and 11/3 as mixed fractions.</p>
        </div>
        <div className="flex flex-col gap-3 border-t border-border bg-background px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-sm font-semibold text-foreground">
            Approve the lesson note?
          </span>
          <span className="flex gap-2">
            <span className={buttonVariants({ variant: "outline" })}>
              Ask for changes
            </span>
            <span className={buttonVariants()}>
              Approve
            </span>
          </span>
        </div>
      </CardContent></Card>
    </div>
  );
}
