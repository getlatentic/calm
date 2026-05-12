"use client";

import { useMutation } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { createRaterSession } from "../api";
import { RaterSession } from "../types";

const STORAGE_KEY = "plan_to_tutor_rater_session";

const readStoredSession = (): RaterSession | null => {
  if (typeof window === "undefined") {
    return null;
  }
  const rawValue = window.localStorage.getItem(STORAGE_KEY);
  if (!rawValue) {
    return null;
  }
  try {
    return JSON.parse(rawValue) as RaterSession;
  } catch {
    return null;
  }
};

/** Persists the active rater identity locally for the H1/H2 queue flow. */
export function useRaterSession() {
  const [session, setSession] = useState<RaterSession | null>(null);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    setSession(readStoredSession());
    setIsHydrated(true);
  }, []);

  const mutation = useMutation({
    mutationFn: (displayName: string) => createRaterSession(displayName),
    onSuccess: (nextSession) => {
      setSession(nextSession);
      if (typeof window !== "undefined") {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextSession));
      }
    },
  });

  const clearSession = () => {
    setSession(null);
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  };

  return { session, isHydrated, createSession: mutation, clearSession };
}
