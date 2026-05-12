"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
} from "react";
import { apiFetch } from "@/shared/api/client";
import { LearnerProfile } from "@/features/learners/types";

interface StudentContextType {
  studentId: string | null;
  student: LearnerProfile | null;
  isLoading: boolean;
  error: string | null;
  login: (code: string) => Promise<void>;
  logout: () => void;
}

const StudentContext = createContext<StudentContextType | undefined>(undefined);

export function StudentProvider({ children }: { children: ReactNode }) {
  const [studentId, setStudentId] = useState<string | null>(null);
  const [student, setStudent] = useState<LearnerProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Restore session
  useEffect(() => {
    const storedId = localStorage.getItem("plan_to_tutor_student_id");
    if (storedId) {
      verifyStudent(storedId);
    } else {
      setIsLoading(false);
    }
  }, []);

  const verifyStudent = async (id: string) => {
    setIsLoading(true);
    setError(null);
    try {
      // Use existing endpoint to verify and fetch profile
      const profile = await apiFetch<LearnerProfile>(
        `/learners/${id}`
      );
      setStudent(profile);
      setStudentId(profile.student_id);
      localStorage.setItem("plan_to_tutor_student_id", profile.student_id);
    } catch (err) {
      console.error(err);
      setError("Invalid student code or network error.");
      localStorage.removeItem("plan_to_tutor_student_id");
      setStudentId(null);
      setStudent(null);
    } finally {
      setIsLoading(false);
    }
  };

  const login = async (code: string) => {
    await verifyStudent(code);
  };

  const logout = () => {
    localStorage.removeItem("plan_to_tutor_student_id");
    setStudentId(null);
    setStudent(null);
    setError(null);
  };

  return (
    <StudentContext.Provider
      value={{
        studentId,
        student,
        isLoading,
        error,
        login,
        logout,
      }}
    >
      {children}
    </StudentContext.Provider>
  );
}

export function useStudentAuth() {
  const context = useContext(StudentContext);
  if (context === undefined) {
    throw new Error("useStudentAuth must be used within a StudentProvider");
  }
  return context;
}
