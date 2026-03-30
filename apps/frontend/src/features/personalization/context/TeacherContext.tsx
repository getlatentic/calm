"use client";

import { createContext, useContext, useState, ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { API_BASE_URL } from "@/shared/api/client";

export interface Workspace {
  id: string;
  course_id: string;
  term_class_subject_id: string;
  name: string;
  subject_name: string;
  subject_code?: string;
  grade_level: string;
  term?: string;
  is_primary: boolean;
  teacher_id: string;
  settings?: Record<string, unknown>;
  created_at?: string;
}

interface TeacherContextType {
  workspaces: Workspace[];
  currentWorkspace: Workspace | null;
  teacherId: string | null;
  setWorkspace: (workspace: Workspace) => void;
  isLoading: boolean;
}

const TeacherContext = createContext<TeacherContextType | undefined>(undefined);

export function TeacherProvider({ children }: { children: ReactNode }) {
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<string | null>(
    null
  );

  const { data: workspaces = [], isLoading } = useQuery({
    queryKey: ["teacher", "workspaces"],
    queryFn: async () => {
      const response = await fetch(
        `${API_BASE_URL}/teachers/workspaces`
      );
      if (!response.ok) {
        throw new Error("Failed to fetch workspaces");
      }
      return (await response.json()) as Workspace[];
    },
  });

  // Derived state: Use selected ID, or fallback to first available
  const currentWorkspace =
    workspaces.find((w) => w.id === selectedWorkspaceId) ||
    workspaces[0] ||
    null;

  const teacherId = currentWorkspace?.teacher_id || null;

  const setWorkspace = (ws: Workspace) => {
    setSelectedWorkspaceId(ws.id);
  };

  return (
    <TeacherContext.Provider
      value={{
        workspaces,
        currentWorkspace,
        teacherId,
        setWorkspace,
        isLoading,
      }}
    >
      {children}
    </TeacherContext.Provider>
  );
}

export function useTeacher() {
  const context = useContext(TeacherContext);
  if (context === undefined) {
    throw new Error("useTeacher must be used within a TeacherProvider");
  }
  return context;
}
