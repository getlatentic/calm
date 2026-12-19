import { type OnContentLink, RevisionSummary } from "@calm/react";
import { type ReactElement, useState } from "react";

import { ContentAtVersion } from "@/features/content/components/ContentAtVersion";
import { McpAppView } from "@/features/mcp-app/McpAppView";
import { assertNever } from "@/shared/lib/assertNever";

import type { Block } from "./steps";
import type { Line, Transcript } from "./transcript";
import type { ViewLine } from "./viewMode";

import { bubbleParts } from "./bubbleParts";
import {
  AgentLine,
  AttachedChip,
  AttachedList,
  BubbleLine,
  BubbleText,
  LineList,
  LinkButton,
  LinkListBox,
  MinorAgentLine,
  NoteLine,
  PartialLine,
  PointedQuote,
  QueuedMark,
  ScrollEnd,
  ShowButton,
  StatusLine,
  ViewBox,
  ViewFallback,
  ViewItem,
  ViewLabel,
} from "./ChatLines";
import { type ChatItem, type ContentLinks, type LinkList, linkRows } from "./linkLists";
import { minorSummary } from "./minorSummary";
import { StepsCard } from "./StepsCard";
import { runningLine } from "./toolLine";
import { transcriptLayout } from "./transcriptLayout";
import { useContentLinks } from "./useContentLinks";
import { useScrollToEnd } from "./useScrollToEnd";
import { useSettledText } from "./useSettledText";
import { contentIdOf, viewMode } from "./viewMode";

function ContentPage({ heading, contentId, version }: { contentId: string; heading: string; version: null | number }) {
  return (
    <ViewItem>
      <ViewLabel>{heading}</ViewLabel>
      <ViewBox padded>
        <ContentAtVersion contentId={contentId} version={version} />
      </ViewBox>
    </ViewItem>
  );
}

/** A page the server draws in the chat, such as the version picker. */
function ServerPage({ heading, line }: { heading: string; line: Extract<Line, { from: "view" }> }) {
  return (
    <ViewItem>
      <ViewLabel>{heading}</ViewLabel>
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
}

/**
 * The content the agent saved, drawn by the server's own page inside the chat. Only the latest
 * is open; an earlier one is a button, so a long chat does not hold a frame for every turn.
 */
function View({ line, open, name }: { line: ViewLine; name?: string; open: boolean }): ReactElement {
  const [shown, setShown] = useState(false);
  const mode = viewMode({ line, open, shown, name });
  switch (mode.kind) {
    case "collapsed":
      return <ShowButton onShow={() => setShown(true)}>{mode.label}</ShowButton>;
    case "content":
      return <ContentPage contentId={mode.contentId} heading={mode.heading} version={mode.version} />;
    case "picker":
      return <ServerPage heading={mode.heading} line={line} />;
    default:
      return assertNever(mode);
  }
}

/** A turn's materials as links that open each beside the chat. */
function LinksView({ list, links }: { links: ContentLinks; list: LinkList }) {
  return (
    <LinkListBox>
      {linkRows(list, links).map((row) => (
        <LinkButton
          key={row.id}
          detail={row.detail}
          name={row.name}
          onOpen={() => links.onOpen?.(row.contentId, row.version)}
        />
      ))}
    </LinkListBox>
  );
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

/** What a line needs to know about the chat around it: which view is the latest, and how content is treated. */
type LineContext = ContentLinks & { latestView: null | string; onContentLink: OnContentLink };

function LatestAwareView({ line, context }: { context: LineContext; line: ViewLine }) {
  const { latestView, nameOf } = context;
  const isLatest = line.id === latestView;
  const name = nameOf?.(contentIdOf(line.input));
  return <View line={line} name={name} open={isLatest} />;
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
        <MinorAgentLine summary={minorSummary(line.text)}>
          <RevisionSummary blocks className="[&_p+p]:mt-2" text={line.text} onContentLink={context.onContentLink} />
        </MinorAgentLine>
      ) : (
        <AgentLine>
          <RevisionSummary blocks text={line.text} onContentLink={context.onContentLink} />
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

/** The agent is at work with no text yet, and the steps card is not already saying so. */
const showsWorkingNote = (transcript: Transcript, activity: Activity, inSteps: boolean): boolean =>
  transcript.working && !transcript.partial && (activity === "status" || !inSteps);

/** A status stays up long enough to read, and a new one must last a moment before it shows. */
const STATUS_TIMING = { holdMs: 1500, settleMs: 1200 };

/** The notes under the chat: what the agent is doing while it works, and a file that failed to download. */
function ClosingNotes({
  showWorking,
  workingOn,
  downloadFailed,
}: {
  downloadFailed: boolean;
  showWorking: boolean;
  workingOn: Transcript["workingOn"];
}) {
  const workingNote = useSettledText(
    workingOn ? runningLine(workingOn.tool, workingOn.unit) : "Thinking",
    STATUS_TIMING,
    showWorking,
  );
  return (
    <>
      {showWorking && <StatusLine>{workingNote}</StatusLine>}
      {downloadFailed && <NoteLine>The file could not be prepared. Try again.</NoteLine>}
    </>
  );
}

const itemKey = (item: ChatItem): string => (item.kind === "line" ? item.line.id : item.id);

/** Where the agent's work stands for one block: whether it is the one being worked on, and how work shows. */
type BlockWork = { activity: Activity; isActive: boolean; workingOn: Transcript["workingOn"] };

function ItemView({ item, context, work }: { context: LineContext; item: ChatItem; work: BlockWork }) {
  switch (item.kind) {
    case "line":
      return <LineView context={context} line={item.line} />;
    case "links":
      return <LinksView links={context} list={item} />;
    case "steps":
      return work.activity === "steps" ? (
        <StepsCard active={work.isActive} steps={item.steps} workingOn={work.workingOn} />
      ) : null;
    default:
      return assertNever(item);
  }
}

/**
 * How the agent's work shows: each step it took, or one line saying what it is doing now, for a
 * chat whose page beside it already shows the work as it goes.
 */
type Activity = "status" | "steps";

/** A chat drawn from its events: messages, the agent's text as it is written, tools, and views. */
export function ChatTranscript({
  transcript,
  queued,
  content,
  activity = "steps",
}: {
  activity?: Activity;
  /** How the chat treats the content it saved, for a chat about several pieces of it. */
  content?: ContentLinks;
  queued: readonly string[];
  transcript: Transcript;
}) {
  const { items, latestView, lastCard, inSteps } = transcriptLayout(transcript, content);
  const { partial, workingOn } = transcript;
  const end = useScrollToEnd(transcript.lines.length, partial?.text.length ?? 0, queued.length);
  const isActiveCard = (index: number) => transcript.working && index === lastCard;
  const links = useContentLinks(content?.onOpen);
  const context = { latestView, onContentLink: links.follow, ...content };

  return (
    <LineList>
      {items.map((item, index) => (
        <ItemView
          key={itemKey(item)}
          context={context}
          item={item}
          work={{ activity, isActive: isActiveCard(index), workingOn }}
        />
      ))}
      {queued.map((text, index) => (
        <BubbleLine key={`q${index}`} queued tone="teacher">
          <BubbleText>{text}</BubbleText>
          <QueuedMark />
        </BubbleLine>
      ))}
      {partial && <PartialLine>{partial.text}</PartialLine>}
      <ClosingNotes
        downloadFailed={links.downloadFailed}
        showWorking={showsWorkingNote(transcript, activity, inSteps)}
        workingOn={workingOn}
      />
      <ScrollEnd endRef={end} />
    </LineList>
  );
}
