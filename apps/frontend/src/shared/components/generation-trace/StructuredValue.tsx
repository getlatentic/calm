"use client";

/** Parse a recorded field as JSON if it looks like an object/array, else undefined. */
function tryParse(raw: string): unknown {
  const trimmed = raw.trim();
  if (!(trimmed.startsWith("{") || trimmed.startsWith("["))) return undefined;
  try {
    return JSON.parse(trimmed);
  } catch {
    return undefined;
  }
}

/** Recursively render a parsed JSON value as a readable, labelled structure. */
function Node({ value }: { value: unknown }) {
  if (Array.isArray(value)) {
    return (
      <ol className="space-y-1.5">
        {value.map((item, i) => (
          <li key={i} className="rounded-lg border border-(--line) bg-(--surface) p-2">
            <Node value={item} />
          </li>
        ))}
      </ol>
    );
  }
  if (value && typeof value === "object") {
    return (
      <dl className="space-y-1.5">
        {Object.entries(value as Record<string, unknown>).map(([key, child]) => (
          <div key={key} className="grid grid-cols-[9rem_1fr] gap-2">
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-(--muted)">
              {key.replace(/_/g, " ")}
            </dt>
            <dd className="min-w-0">
              <Node value={child} />
            </dd>
          </div>
        ))}
      </dl>
    );
  }
  return (
    <span className="whitespace-pre-wrap break-words text-(--ink)">
      {value === null ? "—" : String(value)}
    </span>
  );
}

/**
 * Renders a recorded output field as a structured, readable view: JSON becomes a
 * labelled key/value tree (arrays as lists), anything else renders as prose. Keeps
 * the replay log inspectable without dumping unformatted text.
 */
export function StructuredValue({ raw }: { raw: string }) {
  const parsed = tryParse(raw);
  if (parsed === undefined) {
    return <p className="whitespace-pre-wrap text-sm leading-relaxed text-(--ink)">{raw}</p>;
  }
  return (
    <div className="text-sm">
      <Node value={parsed} />
    </div>
  );
}
