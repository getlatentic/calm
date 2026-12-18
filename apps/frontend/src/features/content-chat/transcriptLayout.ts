import type { Line, Transcript } from "./transcript";

import { type ChatItem, type ContentLinks, withLinkLists } from "./linkLists";
import { blocksOf } from "./steps";

/** The teacher wrote after the card, so the agent has not begun its work on it. */
function lastTeacherAfter(items: readonly ChatItem[], index: number): boolean {
  return items.slice(index + 1).some((item) => item.kind === "line" && item.line.from === "teacher");
}

type AgentItem = { kind: "line"; line: Extract<Line, { from: "agent" }> };

const isMinor = (item: ChatItem): item is AgentItem =>
  item.kind === "line" && item.line.from === "agent" && item.line.minor === true;

/** The agent's muted lines said one after another become one, a paragraph each, so they share one bar. */
export function joinMinorLines(items: readonly ChatItem[]): ChatItem[] {
  return items.reduce<ChatItem[]>((joined, item) => {
    const previous = joined.at(-1);
    if (isMinor(item) && previous !== undefined && isMinor(previous)) {
      const text = `${previous.line.text}\n\n${item.line.text}`;
      return [...joined.slice(0, -1), { ...previous, line: { ...previous.line, text } }];
    }
    return [...joined, item];
  }, []);
}

/**
 * What a transcript draws: its items, which view is the latest, and whether the agent's work is on
 * the last steps card. Where the page opens content beside the chat, each turn's content is a list of links.
 */
export function transcriptLayout(transcript: Transcript, content: ContentLinks | undefined) {
  const latestView = [...transcript.lines].reverse().find((line) => line.from === "view")?.id ?? null;
  const items = joinMinorLines(withLinkLists(blocksOf(transcript.lines), content?.onOpen !== undefined));
  const lastCard = items.findLastIndex((item) => item.kind === "steps");
  const inSteps = transcript.working && lastCard >= 0 && !lastTeacherAfter(items, lastCard);
  return { items, latestView, lastCard, inSteps };
}
