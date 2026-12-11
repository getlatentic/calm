import { isChatPath, isLessonChatsPath } from "@/features/agent-chat/lib/chatPaths";

/** Teacher pages built on `WorkspacePage`: they fill the frame and carry their own padding. */
const PAGES_WITH_PANEL = [
  // The class landing, a lesson's home, its class evidence and one learner's evidence, and where its plan is made;
  // the pages that import, write or reuse a plan or a note are forms, which the frame pads.
  /^\/app\/lessons(?:\/[^/]+(?:\/evidence(?:\/[^/]+)?|\/plan\/new)?)?$/,
  // An opened plan; "new" and "manual" are the generator and the manual entry.
  /^\/app\/lesson-plan\/(?!new$|manual)[^/]+$/,
  // A material, by its content id or its artefact id.
  /^\/app\/(?:content|pack-reviews)\/[^/]+$/,
  // The queue of personalised notes.
  /^\/app\/pack-reviews$/,
  // The class's learners, and one learner on any of their tabs; "new" is the form to add one.
  /^\/app\/learners(?:\/(?!new$)[^/]+(?:\/(?:overview|lessons|progress|details))?)?$/,
];

export const hasPanel = (pathname: string): boolean => PAGES_WITH_PANEL.some((page) => page.test(pathname));

/**
 * How the frame holds a page: beside the agent panel, filling it alone, or padded in a column;
 * "own-header" fills it and names itself, so the frame shows no bar above it.
 */
export type PageFrame = "full" | "own-header" | "padded" | "panel";

export function frameOf(pathname: string): PageFrame {
  if (isLessonChatsPath(pathname)) {
    return "own-header";
  }
  // A lesson's chat with the agent fills the frame with its own columns, and no agent panel.
  if (isChatPath(pathname)) {
    return "full";
  }
  return hasPanel(pathname) ? "panel" : "padded";
}
