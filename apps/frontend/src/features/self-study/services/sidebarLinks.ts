import { sessionPath } from "@/features/self-study/paths";

type SidebarLinkItem = { current: boolean; href: string; id: string; title: string };

export type SidebarLinks = { homeCurrent: boolean; sessions: SidebarLinkItem[] };

/** The sidebar's rows: "New topic" is current when no session is open, else the open session is. */
export function sidebarLinks(
  sessions: readonly { session_id: string; title: string }[],
  activeId: string | undefined,
): SidebarLinks {
  return {
    homeCurrent: !activeId,
    sessions: sessions.map((session) => ({
      id: session.session_id,
      href: sessionPath(session.session_id),
      title: session.title,
      current: session.session_id === activeId,
    })),
  };
}
