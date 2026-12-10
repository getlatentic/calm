import type { Block } from "./steps";

import { contentIdOf, isCardView, type ViewLine } from "./viewMode";

/** The materials one turn saved, listed together as links to open them. */
export type LinkList = { id: string; kind: "links"; lines: ViewLine[] };

/** What the chat draws: a block, or a turn's list of links. */
export type ChatItem = Block | LinkList;

const linkOf = (block: Block, canOpenBeside: boolean): null | ViewLine =>
  block.kind === "line" && block.line.from === "view" && isCardView(block.line, canOpenBeside) ? block.line : null;

const isSavedNote = (block: Block): boolean =>
  block.kind === "line" && block.line.from === "note" && block.line.saved === true;

const isTeacher = (block: Block): boolean => block.kind === "line" && block.line.from === "teacher";

/**
 * The blocks with each turn's links to saved materials gathered into one list, placed where the
 * turn's first one came. The turn's "Saved" note goes, before or after the list, as the list says it.
 */
export function withLinkLists(blocks: readonly Block[], canOpenBeside: boolean): ChatItem[] {
  const items: ChatItem[] = [];
  let list: LinkList | null = null;
  let savedAt: null | number = null;
  const addLink = (link: ViewLine) => {
    if (list !== null) {
      list.lines.push(link);
      return;
    }
    if (savedAt !== null) {
      items.splice(savedAt, 1);
    }
    list = { kind: "links", id: link.id, lines: [link] };
    items.push(list);
  };
  const addBlock = (block: Block) => {
    if (isTeacher(block)) {
      list = null;
      savedAt = null;
    }
    if (!isSavedNote(block)) {
      items.push(block);
    } else if (list === null) {
      savedAt = items.length;
      items.push(block);
    }
  };
  blocks.forEach((block) => {
    const link = linkOf(block, canOpenBeside);
    if (link === null) {
      addBlock(block);
    } else {
      addLink(link);
    }
  });
  return items;
}

/** How the chat treats the content its agent saved. */
export type ContentLinks = {
  /** What a piece of content is called. */
  nameOf?: (contentId: string) => string | undefined;
  /** Opens content beside the chat; given, each turn's content is a list of links, not pages. */
  onOpen?: (contentId: string, version: null | number) => void;
  /** How much there is of a piece of content: `4 steps`, `12 slides`. */
  sizeOf?: (contentId: string) => null | string | undefined;
};

/** One link in a list: what it opens, what it is called, and how much there is of it. */
export type LinkRow = { contentId: string; detail: string; id: string; name: string; version: null | number };

const versionText = (version: null | number): string => (version === null ? "" : `version ${version}`);

/** The rows of a list, each named, with its size where known and its version otherwise. */
export function linkRows(list: LinkList, links: ContentLinks): LinkRow[] {
  return list.lines.map((line) => {
    const contentId = contentIdOf(line.input);
    return {
      id: line.id,
      contentId,
      version: line.version,
      name: links.nameOf?.(contentId) ?? "Material",
      detail: links.sizeOf?.(contentId) ?? versionText(line.version),
    };
  });
}
