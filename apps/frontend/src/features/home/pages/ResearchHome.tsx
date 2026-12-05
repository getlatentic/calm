import { Navigate } from "react-router";

import { ResearchLandingPage } from "@/features/experiments/pages/ResearchLandingPage";
import { useAuthMe } from "@/shared/hooks/useAuthMe";
import { assertNever } from "@/shared/lib/assertNever";

import { LandingCard, RoleLanding } from "../components/RoleLanding";
import { resolveResearchHome } from "../services/researchHomeView";
import { RaterHome } from "./RaterHome";

type Actor = ReturnType<typeof useAuthMe>["data"];

const roleOf = (actor: Actor) => actor?.role ?? "anonymous";

const greetingOf = (actor: Actor): string => actor?.full_name ?? actor?.email ?? "there";

const STUDENT_CARDS: LandingCard[] = [
  {
    href: "/learn",
    label: "Your assessments",
    body: "Take the exit assessments your teacher has prepared, and read your revision notes.",
  },
];

function NoRoleNotice() {
  return (
    <main className="py-10 text-sm text-muted-foreground">
      Your account doesn&apos;t have a role yet.
    </main>
  );
}

/**
 * ``/research`` home: branches by the authenticated role.
 *
 *  Researcher gets the existing studies portfolio; the other roles get a small
 *  set of cards that link into the existing role-specific pages (the URL
 *  collapse into ``/research/*`` is a follow-up — this phase wires the spine).
 */
export function ResearchHome() {
  const { data: actor } = useAuthMe();
  const view = resolveResearchHome(roleOf(actor));
  const greeting = greetingOf(actor);

  switch (view.kind) {
    case "noRole":
      // ``anonymous`` is caught by the gate; this is a defensive fallthrough only.
      return <NoRoleNotice />;
    case "rater":
      return <RaterHome greeting={greeting} />;
    case "researcher":
      return <ResearchLandingPage />;
    case "student":
      return (
        <RoleLanding
          cards={STUDENT_CARDS}
          eyebrow="Student"
          lede="Your exit-assessment sessions and the per-lesson revision notes your teacher has approved for you."
          title={`Welcome, ${greeting}`}
        />
      );
    case "teacher":
      // A teacher, and an admin who teaches too, opens into the class they last used.
      return <Navigate replace to="/app/home" />;
    default:
      return assertNever(view);
  }
}
