import { useCallback, useEffect, useState } from "react";

import type { LearnerProfile } from "@/features/learners/types";

import { apiFetch } from "@/shared/api/client";
import { signOut as endSession } from "@/shared/auth/signOut";
import { useRefreshAuthMe } from "@/shared/hooks/useAuthMe";

export type StudentSession = {
  error: null | string;
  isLoading: boolean;
  login: (code: string) => Promise<void>;
  logout: () => void;
  student: LearnerProfile | null;
  studentId: null | string;
};

/** The slice of /auth/me the portal needs: the signed-in student binding. */
type AuthMeSlice = { role: string; student_id: null | string };

const STORED_ID_KEY = "plan_to_tutor_student_id";

/**
 * The learner a signed-in STUDENT is bound to, or null for anyone else or when auth is unavailable.
 * Identity comes from auth: submissions are attributed server-side to the signed-in user, so letting
 * them "act as" another learner would only misattribute their work.
 */
async function boundStudentId(): Promise<null | string> {
  try {
    const me = await apiFetch<AuthMeSlice>("/auth/me");
    return me.role === "student" && me.student_id ? me.student_id : null;
  } catch {
    return null;
  }
}

/** The learner profile held by the portal, with the checks that set or clear it. */
function useLearnerBinding() {
  const [studentId, setStudentId] = useState<null | string>(null);
  const [student, setStudent] = useState<LearnerProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<null | string>(null);

  const clear = useCallback(() => {
    setStudentId(null);
    setStudent(null);
  }, []);

  const verify = useCallback(
    async (id: string) => {
      setIsLoading(true);
      setError(null);
      try {
        const profile = await apiFetch<LearnerProfile>(`/learners/${id}`);
        setStudent(profile);
        setStudentId(profile.student_id);
        localStorage.setItem(STORED_ID_KEY, profile.student_id);
      } catch {
        setError("Invalid student code or network error.");
        localStorage.removeItem(STORED_ID_KEY);
        clear();
      } finally {
        setIsLoading(false);
      }
    },
    [clear],
  );

  return { studentId, student, isLoading, error, setIsLoading, setError, verify, clear };
}

/** Which learner the student portal is open for: restored on load, bound by sign-in, ended by logout. */
export function useStudentSession(): StudentSession {
  const refreshAuthMe = useRefreshAuthMe();
  const { studentId, student, isLoading, error, setIsLoading, setError, verify, clear } = useLearnerBinding();

  // A signed-in student is bound to their own profile; the stored id is the fallback for the
  // non-student roles previewing the portal.
  useEffect(() => {
    const restore = async () => {
      const bound = await boundStudentId();
      const storedId = bound ?? localStorage.getItem(STORED_ID_KEY);
      if (storedId) {
        await verify(storedId);
      } else {
        setIsLoading(false);
      }
    };
    void restore();
  }, [verify, setIsLoading]);

  // A signed-in student can only ever open their OWN workspace, whatever code they type.
  const login = async (code: string) => {
    await verify((await boundStudentId()) ?? code);
  };

  // Logging out ends the AUTH session too: `login()` binds whoever types next to the authenticated
  // profile, so on a shared classroom device the next student would land in the previous one's workspace.
  const logout = () => {
    localStorage.removeItem(STORED_ID_KEY);
    void endSession().finally(refreshAuthMe);
    clear();
    setError(null);
  };

  return { studentId, student, isLoading, error, login, logout };
}
