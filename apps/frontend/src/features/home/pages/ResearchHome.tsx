"use client";

import { ResearchLandingPage } from "@/features/experiments/pages/ResearchLandingPage";
import { TeacherAttentionPreview } from "@/features/experiments/components/TeacherAttentionPreview";
import { useAuthMe } from "@/shared/hooks/useAuthMe";

import { LandingCard, RoleLanding } from "../components/RoleLanding";
import { RaterHome } from "./RaterHome";

/** ``/research`` home: branches by the authenticated role.
 *
 *  Researcher gets the existing studies portfolio; the other roles get a small
 *  set of cards that link into the existing role-specific pages (the URL
 *  collapse into ``/research/*`` is a follow-up — this phase wires the spine).
 */
export function ResearchHome() {
  const { data: actor } = useAuthMe();
  const role = actor?.role ?? "anonymous";
  const greeting = actor?.full_name ?? actor?.email ?? "there";

  if (role === "research_manager") {
    return <ResearchLandingPage />;
  }
  if (role === "admin") {
    return (
      <RoleLanding
        eyebrow="Admin"
        title={`Welcome, ${greeting}`}
        lede="Manage the platform — schools, workspaces, and learners. The research surfaces remain available to researchers and teachers."
        cards={ADMIN_CARDS}
      />
    );
  }
  if (role === "teacher") {
    return (
      <RoleLanding
        eyebrow="Teacher"
        title={`Welcome back, ${greeting}`}
        lede="Your classes' lesson plans, the review notes your students need, and exit-ticket reviews — all in one place."
        cards={TEACHER_CARDS}
        topContent={<TeacherAttentionPreview />}
      />
    );
  }
  if (role === "rater") {
    return <RaterHome greeting={greeting} />;
  }
  if (role === "student") {
    return (
      <RoleLanding
        eyebrow="Student"
        title={`Welcome, ${greeting}`}
        lede="Your exit-assessment sessions and the per-lesson review notes your teacher has approved for you."
        cards={STUDENT_CARDS}
      />
    );
  }
  // ``anonymous`` is caught by the gate; this is a defensive fallthrough only.
  return (
    <main className="py-10 text-sm text-(--muted)">
      Your access code didn&apos;t resolve to a known role.
    </main>
  );
}

const ADMIN_CARDS: LandingCard[] = [
  {
    href: "/research/setup/users",
    label: "Users",
    body: "Every researcher, teacher, rater, student and admin login.",
  },
  {
    href: "/research/setup",
    label: "School setup",
    body: "Schools, workspaces, and learners.",
  },
  {
    href: "/research/learners",
    label: "Study roster",
    body: "Learner cohorts and evidence context.",
  },
];

const TEACHER_CARDS: LandingCard[] = [
  {
    href: "/research/teacher/to-do",
    label: "Lessons to create",
    body: "Subtopics in your workspace that still need a lesson plan.",
  },
  {
    href: "/research/teacher/experiment-plans",
    label: "Lesson plans to prepare",
    body: "Author the plan for each upcoming lesson and accept it when you're satisfied.",
  },
  {
    href: "/research/teacher/pack-reviews",
    label: "Review student packs",
    body: "The per-student review queue for the packs you've generated.",
  },
  {
    href: "/research/teacher/learners",
    label: "Your class roster",
    body: "Learners in the workspaces you teach.",
  },
];

const STUDENT_CARDS: LandingCard[] = [
  {
    href: "/research/student",
    label: "Your assessments",
    body: "Take the exit assessments your teacher has prepared, and read your review notes.",
  },
];
