import { type KeyboardEvent, useState } from "react";

import { Input } from "@/shared/components/ui/input";
import { Row } from "@/shared/components/ui/Layout";
import { TextButton } from "@/shared/components/ui/TextButton";

import { isEnter } from "../lib/keys";
import { removeAt, replaceAt } from "../lib/listEdit";
import { FieldLabel } from "./ManualFields";

/** One line of the list, to edit or remove. */
function ListRow({ item, onEdit, onRemove }: { item: string; onEdit: (text: string) => void; onRemove: () => void }) {
  return (
    <Row gap={2}>
      <Input value={item} onChange={(event) => onEdit(event.target.value)} />
      <TextButton tone="remove" onClick={onRemove}>
        remove
      </TextButton>
    </Row>
  );
}

/** The field a new line is typed in, added with the button or Enter. */
function AddRow({ placeholder, onAdd }: { onAdd: (text: string) => void; placeholder: string }) {
  const [draftNew, setDraftNew] = useState("");
  const add = () => {
    if (!draftNew.trim()) {
      return;
    }
    onAdd(draftNew.trim());
    setDraftNew("");
  };
  const addOnEnter = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!isEnter(event)) {
      return;
    }
    event.preventDefault();
    add();
  };
  return (
    <Row gap={2}>
      <Input
        placeholder={placeholder}
        value={draftNew}
        onChange={(event) => setDraftNew(event.target.value)}
        onKeyDown={addOnEnter}
      />
      <TextButton tone="add" onClick={add}>
        add
      </TextButton>
    </Row>
  );
}

/** Edit a list of free-text strings: per-row edit + remove, plus an add field. */
export function StringListField({
  label,
  items,
  onChange,
  ruled = false,
}: {
  items: string[];
  label: string;
  onChange: (items: string[]) => void;
  /** Sets the field off from the one above with a rule. */
  ruled?: boolean;
}) {
  const sectionClass = ruled ? "space-y-3 border-t border-border pt-5" : "space-y-2";
  const addPlaceholder = `Add ${label.toLowerCase()}…`;
  return (
    <section className={sectionClass}>
      <FieldLabel>{label}</FieldLabel>
      {items.map((item, index) => (
        <ListRow
          key={index}
          item={item}
          onEdit={(text) => onChange(replaceAt(items, index, text))}
          onRemove={() => onChange(removeAt(items, index))}
        />
      ))}
      <AddRow placeholder={addPlaceholder} onAdd={(text) => onChange([...items, text])} />
    </section>
  );
}
