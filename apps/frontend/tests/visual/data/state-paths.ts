import { SEED as S } from "./seed-ids";

/** Pages photographed while their API calls hang, and again after they fail. */
export const STATE_PATHS: ReadonlySet<string> = new Set([
  "/sign-in", "/student", "/app", "/app/setup", "/app/to-do", "/app/experiment-plans", "/app/learners",
  "/app/lessons", "/app/home", "/app/settings/account", `/app/settings/workspaces/${S.workspace}`, "/app/syllabus",
  `/app/lessons/${S.lesson}`, `/app/lessons/${S.lesson}/chat`, `/app/lessons/${S.lessonWithChats}/chats/${S.chat}`,
  "/app/pack-reviews", "/research", "/research/investigations", "/research/experiments", "/research/experiments/new",
  "/research/plugins", "/research/rater/h1", "/admin", "/admin/users", "/admin/schools", "/admin/learners",
  "/admin/ops", "/learn", "/learn/exit-assessment",
]);
