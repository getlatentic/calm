import { RichText } from "@/shared/components/renderer/RichText";
import { Badge } from "@/shared/components/ui/Badge";

import { useSpec } from "../hooks/useContent";
import {
  checkLabel,
  passageFor,
  sectionCitations,
  specRevisionOf,
} from "../evidence";
import { ContentItem } from "../types";

function Checks({ item }: { item: ContentItem }) {
  const record = item.review;
  if (!record || record.checks.length === 0) return null;
  return (
    <div className="space-y-1.5">
      <h3 className="text-sm font-semibold text-(--ink)">
        What the app checked
      </h3>
      <ul className="space-y-1">
        {record.checks.map((check) => (
          <li key={check.check} className="flex items-start gap-2 text-xs">
            <Badge variant={check.passed ? "success" : "warning"}>
              {check.passed ? "Passed" : "Not met"}
            </Badge>
            <span className="text-(--ink-2)">
              {checkLabel(check.check)}
              {!check.passed && check.message ? (
                <span className="block text-(--muted)">{check.message}</span>
              ) : null}
            </span>
          </li>
        ))}
      </ul>
      {record.version !== item.version ? (
        <p className="text-xs text-(--muted)">
          These ran on version {record.version}; it has changed since.
        </p>
      ) : null}
    </div>
  );
}

function Passages({ item }: { item: ContentItem }) {
  const record = item.review;
  const sections = sectionCitations(item);
  if (!record || sections.length === 0) return null;
  return (
    <div className="space-y-1.5">
      <h3 className="text-sm font-semibold text-(--ink)">
        Passages each section cites
      </h3>
      {sections.map((section) => (
        <div key={section.title} className="space-y-1 text-xs">
          <p className="font-semibold text-(--ink-2)">{section.title}</p>
          {section.refs.map((ref) => {
            const passage = passageFor(record, ref);
            return (
              <details key={ref} className="border-l-2 border-(--line) pl-2">
                <summary className="cursor-pointer text-(--ink-2)">
                  {ref}
                  {passage?.title ? ` · ${passage.title}` : ""}
                </summary>
                <div className="prose prose-sm mt-1 max-h-56 max-w-none overflow-y-auto overscroll-contain text-xs text-(--muted)">
                  {passage ? (
                    <RichText text={passage.excerpt} tables />
                  ) : (
                    <p>The passage was not recorded.</p>
                  )}
                </div>
              </details>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function WrittenTo({ item }: { item: ContentItem }) {
  const spec = useSpec(item.type, specRevisionOf(item));
  const requirements = spec.data?.requirements ?? [];
  if (requirements.length === 0) return null;
  return (
    <details className="text-xs">
      <summary className="cursor-pointer text-sm font-semibold text-(--ink)">
        What it was written to ({requirements.length})
      </summary>
      <p className="mt-1.5 text-(--muted)">
        The requirements the writer was given. The app checks some of them,
        above; read the note against the rest.
      </p>
      <ul className="mt-1.5 list-disc space-y-1 pl-4 text-(--ink-2)">
        {requirements.map((requirement) => (
          <li key={requirement}>{requirement}</li>
        ))}
      </ul>
    </details>
  );
}

/** The evidence beside a note: what the app checked, what each section cites, and what it was written to. */
export function ReviewEvidence({ item }: { item: ContentItem }) {
  if (item.type !== "revision-note" || !item.review) return null;
  return (
    <section className="space-y-4 rounded-2xl border border-(--line) bg-(--surface) p-5">
      <h2 className="text-base font-semibold text-(--ink)">Evidence</h2>
      <Checks item={item} />
      <Passages item={item} />
      <WrittenTo item={item} />
    </section>
  );
}
