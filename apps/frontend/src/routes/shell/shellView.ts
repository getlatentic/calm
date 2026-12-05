import { isAdminPath } from "@/features/admin/adminPages";

/** The one frame the research shell draws around a page. */
export type ShellView =
  | { kind: "change-password" }
  | { kind: "immersive" }
  | { kind: "research" }
  | { kind: "teacher"; needsAClass: boolean };

export type ShellFacts = {
  actorLoading: boolean;
  isAdmin: boolean;
  passwordChangeRequired: boolean;
  pathname: string;
};

/** The H1/H2 rater packet is a full-screen tool with its own sidebar, drawer and height. */
const IMMERSIVE_PACKET = /^\/research\/rater\/(?:h1|h2)\/.+/;

const TEACHER_PATH = /^\/app(?:\/|$)/;

/**
 * Which frame, first match wins: the page to choose a new password; the rater packet, edge to edge;
 * the teacher's frame for a teacher page, or for an admin's tools (an admin teaches too, and while
 * the person loads an admin page draws that frame so it does not jump once they are known);
 * otherwise the research frame.
 */
export function chooseShell(facts: ShellFacts): ShellView {
  if (facts.passwordChangeRequired) {
    return { kind: "change-password" };
  }
  if (IMMERSIVE_PACKET.test(facts.pathname)) {
    return { kind: "immersive" };
  }
  const isTeacherPath = TEACHER_PATH.test(facts.pathname);
  const isAdminTool = (facts.actorLoading || facts.isAdmin) && isAdminPath(facts.pathname);
  if (isTeacherPath || isAdminTool) {
    return { kind: "teacher", needsAClass: isTeacherPath };
  }
  return { kind: "research" };
}
