import type { Role } from "../helpers/roles";

import { SEED as S } from "./seed-ids";

export type Target = { button: RegExp | string } | { text: string };

/** One read-only action. A step never submits, saves, creates, deletes or approves. */
export type Step = { capture: string; fit?: boolean } | { click: Target } | { hover: Target } | { press: string };

export type Interaction = { name: string; path: string; role: Role; steps: readonly Step[] };

const accountMenu = (role: Role, path: string): Interaction => ({
  name: "account-menu",
  role,
  path,
  steps: [{ click: { button: /^Account menu/ } }, { capture: "open" }],
});

const sidebar = (role: Role, path: string): Interaction => ({
  name: "sidebar",
  role,
  path,
  steps: [
    { click: { button: /sidebar|navigation/i } },
    { capture: "toggled" },
    { click: { button: /sidebar|navigation/i } },
    { capture: "restored" },
  ],
});

const dialog = (name: string, role: Role, path: string, button: RegExp | string): Interaction => ({
  name,
  role,
  path,
  steps: [{ click: { button } }, { capture: "open" }, { press: "Escape" }],
});

const syllabusLesson = { text: "Whole Numbers - 2" };

/** Photographed at every viewport. */
export const INTERACTIONS: readonly Interaction[] = [
  accountMenu("researcher", "/research"),
  accountMenu("student", "/learn"),
  {
    name: "syllabus-open",
    role: "teacher",
    path: "/app/syllabus",
    steps: [{ click: syllabusLesson }, { capture: "lesson", fit: true }],
  },
  {
    name: "syllabus-hover",
    role: "teacher",
    path: "/app/syllabus",
    steps: [{ hover: syllabusLesson }, { capture: "lesson" }],
  },
  dialog("lesson-plan-more", "teacher", `/app/lesson-plan/${S.lessonPlan}`, "More"),
  dialog("class-actions", "teacher", "/app/learners", "More class actions"),
  dialog("attach-material", "teacher", `/app/lessons/${S.lessonWithChats}/chats/${S.chat}`, "Attach a material"),
  dialog("user-actions", "admin", "/admin/users", "Actions for Amaka Bello"),
];

/** Photographed on desktop only: these controls do not exist on a phone-width screen. */
export const DESKTOP_INTERACTIONS: readonly Interaction[] = [
  accountMenu("teacher", "/app/home"),
  accountMenu("admin", "/admin"),
  sidebar("teacher", "/app/home"),
];
