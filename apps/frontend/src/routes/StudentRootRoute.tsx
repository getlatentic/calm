import type { ReactElement } from "react";

import { StudentProvider, useStudentAuth } from "@/features/student/context/StudentContext";
import StudentLoginPage from "@/features/student/pages/StudentLoginPage";
import StudentWorkspacePage from "@/features/student/pages/StudentWorkspacePage";
import { assertNever } from "@/shared/lib/assertNever";

import { LoadingScreen } from "./NoticePages";

type StudentRootView = "loading" | "signedOut" | "workspace";

function studentRootView(isLoading: boolean, signedIn: boolean): StudentRootView {
  if (isLoading) {
    return "loading";
  }
  return signedIn ? "workspace" : "signedOut";
}

function StudentRoot(): ReactElement {
  const { student, isLoading } = useStudentAuth();

  const view = studentRootView(isLoading, Boolean(student));

  switch (view) {
    case "loading":
      return <LoadingScreen />;
    case "signedOut":
      return <StudentLoginPage />;
    case "workspace":
      return <StudentWorkspacePage />;
    default:
      return assertNever(view);
  }
}

/** `/learn` — portal login until a learner binding resolves. */
export function StudentRootRoute() {
  return (
    <StudentProvider>
      <StudentRoot />
    </StudentProvider>
  );
}
