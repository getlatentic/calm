import { useEffect, useRef, useState } from "react";

import { ContentAtVersion } from "@/features/content/components/ContentAtVersion";
import { McpAppView } from "@/features/mcp-app/McpAppView";
import { RevisionSummary } from "@calm/react";
import { Button } from "@/shared/components/ui/button";

import { StepsCard } from "./StepsCard";
import { blocksOf, type Block } from "./steps";
import { runningLine } from "./toolLine";
import type { Line, Transcript } from "./transcript";

/** The tool whose page lets the teacher pick the version to change. */
const CHOOSE_VERSION = "choose_version";

/** One shape for everything the chat draws as an object: the teacher's words, a card, a failure. */
const BUBBLE: Record<"teacher" | "error", string> = {
  teacher: "ml-auto max-w-[85%] rounded-2xl bg-accent text-foreground",
  error: "rounded-2xl bg-destructive/10 text-destructive",
};
const whole = (value: unknown): number | null =>
  typeof value === "number" && Number.isInteger(value) && value >= 1 ? value : null;
const CARD = "rounded-xl border border-border bg-card";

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
  open: boolean;
  /** What the content is called, when the chat knows. */
  name?: string;
  /** Where the content opens, when the page shows it beside the chat: the chat then holds a card. */
  onOpen?: (contentId: string, version: number | null) => void;
}) {
  const [shown, setShown] = useState(false);
  const choosing = line.tool === CHOOSE_VERSION;
  const contentId = String(line.input.content_id ?? "");
  if (onOpen && !choosing && contentId) {
    return (
      <li>
        <Button
          variant="ghost"
          onClick={() => onOpen(contentId, line.version)}
          data-testid="open-material"
          className={`h-auto w-full justify-start gap-3 px-3 py-2.5 text-left text-sm font-normal ${CARD}`}
        >
          <span className="font-medium text-foreground">{name ?? "Material"}</span>
          {line.version !== null ? (
            <span className="text-xs text-muted-foreground">version {line.version}</span>
          ) : null}
          <span className="ml-auto text-xs font-medium text-primary">Open</span>
        </Button>
      </li>
    );
  }
  if (!open && !shown) {
    return (
      <li>
        <Button size="xs" variant="ghost" className="text-muted-foreground" onClick={() => setShown(true)}>
          {choosing ? "Show the versions" : name ? `Show ${name}` : "Show the content"}
        </Button>
      </li>
    );
  }
  return (
    <li data-chat-view>
      <p className="mb-1 text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
        {choosing ? "Choose a version" : name ? `${name} now` : "The content now"}
        {!choosing && line.version !== null ? ` · version ${line.version}` : ""}
      </p>
      <div className={`overflow-hidden ${CARD} ${choosing ? "" : "p-3"}`}>
        {choosing ? (
          <McpAppView
            tool={line.tool}
            input={line.input}
            revision={String(line.version)}
            fallback={
              <p className="p-3 text-xs text-muted-foreground">
                This content has no page to show.
              </p>
            }
          />
        ) : (
          <ContentAtVersion contentId={contentId} version={whole(line.input.version)} />
        )}
      </div>
    </li>
  );
}

