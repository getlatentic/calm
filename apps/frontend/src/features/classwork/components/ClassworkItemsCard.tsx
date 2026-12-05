import type { ReactNode } from "react";

import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";

import type { ManualClassworkEditor } from "../hooks/useManualClassworkEntry";

import { ManualClassworkItemCard } from "./ManualClassworkItemCard";
import { SectionLabel } from "./SectionLabel";

function ItemsHeader({ children }: { children: ReactNode }) {
  return <div className="flex items-center justify-between">{children}</div>;
}

function HeaderButtons({ children }: { children: ReactNode }) {
  return <div className="flex items-center gap-2">{children}</div>;
}

export function ClassworkItemsCard({ editor }: { editor: ManualClassworkEditor }) {
  const cannotSuggest = !editor.canSuggest;
  const itemProps = (item: (typeof editor.draft.items)[number], index: number) => ({
    item,
    index,
    objectives: editor.lesson.objectives,
    knowledgeComponents: editor.lesson.knowledge_components,
    onChange: (next: typeof item) => editor.changeItem(index, next),
    onRemove: () => editor.removeItem(index),
  });
  return (
    <Card as="section">
      <CardContent className="space-y-4">
        <ItemsHeader>
          <SectionLabel>Classwork items</SectionLabel>
          <HeaderButtons>
            <Button
              disabled={cannotSuggest}
              isLoading={editor.isSuggesting}
              variant="secondary"
              onClick={editor.suggestMisconceptions}
            >
              Suggest misconceptions
            </Button>
            <Button variant="secondary" onClick={editor.addItem}>
              + Add item
            </Button>
          </HeaderButtons>
        </ItemsHeader>
        {editor.suggestFailed && (
          <p className="text-sm text-destructive">
            Could not suggest misconceptions — please try again.
          </p>
        )}
        <p className="text-xs text-muted-foreground">
          &ldquo;Suggest misconceptions&rdquo; uses AI to propose a tag for each wrong option —
          review and edit them; they only save when you save the classwork.
        </p>
        {editor.draft.items.map((item, index) => (
          <ManualClassworkItemCard key={index} {...itemProps(item, index)} />
        ))}
      </CardContent>
    </Card>
  );
}
