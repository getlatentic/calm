import { ExplanationBlock } from "@calm/react";
import { useQuery } from "@tanstack/react-query";
import { useRef, useState } from "react";

import { getTextbookRecord } from "@/shared/api/textbookRecords";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { Collapsible, CollapsibleContent } from "@/shared/components/ui/collapsible";
import { groupReferencesByChapter } from "@/shared/utils/references";

import {
  ChapterList,
  ChapterToggle,
  RecordList,
  SourceBody,
  SourceError,
  SourceHeading,
  SourceItem,
  SourceText,
  SourceToggle,
} from "./SourceParts";
import { useMathTypeset } from "./useMathTypeset";

type SourceGroup = {
  hasRecords: boolean;
  label: string;
  records: { label: string; recordId: string }[];
};

/** The chapters of a lesson plan's references, each with its numbered source labels. */
function sourceGroups(references: string[]): SourceGroup[] {
  return groupReferencesByChapter(references).map((group) => ({
    label: group.label,
    hasRecords: group.records.length > 0,
    records: group.records.map((record, index) => ({ recordId: record.recordId, label: `Source ${index + 1}` })),
  }));
}

/** One source chunk row: click to fetch + reveal its textbook content inline. */
function SourceRecordRow({ recordId, label }: { label: string; recordId: string }) {
  const [open, setOpen] = useState(false);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const { data, isLoading, isError } = useQuery({
    queryKey: ["textbookRecord", recordId],
    queryFn: () => getTextbookRecord(recordId),
    enabled: open,
  });

  useMathTypeset(contentRef, data);

  const toggle = () => setOpen((value) => !value);
  const heading = data?.heading;
  const hasHeading = Boolean(heading);

  return (
    <SourceItem>
      <SourceToggle label={label} open={open} recordId={recordId} onToggle={toggle} />
      {open && (
        <SourceBody boxRef={contentRef}>
          {isLoading && <ContentSkeleton label="Loading source" />}
          {isError && <SourceError>Couldn&apos;t load this source.</SourceError>}
          {data && (
            <SourceText>
              {hasHeading && <SourceHeading>{heading}</SourceHeading>}
              {/* Textbook source is Markdown + LaTeX — render it, don't dump raw. */}
              <ExplanationBlock block={{ id: `${recordId}-source`, type: "explanation", content: data.content }} />
            </SourceText>
          )}
        </SourceBody>
      )}
    </SourceItem>
  );
}

/**
 * Renders a lesson plan's source references as one collapsible entry per chapter
 * (so the list no longer blows up), each expandable to its individual source chunks
 * — and each chunk is clickable to read the actual textbook content it was grounded on.
 */
export function SourceReferences({ references }: { references: string[] }) {
  const groups = sourceGroups(references);
  if (groups.length === 0) {
    return null;
  }

  return (
    <ChapterList>
      {groups.map((group) => (
        <Collapsible key={group.label}>
          <ChapterToggle count={group.records.length} label={group.label} />
          <CollapsibleContent>
            {group.hasRecords && (
              <RecordList>
                {group.records.map((record) => (
                  <SourceRecordRow key={record.recordId} label={record.label} recordId={record.recordId} />
                ))}
              </RecordList>
            )}
          </CollapsibleContent>
        </Collapsible>
      ))}
    </ChapterList>
  );
}
