"use client";

import { ResearchLandingPage } from "@/features/experiments/pages/ResearchLandingPage";
import { useAuthMe } from "@/shared/hooks/useAuthMe";

import { LandingCard, RoleLanding } from "../components/RoleLanding";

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
        lede="Your classes' lesson-plan authoring, exit-ticket reviews, and the experiments waiting on your approval."
        cards={TEACHER_CARDS}
      />
    );
  }
  if (role === "rater") {
    return (
      <RoleLanding
        eyebrow="Rater"
        title={`Welcome, ${greeting}`}
        lede="Your queues of evaluation packets — H1 alignment ratings, H2 personalisation ratings, and the source-grounding audit."
        cards={RATER_CARDS}
      />
    );
  }
  if (role === "student") {
    return (
      <RoleLanding
        eyebrow="Student"
        title={`Welcome, ${greeting}`}
        lede="Your exit-assessment sessions and the per-lesson review packs your teacher has approved for you."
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
    label: "Experiment plans waiting on you",
    body: "Author and freeze the experiment-specific plans assigned to your class.",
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

const RATER_CARDS: LandingCard[] = [
  {
    href: "/research/rater/h1",
    label: "H1 packets · curriculum alignment",
    body: "Score the C0–C3 condition packs against the lesson plan.",
  },
  {
    href: "/research/rater/h2",
    label: "H2 packets · personalisation",
    body: "Score the per-band P0 / P1 packs for each focal learner.",
  },
  {
    href: "/research/rater/audit",
    label: "Source-grounding audit",
    body: "Score the per-excerpt source-fidelity claims.",
  },
];

const STUDENT_CARDS: LandingCard[] = [
  {
    href: "/research/student",
    label: "Your assessments",
    body: "Take the exit assessments your teacher has prepared, and read your review packs.",
  },
];
