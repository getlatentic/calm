/**
 * The browser's credential. Someone who signed in with Google holds a session token, sent as
 * ``Authorization: Bearer``. A study participant holds an access code, sent as
 * ``x-teacher-code``. At most one is kept: signing in one way forgets the other.
 */
const CODE_KEY = "teacher_code";
const SESSION_KEY = "calm_session";
export const TEACHER_AUTH_CHANGED_EVENT = "teacher-auth-changed";

const notifyTeacherAuthChanged = () => {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(TEACHER_AUTH_CHANGED_EVENT));
};

function read(key: string): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(key);
}

export const getAuthCode = (): string | null => read(CODE_KEY);

export const getSessionToken = (): string | null => read(SESSION_KEY);

/** Whichever credential is held: it changes whenever the signed-in person does. */
export const getCredential = (): string | null => getSessionToken() ?? getAuthCode();

export const setAuthCode = (code: string) => {
  localStorage.removeItem(SESSION_KEY);
  localStorage.setItem(CODE_KEY, code);
  notifyTeacherAuthChanged();
};

export const setSessionToken = (token: string) => {
  localStorage.removeItem(CODE_KEY);
  localStorage.setItem(SESSION_KEY, token);
  notifyTeacherAuthChanged();
};

/** Forget both credentials. */
export const clearAuthCode = () => {
  localStorage.removeItem(CODE_KEY);
  localStorage.removeItem(SESSION_KEY);
  notifyTeacherAuthChanged();
};

/** The headers that name the caller to the API. */
export function authHeaders(): Record<string, string> {
  const session = getSessionToken();
  if (session) return { Authorization: `Bearer ${session}` };
  const code = getAuthCode();
  return code ? { "x-teacher-code": code } : {};
}
