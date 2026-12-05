import type { ReactNode } from "react";

import { MutedText } from "@/shared/components/ui/Text";

type Metadata = {
  grade?: string;
  subject?: string;
  subtopic?: string;
  term?: string;
  topic?: string;
  track?: string;
  week?: number;
};

const FACT_CLASS = "rounded-none bg-white border border-border px-3 py-1";

function Fact({ strong = false, children }: { children: ReactNode; strong?: boolean; }) {
  const className = strong ? `${FACT_CLASS} font-medium` : FACT_CLASS;
  return <span className={className}>{children}</span>;
}

function FactsBox({ children }: { children: ReactNode }) {
  return <div className="rounded-xl bg-muted border border-border p-4">{children}</div>;
}

function FactRow({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap gap-3 text-sm">{children}</div>;
}

function TopicLines({ children }: { children: ReactNode }) {
  return <div className="mt-3 space-y-0.5">{children}</div>;
}

/** The lesson's subject, grade, term and week, and its topic and subtopic. */
export function PlanFacts({ metadata }: { metadata: Metadata }) {
  const hasWeek = metadata.week != null;
  const hasTopicLines = [metadata.topic, metadata.subtopic].some(Boolean);
  return (
    <FactsBox>
      <FactRow>
        {metadata.subject && <Fact strong>{metadata.subject}</Fact>}
        {metadata.grade && <Fact>{metadata.grade}</Fact>}
        {metadata.term && <Fact>{metadata.term}</Fact>}
        {hasWeek && <Fact>Week {metadata.week}</Fact>}
      </FactRow>
      {hasTopicLines && (
        <TopicLines>
          {metadata.topic && (
            <p className="text-sm font-semibold text-foreground">{metadata.topic}</p>
          )}
          {metadata.subtopic && <MutedText>{metadata.subtopic}</MutedText>}
        </TopicLines>
      )}
    </FactsBox>
  );
}
