import type { ReviewStatus } from "@/features/content/types";

import type { Attachment } from "../api/lessonChats";

/** A material of a lesson, as the chat offers it to be attached. */
export type Material = {
  /** The version learners see; none until one is approved. */
  approvedVersion: null | number;
  contentId: string;
  label: string;
  newestVersion: number;
  status: ReviewStatus;
  type: string;
};

/** A material attached to the message being written, at one version. */
export type Attached = { contentId: string; version: number };

const same = (a: Attached, b: Attached) => a.contentId === b.contentId && a.version === b.version;

/** The attachments with `item` added, or taken off when it is there: one version of a material. */
export function toggled(attached: readonly Attached[], item: Attached): Attached[] {
  return attached.some((a) => same(a, item))
    ? attached.filter((a) => !same(a, item))
    : [...attached.filter((a) => a.contentId !== item.contentId), item];
}

/**
 * What the next message attaches: what she picked, when she picked anything (an empty pick is
 * "nothing"); otherwise the material open beside the chat, at the version she is reading.
 */
export function effectiveAttached(picked: null | readonly Attached[], open: Attached | null): Attached[] {
  if (picked !== null) {
    return [...picked];
  }
  return open ? [open] : [];
}

export const isAttached = (attached: readonly Attached[], item: Attached): boolean =>
  attached.some((a) => same(a, item));

/** What goes to the server with a message. */
export const requestOf = (attached: readonly Attached[]): Attachment[] =>
  attached.map((a) => ({ content_id: a.contentId, version: a.version }));

/** The versions of a material worth attaching: the one learners see, and the newest. */
export function attachable(material: Material): { approved: boolean; version: number }[] {
  const { approvedVersion: approved, newestVersion: newest } = material;
  const versions = approved === null || approved === newest ? [newest] : [newest, approved];
  return versions.map((version) => ({ version, approved: version === approved }));
}

const named = (materials: readonly Material[], contentId: string): string =>
  materials.find((m) => m.contentId === contentId)?.label ?? "a material";

/** What the next message will change, in a line; none when nothing is attached. */
export function changingLine(attached: readonly Attached[], materials: readonly Material[]): null | string {
  if (attached.length === 0) {
    return null;
  }
  const parts = attached.map((a) => `${named(materials, a.contentId)} v${a.version}`);
  const last = parts.pop();
  if (last === undefined) {
    return null;
  }
  const earlier = parts.length > 0 ? `${parts.join(", ")} and ` : "";
  return `Changing ${earlier}${last}`;
}
