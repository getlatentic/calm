import { useState } from "react";
import { Navigate } from "react-router";

import { ClassHomePage } from "@/features/class-home/pages/ClassHomePage";
import { GuestHome, OpeningHome } from "@/features/home/components/teach/GuestHome";
import { TeacherShell } from "@/features/teaching-workspace/components/TeacherShell";
import { PageSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { assertNever } from "@/shared/lib/assertNever";

import { teacherUserMenu } from "./shell/teacherUserMenu";
import { useResearchShell } from "./shell/useResearchShell";
import { frameSession, type TeachView, teachView } from "./teachView";

function TeachBody({ view, onOpened }: { onOpened: () => void; view: TeachView }) {
  switch (view.kind) {
    case "class-home":
      return <ClassHomePage loading={<OpeningHome />} />;
    case "guest":
      return <GuestHome onOpened={onOpened} />;
    case "leave":
      return <Navigate replace to="/app/home" />;
    case "loading":
      return <PageSkeleton className="mx-auto max-w-2xl pt-10" label="Loading your class" />;
    default:
      return assertNever(view);
  }
}

/**
 * ``/teach``: the guest link. A visitor sees their class's Home in the teacher's frame at once, drawn
 * from the template while the class is made behind it; the class's own Home then takes its place.
 */
export function TeachRoute() {
  const shell = useResearchShell();
  const [openedHere, setOpenedHere] = useState(false);
  const view = teachView(shell.session, openedHere);
  return (
    <TeacherShell frame="padded" session={frameSession(view)} userMenu={teacherUserMenu(shell.actor, shell.signOut)}>
      <TeachBody view={view} onOpened={() => setOpenedHere(true)} />
    </TeacherShell>
  );
}
