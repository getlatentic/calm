import { RichText } from "@calm/react";

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/shared/components/ui/collapsible";

import { useSpec } from "../hooks/useContent";
import {
  checkLabel,
  passageFor,
  sectionCitations,
  specRevisionOf,
} from "../evidence";
import { ContentItem } from "@/features/content/types";

function Checks({ item }: { item: ContentItem }) {
  const record = item.review;
  if (!record || record.checks.length === 0) return null;
  const passed = record.checks.filter((check) => check.passed).length;
  return (
    <Collapsible
      defaultOpen={passed < record.checks.length}
      className="text-xs"
    >
      <CollapsibleTrigger className="cursor-pointer text-left text-sm font-semibold text-foreground">
        Checks{" "}
        <span className="font-normal text-muted-foreground">
          · {passed} of {record.checks.length} passed
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ul className="mt-1.5 space-y-1">
          {record.checks.map((check) => (
            <li key={check.check} className="flex items-start gap-2">
              <span
                aria-hidden
                className={
                  check.passed ? "text-primary" : "text-destructive"
                }
              >
                {check.passed ? "✓" : "✕"}
              </span>
              <span className="sr-only">
                {check.passed ? "Passed" : "Not met"}
              </span>
              <span className="text-muted-foreground">
                {checkLabel(check.check)}
                {!check.passed && check.message ? (
                  <span className="block text-muted-foreground">{check.message}</span>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
        {record.version !== item.version ? (
          <p className="mt-1.5 text-muted-foreground">
            These ran on version {record.version}; it has changed since.
          </p>
        ) : null}
      </CollapsibleContent>
    </Collapsible>
  );
}

function Passages({ item, section }: { item: ContentItem; section: number }) {
  const record = item.review;
  const cited = sectionCitations(item)[section];
  if (!record || !cited) return null;
  return (
    <Collapsible className="text-xs">
      <CollapsibleTrigger className="cursor-pointer text-left text-sm font-semibold text-foreground">
        Cited in this section{" "}
        <span className="font-normal text-muted-foreground">
          · {cited.refs.length === 0 ? "none" : cited.refs.length}
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <p className="mt-1.5 text-muted-foreground">{cited.title}</p>
        {cited.refs.length === 0 ? (
          <p className="mt-1 text-muted-foreground">This section cites no passage.</p>
        ) : null}
        <div className="mt-1.5 space-y-1.5">
          {cited.refs.map((ref) => {
            const passage = passageFor(record, ref);
            return (
              <Collapsible
                key={ref}
                className="border-l-2 border-border pl-2"
              >
                <CollapsibleTrigger className="cursor-pointer text-left text-muted-foreground">
                  {ref}
                  {passage?.title ? ` · ${passage.title}` : ""}
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <div className="prose prose-sm relative mt-1 max-h-56 max-w-none overflow-y-auto overscroll-contain text-xs text-muted-foreground">
                    {passage ? (
                      <RichText text={passage.excerpt} tables />
                    ) : (
                      <p>The passage was not recorded.</p>
                    )}
                  </div>
                </CollapsibleContent>
              </Collapsible>
            );
          })}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

function WrittenTo({ item }: { item: ContentItem }) {
  const spec = useSpec(item.type, specRevisionOf(item));
  const requirements = spec.data?.requirements ?? [];
  if (requirements.length === 0) return null;
  return (
    <Collapsible className="text-xs">
      <CollapsibleTrigger className="cursor-pointer text-left text-sm font-semibold text-foreground">
        What it was written to ({requirements.length})
      </CollapsibleTrigger>
      <CollapsibleContent>
        <p className="mt-1.5 text-muted-foreground">
          The requirements the writer was given. The app checks some of them,
          above; read the note against the rest.
        </p>
        <ul className="mt-1.5 list-disc space-y-1 pl-4 text-muted-foreground">
          {requirements.map((requirement) => (
            <li key={requirement}>{requirement}</li>
          ))}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  );
}

/** The evidence beside content: the checks, for a note what the section being read cites, and what it was written to. */
export function ReviewEvidence({
  item,
  section = 0,
}: {
  item: ContentItem;
  section?: number;
}) {
  if (!item.review) return null;
  return (
    <section className="space-y-3">
      <h2 className="text-base font-semibold text-foreground">Evidence</h2>
      <Checks item={item} />
      {item.type === "revision-note" ? (
        <Passages item={item} section={section} />
      ) : null}
      <WrittenTo item={item} />
    </section>
  );
}
