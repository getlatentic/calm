import { useState } from "react";

import { ClassHomePage } from "@/features/class-home/pages/ClassHomePage";
import { GuestHome, OpeningHome } from "@/features/home/components/teach/GuestHome";
import { TeacherShell } from "@/features/teaching-workspace/components/TeacherShell";
import { PageSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { assertNever } from "@/shared/lib/assertNever";

import { type ChatView, chatView, frameSession } from "./chatView";
import { ResearchShell } from "./shell/ResearchShell";
import { teacherUserMenu } from "./shell/teacherUserMenu";
import { useResearchShell } from "./shell/useResearchShell";

function ChatBody({ view, onOpened }: { onOpened: () => void; view: ChatView }) {
  switch (view.kind) {
    case "class-home":
      return <ClassHomePage loading={<OpeningHome />} />;
    case "guest":
      return <GuestHome onOpened={onOpened} />;
    case "loading":
      return <PageSkeleton className="mx-auto max-w-2xl pt-10" label="Loading your class" />;
    case "member":
      return null;
    default:
      return assertNever(view);
  }
}

/**
 * ``/app/chat``: the chat Home, for anyone. A visitor sees their class's Home in the teacher's frame
 * at once, drawn from the template while the class is made behind it; the class's own Home then
 * takes its place. Someone signed in gets their Home in the workspace's frame.
 */
export function ChatRoute() {
  const shell = useResearchShell();
  const [openedHere, setOpenedHere] = useState(false);
  const view = chatView(shell.session, openedHere);
  if (view.kind === "member") {
    return (
      <ResearchShell>
        <ClassHomePage />
      </ResearchShell>
    );
  }
  return (
    <TeacherShell frame="padded" session={frameSession(view)} userMenu={teacherUserMenu(shell.actor, shell.signOut)}>
      <ChatBody view={view} onOpened={() => setOpenedHere(true)} />
    </TeacherShell>
  );
}