function LineView({
  line,
  latestView,
  nameOf,
  onOpen,
}: {
  line: Extract<Block, { kind: "line" }>["line"];
  latestView: string | null;
  nameOf?: (contentId: string) => string | undefined;
  onOpen?: (contentId: string, version: number | null) => void;
}) {
  switch (line.from) {
    case "note":
      return (
        <li className="text-center text-xs text-muted-foreground">{line.text}</li>
      );
    case "view":
      return (
        <View
          line={line}
          open={line.id === latestView}
          name={nameOf?.(String(line.input.content_id ?? ""))}
          onOpen={onOpen}
        />
      );
    case "agent":
      return line.minor ? (
        <li className="mr-8 border-l-2 border-border pl-3 text-xs text-muted-foreground">
          <RevisionSummary text={line.text} blocks />
        </li>
      ) : (
        <li className="px-1 py-1 text-sm text-foreground">
          <RevisionSummary text={line.text} blocks />
        </li>
      );
    default:
      return (
        <li className={`px-3.5 py-2 text-sm ${BUBBLE[line.from]}`}>
          {line.from === "teacher" && line.attached ? (
            <p className="mb-1 flex flex-wrap gap-1.5 text-xs text-muted-foreground">
              {line.attached.map((item) => (
                <span key={`${item.contentId}-${item.version}`} className="rounded-full bg-background px-2 py-0.5">
                  {nameOf?.(item.contentId) ? `${nameOf(item.contentId)} ` : ""}v{item.version}
                </span>
              ))}
            </p>
          ) : null}
          {line.from === "teacher" && line.pointed ? (
            <p className="mb-1 border-l-2 border-primary pl-2 text-xs text-muted-foreground">
              {line.pointed}
            </p>
          ) : null}
          <span className="whitespace-pre-wrap">{line.text}</span>
        </li>
      );
  }
}

/** The teacher wrote after the card, so the agent has not begun its work on it. */
function lastTeacherAfter(blocks: readonly Block[], index: number): boolean {
  return blocks
    .slice(index + 1)
    .some((block) => block.kind === "line" && block.line.from === "teacher");
}

/** A chat drawn from its events: messages, the agent's text as it is written, tools, and views. */
export function ChatTranscript({
  transcript,
  queued,
  nameOf,
  onOpen,
}: {
  transcript: Transcript;
  queued: readonly string[];
  /** What a piece of content is called, for a chat about several. */
  nameOf?: (contentId: string) => string | undefined;
  /** Opens content beside the chat; given, each piece of content is a card, not a page. */
  onOpen?: (contentId: string, version: number | null) => void;
}) {
  const end = useRef<HTMLDivElement>(null);
  const latestView =
    [...transcript.lines].reverse().find((line) => line.from === "view")?.id ??
    null;
  const blocks = blocksOf(transcript.lines);
  const lastCard = blocks.findLastIndex((block) => block.kind === "steps");
  const inSteps =
    transcript.working && lastCard >= 0 && !lastTeacherAfter(blocks, lastCard);
  const growing = transcript.partial?.text.length ?? 0;

  useEffect(() => {
    end.current?.scrollIntoView?.({ block: "end" });
  }, [transcript.lines.length, growing, queued.length]);

  return (
    <ul className="flex-1 space-y-2 overflow-y-auto" aria-live="polite">
      {blocks.map((block, index) =>
        block.kind === "steps" ? (
          <StepsCard
            key={block.id}
            steps={block.steps}
            active={transcript.working && index === lastCard}
            workingOn={transcript.workingOn}
          />
        ) : (
          <LineView
            key={block.line.id}
            line={block.line}
            latestView={latestView}
            nameOf={nameOf}
            onOpen={onOpen}
          />
        ),
      )}
      {queued.map((text, index) => (
        <li
          key={`q${index}`}
          className={`px-3.5 py-2 text-sm opacity-70 ${BUBBLE.teacher}`}
        >
          <span className="whitespace-pre-wrap">{text}</span>
          <span className="ml-2 text-xs text-muted-foreground">queued</span>
        </li>
      ))}
      {transcript.partial ? (
        <li className="px-1 py-1 text-sm text-foreground" data-partial>
          <span className="whitespace-pre-wrap">{transcript.partial.text}</span>
          <span className="animate-pulse text-muted-foreground"> ▍</span>
        </li>
      ) : null}
      {transcript.working && !transcript.partial && !inSteps ? (
        <li className="text-center text-xs text-muted-foreground">
          {transcript.workingOn
            ? `${runningLine(transcript.workingOn)}…`
            : "The agent is working…"}
        </li>
      ) : null}
      <div ref={end} />
    </ul>
  );
}
