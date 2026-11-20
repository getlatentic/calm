import { termsOf } from "@/features/class-landing/lib/weeks";
import { useTeachingWorkspace } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";
import { ToggleGroup, ToggleGroupItem } from "@/shared/components/ui/toggle-group";

/** The term the teacher is on for the class they have open; choosing one opens that term. */
export function ClassTerm({ classId }: { classId: string }) {
  const { workspaces, currentWorkspace, setWorkspace } = useTeachingWorkspace();
  if (currentWorkspace?.class_id !== classId) return null;
  const terms = termsOf(workspaces, currentWorkspace);
  if (terms.length < 2) return null;
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium">Term you are teaching now</span>
      <ToggleGroup
        aria-label="Term you are teaching now"
        variant="outline"
        size="sm"
        spacing={1}
        value={[currentWorkspace.id]}
        onValueChange={(next) => {
          const chosen = terms.find((term) => term.id === next[0]);
          if (chosen) setWorkspace(chosen);
        }}
        className="flex-wrap"
      >
        {terms.map((term) => (
          <ToggleGroupItem key={term.id} value={term.id}>
            {term.term}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}
