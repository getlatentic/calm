import type { ComponentProps } from "react";

import type { TeachingWorkspace } from "@/features/teaching-workspace/types";

import { useTeachingWorkspace } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";
import { ToggleGroup, ToggleGroupItem } from "@/shared/components/ui/toggle-group";
import { assertNever } from "@/shared/lib/assertNever";

import { resolveClassTerm, termChosen } from "./classTermModel";
import { BlockLabel, Stack } from "./WorkspaceParts";

function TermChoice({
  current,
  terms,
  onChoose,
}: {
  current: TeachingWorkspace;
  onChoose: (term: TeachingWorkspace) => void;
  terms: TeachingWorkspace[];
}) {
  const chooseTerm = (selectedIds: string[]) => {
    const chosen = termChosen(terms, selectedIds);
    if (chosen) {
      onChoose(chosen);
    }
  };
  const toggleGroup = {
    "aria-label": "Term you are teaching now",
    variant: "outline",
    size: "sm",
    spacing: 1,
    value: [current.id],
    onValueChange: chooseTerm,
    className: "flex-wrap",
  } satisfies ComponentProps<typeof ToggleGroup>;
  return (
    <Stack gap={2}>
      <BlockLabel>Term you are teaching now</BlockLabel>
      <ToggleGroup {...toggleGroup}>
        {terms.map((term) => (
          <ToggleGroupItem key={term.id} value={term.id}>
            {term.term}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </Stack>
  );
}

/** The term the teacher is on for the class they have open; choosing one opens that term. */
export function ClassTerm({ classId }: { classId: string }) {
  const { workspaces, currentWorkspace, setWorkspace } = useTeachingWorkspace();
  const view = resolveClassTerm(classId, workspaces, currentWorkspace);

  switch (view.kind) {
    case "choose":
      return <TermChoice current={view.current} terms={view.terms} onChoose={setWorkspace} />;
    case "hidden":
      return null;
    default:
      return assertNever(view);
  }
}
