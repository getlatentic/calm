import type { Role } from "../helpers/roles";

import { SEED as S } from "./seed-ids";

const experiment = `/research/experiments/${S.experiment}`;
const investigation = `/research/investigations/${S.investigation}`;
const lesson = `/app/lessons/${S.lesson}`;
const school = `/admin/schools/${S.school}`;
const workspace = `/app/settings/workspaces/${S.workspace}`;

const anon = [
  "/",
  "/home",
  "/sign-in",
  "/sign-in/done",
  "/student",
  "/invites/not-a-real-token",
  "/study",
  `/study/stories/${S.experiment}`,
  "/app",
  "/research",
  "/learn",
  "/admin",
  "/nope-404",
];

const teacher = [
  "/app",
  "/app/setup",
  "/app/to-do",
  "/app/experiment-plans",
  "/app/experiment-plans/all",
  `/app/experiment-plans/${S.experiment}`,
  `/app/experiment-plans/${S.experiment}/plan`,
  `/app/experiment-plans/${S.experiment}/manual`,
  `/app/experiment-plans/${S.experiment}/reuse`,
  `/app/experiment-plans/${S.experiment}/classwork`,
  `/app/experiment-plans/${S.experiment}/responses`,
  "/app/settings/account",
  "/app/settings/preferences",
  workspace,
  `${workspace}/classes`,
  `${workspace}/plugins`,
  "/app/learners",
  "/app/learners/sign-in-cards",
  `/app/learners/${S.learner}`,
  `/app/learners/${S.learner}/lessons`,
  `/app/learners/${S.learner}/details`,
  "/app/home",
  "/app/lessons",
  lesson,
  `${lesson}/evidence`,
  `${lesson}/evidence/${S.learner}`,
  `${lesson}/reuse-plan`,
  `${lesson}/reuse-note`,
  `${lesson}/chat`,
  `${lesson}/chat/lesson-note`,
  `/app/lessons/${S.lessonWithChats}/chats`,
  `/app/lessons/${S.lessonWithChats}/chats/${S.chat}`,
  `${lesson}/plan/new`,
  `${lesson}/plan/import`,
  `${lesson}/plan/write`,
  "/app/lesson-plan",
  "/app/lesson-plan/manual",
  `/app/lesson-plan/${S.lessonPlan}`,
  "/app/lesson-preview",
  `/app/lesson-preview/${S.material}`,
  "/app/pack-reviews",
  `/app/pack-reviews/${S.material}`,
  `/app/content/${S.content}`,
  `/app/content/${S.note}`,
  "/app/syllabus",
  "/learn",
];

const researcher = [
  "/research",
  "/research/investigations",
  "/research/investigations/new",
  investigation,
  `${investigation}/results`,
  `${investigation}/walkthrough`,
  `/research/investigations/${S.investigationOther}`,
  "/research/experiments",
  "/research/experiments/new",
  experiment,
  `${experiment}/h1`,
  `/research/experiments/${S.experimentH2}/h2`,
  `/research/experiments/${S.experimentH2}/h2/learners/${S.learner}`,
  `${experiment}/lesson-plan`,
  `${experiment}/assessment`,
  `${experiment}/run`,
  `${experiment}/live`,
  `${experiment}/raters`,
  `${experiment}/results`,
  `${experiment}/story`,
  `${experiment}/compare`,
  `${experiment}/C0`,
  "/research/h1",
  "/research/h2",
  "/research/story",
  "/research/plugins",
  "/research/plugins/generators",
  "/app",
  "/app/lessons",
  "/admin",
];

const admin = [
  "/admin",
  "/admin/users",
  "/admin/schools",
  "/admin/schools/new",
  school,
  `${school}/details`,
  `${school}/classes`,
  `/admin/schools/${S.schoolOther}/learners`,
  "/admin/learners",
  "/admin/ops",
  "/admin/ops/jobs",
  "/admin/ops/runs",
  "/app",
];

const student = [
  "/learn",
  "/learn/exit-assessment",
  `/learn/lesson/${S.lessonPlanVersion}`,
  "/learn/pack-runner",
  "/student",
];

const rater = [
  "/research/rater",
  "/research/rater/h1",
  "/research/rater/h2",
  `/research/rater/h1/${S.packH1}`,
  `/research/rater/h2/${S.packH2}`,
  "/research/rater/audit",
];

/**
 * Every page the suite photographs, by the role that opens it.
 * Left out because opening them writes: `/try` and `/try/:session` create a guest, and
 * `/app/diagnostics/:version` opens a revision thread.
 */
export const ROUTES: Record<Role, readonly string[]> = { anon, teacher, researcher, admin, student, rater };
