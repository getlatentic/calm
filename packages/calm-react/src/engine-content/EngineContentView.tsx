import type { ComponentType, ReactElement } from "react";

import { assertNever } from "../lib/assertNever";
import { fieldValueView, yesNoText, type Row } from "./fieldValueView";
import { fieldTitle, fieldsOf, kindOf, partsFor } from "./engineParts";
import { EngineManifest, PartField, Spec } from "../content-types";
import { SectionItem, SectionLabel, SectionList } from "../layout/NoteParts";
import { NoteText } from "../text/NoteText";
import { BulletList, FieldBox, GroupBox, ItemCard, ItemList, KindLabel, YesNo } from "./EngineFieldParts";

/** A field list nests inside itself, so the nested list is handed down as `Nested` instead of being named before it exists. */
type NestedFields = ComponentType<{ fields: PartField[]; row: Row }>;

function Item({ field, item, Nested }: { field: PartField; item: Row; Nested: NestedFields }) {
  const kind = field.kinds ? kindOf(item, field.kinds) : undefined;
  const itemFields = kind?.fields ?? field.fields ?? [];
  return (
    <ItemCard>
      {kind && <KindLabel>{fieldTitle(kind.name)}</KindLabel>}
      <Nested fields={itemFields} row={item} />
    </ItemCard>
  );
}

function FieldValue({ field, value, Nested }: { field: PartField; value: unknown; Nested: NestedFields }): ReactElement {
  const view = fieldValueView(field, value);
  const groupFields = field.fields ?? [];
  switch (view.kind) {
    case "group":
      return (
        <GroupBox>
          <Nested fields={groupFields} row={view.row} />
        </GroupBox>
      );
    case "items":
      return (
        <ItemList>
          {view.rows.map((item, index) => (
            <Item key={index} field={field} item={item} Nested={Nested} />
          ))}
        </ItemList>
      );
    case "bullets":
      return (
        <BulletList>
          {view.entries.map((entry, index) => (
            <li key={index}>
              <NoteText text={entry} />
            </li>
          ))}
        </BulletList>
      );
    case "yesNo":
      return <YesNo>{yesNoText(view.yes)}</YesNo>;
    case "text":
      return <NoteText text={view.text} />;
    default:
      return assertNever(view);
  }
}

function Field({ field, value, Nested }: { field: PartField; value: unknown; Nested: NestedFields }) {
  if (value === undefined || value === null) return null;
  return (
    <FieldBox title={fieldTitle(field.name)}>
      <FieldValue field={field} value={value} Nested={Nested} />
    </FieldBox>
  );
}

function Fields({ fields, row }: { fields: PartField[]; row: Row }) {
  return (
    <>
      {fields.map((field) => (
        <Field key={field.name} field={field} value={row[field.name]} Nested={Fields} />
      ))}
    </>
  );
}

/** Content drafted part by part: one section per unit, each drawn from its unit's schema. */
export function EngineContentView({ manifest, spec }: { manifest: EngineManifest; spec: Spec | null }) {
  return (
    <SectionList>
      {manifest.sections.map((section) => (
        <SectionItem key={section.unit_id}>
          <SectionLabel>{section.label}</SectionLabel>
          <Fields fields={fieldsOf(section.part, partsFor(section, spec))} row={section.part} />
        </SectionItem>
      ))}
    </SectionList>
  );
}
