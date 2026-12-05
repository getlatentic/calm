import { createContext, type ReactNode, useContext } from "react";

import { type StudentSession, useStudentSession } from "../hooks/useStudentSession";

const StudentContext = createContext<StudentSession | undefined>(undefined);

export function StudentProvider({ children }: { children: ReactNode }) {
  const session = useStudentSession();
  return <StudentContext.Provider value={session}>{children}</StudentContext.Provider>;
}

export function useStudentAuth() {
  const context = useContext(StudentContext);
  if (context === undefined) {
    throw new Error("useStudentAuth must be used within a StudentProvider");
  }
  return context;
}
