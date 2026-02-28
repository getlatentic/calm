"use client";

const TOKEN_KEY = "teacher_code";

export const getAuthCode = (): string | null => {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
};

export const setAuthCode = (code: string) => {
  localStorage.setItem(TOKEN_KEY, code);
};

export const clearAuthCode = () => {
  localStorage.removeItem(TOKEN_KEY);
};
