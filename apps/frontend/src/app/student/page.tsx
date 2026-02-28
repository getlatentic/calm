"use client";

import {
  StudentProvider,
  useStudentAuth,
} from "@/features/student/context/StudentContext";
import StudentLoginPage from "@/features/student/pages/StudentLoginPage";
import StudentWorkspacePage from "@/features/student/pages/StudentWorkspacePage";

function StudentRoot() {
  const { student, isLoading } = useStudentAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface-soft">
        <div className="text-muted-foreground animate-pulse">Loading...</div>
      </div>
    );
  }

  if (!student) {
    return <StudentLoginPage />;
  }

  return <StudentWorkspacePage />;
}

export default function Page() {
  return (
    <StudentProvider>
      <StudentRoot />
    </StudentProvider>
  );
}
