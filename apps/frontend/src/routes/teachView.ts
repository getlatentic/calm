import type { ShellSession } from "@/features/teaching-workspace/components/TeacherShell";

import { assertNever } from "@/shared/lib/assertNever";

/** What /teach shows: a wait, the visitor's Home while their class is made, the class's Home, or a way out. */
export type TeachView = { kind: "class-home" } | { kind: "guest" } | { kind: "leave" } | { kind: "loading" };

/**
 * A visitor gets the guest Home, and the class's Home in its place once their class opens on this
 * page; someone already signed in when they arrived goes to their own Home.
 */
export function teachView(session: ShellSession, openedHere: boolean): TeachView {
  switch (session) {
    case "loading":
      return { kind: "loading" };
    case "signed-in":
      return { kind: openedHere ? "class-home" : "leave" };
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
export function frameSession(view: TeachView): ShellSession {
  switch (view.kind) {
    case "class-home":
      return "signed-in";
    case "guest":
    case "leave":
    case "loading":
      return "loading";
    default:
      return assertNever(view);
  }
}
