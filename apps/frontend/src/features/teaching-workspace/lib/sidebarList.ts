/** What the class sidebar lists under the pages: the teacher's recent chats, or a week's lessons. */
export type SidebarList = "chats" | "lessons";

export const SIDEBAR_LISTS: readonly { label: string; value: SidebarList }[] = [
  { label: "Chats", value: "chats" },
  { label: "Lessons", value: "lessons" },
];

const KEY = "calm.sidebar.list";

export const isSidebarList = (value: unknown): value is SidebarList => value === "chats" || value === "lessons";

/** The listing last chosen in this browser; chats until one is. */
export function readSidebarList(): SidebarList {
  try {
    const kept = window.localStorage.getItem(KEY);
    return isSidebarList(kept) ? kept : "chats";
  } catch {
    return "chats";
  }
}

export function keepSidebarList(list: SidebarList): void {
  try {
    window.localStorage.setItem(KEY, list);
  } catch {
    // A browser that will not keep it starts on chats next time.
  }
}
