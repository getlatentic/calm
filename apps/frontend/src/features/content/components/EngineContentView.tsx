import { fieldTitle, fieldsOf } from "../engineParts";
import { EngineManifest, PartField } from "../types";
import { NoteText } from "./NoteText";

function FieldValue({ field, value }: { field: PartField; value: unknown }) {
  if (field.type === "items" && Array.isArray(value)) {
    return (
      <ol className="space-y-3">
        {value.map((item, index) => (
          <li key={index} className="space-y-2 rounded-xl border border-(--line) p-3">
            {(field.fields ?? []).map((sub) => (
              <Field key={sub.name} field={sub} value={(item as Record<string, unknown>)[sub.name]} />
            ))}
          </li>
        ))}
      </ol>
    );
  }
  if (Array.isArray(value)) {
    return (
      <ul className="list-disc space-y-1 pl-5 text-sm text-(--ink)">
        {value.map((entry, index) => (
          <li key={index}>
            <NoteText text={String(entry)} />
          </li>
        ))}
      </ul>
    );
  }
  return <NoteText text={String(value)} />;
}

function Field({ field, value }: { field: PartField; value: unknown }) {
  if (value === undefined || value === null) return null;
  return (
    <div className="space-y-1">
      <p className="text-xs font-semibold text-(--ink-2)">{fieldTitle(field.name)}</p>
      <FieldValue field={field} value={value} />
    </div>
  );
}

/** Engine-built content: one section per unit, each drawn from its spec's part schema. */
export function EngineContentView({
  manifest,
  parts,
}: {
  manifest: EngineManifest;
  parts: PartField[] | null;
}) {
  return (
    <ol className="space-y-5">
      {manifest.sections.map((section) => (
        <li
          key={section.unit_id}
          className="space-y-3 rounded-2xl border border-(--line) bg-(--surface) p-5"
        >
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-(--accent-deep)">
            {section.label}
          </p>
          {fieldsOf(section.part, parts).map((field) => (
            <Field key={field.name} field={field} value={section.part[field.name]} />
          ))}
        </li>
      ))}
    </ol>
  );
}
