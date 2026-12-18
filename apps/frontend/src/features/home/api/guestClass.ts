import { useQuery } from "@tanstack/react-query";

import type { TermClassSubject } from "@/features/curriculum/hooks/useSchemeOfWork";

import { apiFetch } from "@/shared/api/client";

/** The class every guest is given, from the template, before theirs is made. */
export type GuestClass = {
  class_name: string;
  scheme: TermClassSubject;
  subject_name: string;
  term: string;
};

/** The guest class to show on /app/chat; it changes only when the template does. */
export const useGuestClass = () =>
  useQuery({
    queryKey: ["auth", "guest-teacher", "class"],
    queryFn: () => apiFetch<GuestClass>("/auth/guest-teacher/class"),
    staleTime: Infinity,
    retry: false,
  });
