import { RevisionSummary } from "@calm/react";
import { type ReactElement, useState } from "react";

import { ContentAtVersion } from "@/features/content/components/ContentAtVersion";
import { McpAppView } from "@/features/mcp-app/McpAppView";
import { assertNever } from "@/shared/lib/assertNever";

import type { Block } from "./steps";
import type { Line, Transcript } from "./transcript";

import { bubbleParts } from "./bubbleParts";
import {
  AgentLine,
  AttachedChip,
  AttachedList,
  BubbleLine,
  BubbleText,
  LineList,
  MaterialCardButton,
  MaterialName,
  MaterialVersion,
  MinorAgentLine,
  NoteLine,
  OpenLabel,
  PartialLine,
  PointedQuote,
  QueuedMark,
  ScrollEnd,
  ShowButton,
  ViewBox,
  ViewFallback,
  ViewItem,
  ViewLabel,
} from "./ChatLines";
import { StepsCard } from "./StepsCard";
import { runningLine } from "./toolLine";
import { transcriptLayout } from "./transcriptLayout";
import { useScrollToEnd } from "./useScrollToEnd";
import { contentIdOf, viewMode } from "./viewMode";

function MaterialCard({ name, version, onOpen }: { name: string; onOpen: () => void; version: null | number }) {
  const hasVersion = version !== null;
  return (
    <MaterialCardButton onOpen={onOpen}>
      <MaterialName>{name}</MaterialName>
      {hasVersion && <MaterialVersion>version {version}</MaterialVersion>}
      <OpenLabel />
    </MaterialCardButton>
  );
}

/**
 * The content the agent saved, drawn by the server's own page inside the chat. Only the latest
 * is open; an earlier one is a button, so a long chat does not hold a frame for every turn.
 */
function View({
  line,
  open,
  name,
  onOpen,
}: {
  line: Extract<Line, { from: "view" }>;
  /** What the content is called, when the chat knows. */
  name?: string;
  /** Where the content opens, when the page shows it beside the chat: the chat then holds a card. */
  onOpen?: (contentId: string, version: null | number) => void;
  open: boolean;
}): ReactElement {
  const [shown, setShown] = useState(false);
  const mode = viewMode({ line, open, shown, name, canOpenBeside: onOpen !== undefined });
  switch (mode.kind) {
    case "card":
      return (
        <MaterialCard name={mode.name} version={mode.version} onOpen={() => onOpen?.(mode.contentId, mode.version)} />
      );
    case "collapsed":
      return <ShowButton onShow={() => setShown(true)}>{mode.label}</ShowButton>;
    case "content":
      return (
        <ViewItem>
          <ViewLabel>{mode.heading}</ViewLabel>
          <ViewBox padded>
            <ContentAtVersion contentId={mode.contentId} version={mode.version} />
          </ViewBox>
        </ViewItem>
      );
    case "picker":
      return (
        <ViewItem>
          <ViewLabel>{mode.heading}</ViewLabel>
          <ViewBox padded={false}>
            <McpAppView
              fallback={<ViewFallback>This content has no page to show.</ViewFallback>}
              input={line.input}
              revision={String(line.version)}
              tool={line.tool}
            />
          </ViewBox>
        </ViewItem>
      );
    default:
      return assertNever(mode);
  }
}

function Bubble({
  line,
  nameOf,
}: {
  line: Extract<Line, { from: "error" | "teacher" }>;
  nameOf?: (contentId: string) => string | undefined;
}) {
  const { chips, pointed } = bubbleParts(line, nameOf);
  return (
    <BubbleLine tone={line.from}>
      {chips && (
        <AttachedList>
          {chips.map((chip) => (
            <AttachedChip key={chip.key}>{chip.label}</AttachedChip>
          ))}
        </AttachedList>
      )}
      {pointed && <PointedQuote>{pointed}</PointedQuote>}
      <BubbleText>{line.text}</BubbleText>
    </BubbleLine>
  );
}

/** What a line needs to know about the chat around it: which view is the latest, what content is called, where it opens. */
type LineContext = {
  latestView: null | string;
  nameOf?: (contentId: string) => string | undefined;
  onOpen?: (contentId: string, version: null | number) => void;
};

function LatestAwareView({ line, context }: { context: LineContext; line: Extract<Line, { from: "view" }> }) {
  const { latestView, nameOf, onOpen } = context;
  const isLatest = line.id === latestView;
  const name = nameOf?.(contentIdOf(line.input));
  return <View line={line} name={name} open={isLatest} onOpen={onOpen} />;
}

function LineView({
  line,
  context,
}: {
  context: LineContext;
  line: Extract<Block, { kind: "line" }>["line"];
}): ReactElement {
  switch (line.from) {
    case "agent":
      return line.minor ? (
        <MinorAgentLine>
          <RevisionSummary blocks text={line.text} />
        </MinorAgentLine>
      ) : (
        <AgentLine>
          <RevisionSummary blocks text={line.text} />
        </AgentLine>
      );
    case "error":
    case "teacher":
      return <Bubble line={line} nameOf={context.nameOf} />;
    case "note":
      return <NoteLine>{line.text}</NoteLine>;
    case "view":
      return <LatestAwareView context={context} line={line} />;
    default:
      return assertNever(line);
  }
}

const blockKey = (block: Block): string => (block.kind === "steps" ? block.id : block.line.id);

function BlockView({
  block,
  isActive,
  workingOn,
  context,
}: {
  block: Block;
  context: LineContext;
  isActive: boolean;
  workingOn: Transcript["workingOn"];
}) {
  switch (block.kind) {
    case "line":
      return <LineView context={context} line={block.line} />;
    case "steps":
      return <StepsCard active={isActive} steps={block.steps} workingOn={workingOn} />;
    default:
      return assertNever(block);
  }
}

/** A chat drawn from its events: messages, the agent's text as it is written, tools, and views. */
export function ChatTranscript({
  transcript,
  queued,
  nameOf,
  onOpen,
}: {
  /** What a piece of content is called, for a chat about several. */
  nameOf?: (contentId: string) => string | undefined;
  /** Opens content beside the chat; given, each piece of content is a card, not a page. */
  onOpen?: (contentId: string, version: null | number) => void;
  queued: readonly string[];
  transcript: Transcript;
}) {
  const { blocks, latestView, lastCard, inSteps } = transcriptLayout(transcript);
  const { partial, workingOn } = transcript;
  const end = useScrollToEnd(transcript.lines.length, partial?.text.length ?? 0, queued.length);
  const isActiveCard = (index: number) => transcript.working && index === lastCard;
  const showWorkingNote = transcript.working && !partial && !inSteps;
  const context = { latestView, nameOf, onOpen };
  const workingNote = workingOn ? `${runningLine(workingOn)}…` : "The agent is working…";

  return (
    <LineList>
      {blocks.map((block, index) => (
        <BlockView
          key={blockKey(block)}
          block={block}
          context={context}
          isActive={isActiveCard(index)}
          workingOn={workingOn}
        />
      ))}
      {queued.map((text, index) => (
        <BubbleLine key={`q${index}`} queued tone="teacher">
          <BubbleText>{text}</BubbleText>
          <QueuedMark />
        </BubbleLine>
      ))}
      {partial && <PartialLine>{partial.text}</PartialLine>}
      {showWorkingNote && <NoteLine>{workingNote}</NoteLine>}
      <ScrollEnd endRef={end} />
    </LineList>
  );
}
