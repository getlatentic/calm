"use client";

import Link from "next/link";

type Action = {
  href: string;
  eyebrow: string;
  title: string;
  body: string;
  primary?: boolean;
};

const ACTIONS: Action[] = [
  {
    href: "/teacher/lesson-plan",
    eyebrow: "Start here",
    title: "Open Lesson Plan",
    body: "Pick a unit from the syllabus map, then generate and approve its plan.",
    primary: true,
  },
  {
    href: "/teacher/lesson-preview",
    eyebrow: "Preview",
    title: "Open Lesson Preview",
    body: "See exactly what students will get before sharing packs.",
  },
  {
    href: "/teacher/learners",
    eyebrow: "Roster",
    title: "Manage Learners",
    body: "Tracks, fields and focal selections for your class.",
  },
  {
    href: "/teacher/pack-reviews",
    eyebrow: "Review",
    title: "Review Student Packs",
    body: "Approve or send back the personalised packs per band.",
  },
  {
    href: "/teacher/to-do",
    eyebrow: "Queue",
    title: "Lessons To Create",
    body: "Upcoming syllabus units still waiting on a plan.",
  },
  {
    href: "/teacher/experiment-plans",
    eyebrow: "Research",
    title: "Experiment Plans",
    body: "Author + freeze plans for experiments set up on your lessons.",
  },
];

/** One action tile in the teacher hub bento grid. */
function ActionCard({ action }: { action: Action }) {
  return (
    <Link
      href={action.href}
      className={`flex min-h-44 flex-col justify-between border p-6 transition-colors ${
        action.primary
          ? "border-(--accent-soft) bg-(--accent-soft) hover:border-(--accent)"
          : "border-(--line) bg-(--surface) hover:border-(--accent)"
      }`}
    >
      <div className="space-y-2">
        <p
          className={`text-[11px] font-semibold uppercase tracking-[0.16em] ${
            action.primary ? "text-(--accent)" : "text-(--faint)"
          }`}
        >
          {action.eyebrow}
        </p>
        <h2
          className={`text-xl font-semibold ${
            action.primary ? "text-(--accent-deep)" : "text-(--ink)"
          }`}
        >
          {action.title}
        </h2>
        <p className="text-sm leading-relaxed text-(--muted)">{action.body}</p>
      </div>
      <span className={`mt-4 text-lg ${action.primary ? "text-(--accent)" : "text-(--ink-2)"}`}>
        →
      </span>
    </Link>
  );
}

/** Teacher hub: the role landing with the lesson-authoring workflow as a bento grid. */
export default function TeacherHomePage() {
  return (
    <div className="space-y-8">
      <header className="max-w-2xl space-y-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-(--accent)">
          Teacher workspace
        </p>
        <h1 className="font-display text-4xl font-semibold tracking-tight text-(--ink)">
          Plan, approve, and personalize lessons.
        </h1>
        <p className="text-lg leading-relaxed text-(--muted)">
          Start with a lesson plan, compile a pack, then generate student-specific packs.
        </p>
      </header>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {ACTIONS.map((action) => (
          <ActionCard key={action.href} action={action} />
        ))}
      </div>
    </div>
  );
}
