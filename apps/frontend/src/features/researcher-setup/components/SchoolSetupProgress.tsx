import { useAuthMe } from "@/shared/hooks/useAuthMe";
import { Link } from "@/shared/router";
import { Card, CardContent } from "@/shared/components/ui/card";

type StepState = "done" | "current" | "todo";

type Step = {
  n: number;
  label: string;
  href: string;
  state: StepState;
};

type SchoolSetupProgressProps = {
  schoolId: string;
  /** Drives the done/current cues — a class workspace is the gate for learners + experiments. */
  workspaceCount: number;
};

/** A numbered progress rail above the school-setup tabs: details, then a class and teacher, then
 *  learners, and for a researcher an experiment. Learners need a class first. */
export function SchoolSetupProgress({
  schoolId,
  workspaceCount,
}: SchoolSetupProgressProps) {
  const { data: actor } = useAuthMe();
  const hasWorkspace = workspaceCount > 0;
  const steps: Step[] = [
    {
      n: 1,
      label: "School details",
      href: `/admin/schools/${schoolId}/details`,
      state: "done",
    },
    {
      n: 2,
      label: "Add a class & teacher",
      href: `/admin/schools/${schoolId}/classes`,
      state: hasWorkspace ? "done" : "current",
    },
    {
      n: 3,
      label: "Add learners",
      href: `/admin/schools/${schoolId}/learners`,
      state: hasWorkspace ? "current" : "todo",
    },
  ];
  if (actor?.is_research_manager) {
    steps.push({
      n: 4,
      label: "Create experiment",
      href: `/research/experiments/new?schoolId=${schoolId}`,
      state: "todo",
    });
  }

  return (
    <Card size="sm" className="py-3"><CardContent>
      <nav
        aria-label="School setup progress"
        className="flex flex-wrap items-center gap-x-3 gap-y-3"
      >
        {steps.map((step, index) => (
          <div key={step.n} className="flex items-center gap-3">
            <Link href={step.href} className="flex items-center gap-2">
              <span className={markerClass(step.state)}>
                {step.state === "done" ? "✓" : step.n}
              </span>
              <span className={labelClass(step.state)}>{step.label}</span>
            </Link>
            {index < steps.length - 1 && (
              <span className="text-muted-foreground" aria-hidden>
                →
              </span>
            )}
          </div>
        ))}
      </nav>
    </CardContent></Card>
  );
}

const MARKER_BASE =
  "flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ";

function markerClass(state: StepState): string {
  if (state === "done")
    return MARKER_BASE + "bg-primary text-white";
  if (state === "current")
    return (
      MARKER_BASE +
      "border-2 border-primary text-primary"
    );
  return MARKER_BASE + "border border-border text-muted-foreground";
}

function labelClass(state: StepState): string {
  if (state === "current") return "text-sm font-semibold text-foreground";
  if (state === "done") return "text-sm text-foreground";
  return "text-sm text-muted-foreground";
}
