/** The two worlds of Plan-to-Tutor: the classroom application vs the research study. */
export type RoleWorld = "application" | "research";

/** A selectable role on the landing page. */
export type RoleTileConfig = {
  role: string;
  world: RoleWorld;
  title: string;
  description: string;
  href: string;
  /** Heroicon-style path key rendered by RoleIcon. */
  icon: "student" | "teacher" | "researcher" | "rater";
};

/** Application-side roles (the live classroom product). */
export const APPLICATION_ROLES: RoleTileConfig[] = [
  {
    role: "student",
    world: "application",
    title: "Student",
    description: "Do your check-in, then take the personalised review pack assigned to you.",
    href: "/student",
    icon: "student",
  },
  {
    role: "teacher",
    world: "application",
    title: "Teacher",
    description: "Author lesson plans, generate study packs, and manage your class roster.",
    href: "/teacher",
    icon: "teacher",
  },
];

/** Research-side roles (running and evaluating the experiment). */
export const RESEARCH_ROLES: RoleTileConfig[] = [
  {
    role: "researcher",
    world: "research",
    title: "Researcher",
    description: "Configure experiments, run H1/H2 conditions, and replay results with graphs.",
    href: "/research",
    icon: "researcher",
  },
  {
    role: "rater",
    world: "research",
    title: "Rater",
    description: "Review blinded H1 and H2 packets with the rubric for each study lane.",
    href: "/rater",
    icon: "rater",
  },
];
