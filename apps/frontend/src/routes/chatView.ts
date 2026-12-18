import type { ShellSession } from "@/features/teaching-workspace/components/TeacherShell";

import { assertNever } from "@/shared/lib/assertNever";

/** What /app/chat shows: a wait, a visitor's Home while their class is made, the class's Home, or a signed-in member's Home. */
export type ChatView = { kind: "class-home" } | { kind: "guest" } | { kind: "loading" } | { kind: "member" };

/**
 * A visitor gets the guest Home, and the class's Home in its place once their class opens on this
 * page; someone already signed in when they arrived gets their own Home in the workspace's frame.
 */
export function chatView(session: ShellSession, openedHere: boolean): ChatView {
  switch (session) {
    case "loading":
      return { kind: "loading" };
    case "signed-in":
      return { kind: openedHere ? "class-home" : "member" };
    case "signed-out":
      return { kind: "guest" };
    default:
      return assertNever(session);
  }
}

/**
 * How the teacher's frame draws its sidebar: still filling in while the visitor's class is made,
 * so the frame is the one their class's Home opens in.
 */
export function frameSession(view: ChatView): ShellSession {
  switch (view.kind) {
    case "class-home":
      return "signed-in";
    case "guest":
    case "loading":
    case "member":
      return "loading";
    default:
      return assertNever(view);
  }
}
