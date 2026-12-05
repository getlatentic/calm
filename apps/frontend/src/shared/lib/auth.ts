/**
 * The browser's credential. Someone who signs in with Google, or a learner with their student
 * ID, holds a session token, sent as ``Authorization: Bearer``. A study or seeded account holds
 * an access code, sent as ``x-teacher-code``. At most one is kept.
 */
const CODE_KEY = "access_code";
/** Where browsers kept the access code before it was named for every role. */
const OLD_CODE_KEY = "teacher_code";
const SESSION_KEY = "calm_session";
export const AUTH_CHANGED_EVENT = "auth-changed";

const notifyAuthChanged = () => {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(AUTH_CHANGED_EVENT));
};

function read(key: string): null | string {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(key);
}

/** The access code, moved once from where older browsers kept it. */
export const getAccessCode = (): null | string => {
  const code = read(CODE_KEY);
  if (code !== null) return code;
  const old = read(OLD_CODE_KEY);
  if (old !== null) {
    localStorage.setItem(CODE_KEY, old);
    localStorage.removeItem(OLD_CODE_KEY);
  }
  return old;
};

export const getSessionToken = (): null | string => read(SESSION_KEY);

/** Whichever credential is held: it changes whenever the signed-in person does. */
export const getCredential = (): null | string => getSessionToken() ?? getAccessCode();

export const setSessionToken = (token: string) => {
  localStorage.removeItem(CODE_KEY);
  localStorage.removeItem(OLD_CODE_KEY);
  localStorage.setItem(SESSION_KEY, token);
  notifyAuthChanged();
};

/** Forget every credential. */
export const clearCredentials = () => {
  localStorage.removeItem(CODE_KEY);
  localStorage.removeItem(OLD_CODE_KEY);
  localStorage.removeItem(SESSION_KEY);
  notifyAuthChanged();
};

/** The headers that name the caller to the API. */
export function authHeaders(): Record<string, string> {
  const session = getSessionToken();
  if (session) return { Authorization: `Bearer ${session}` };
  const code = getAccessCode();
  return code ? { "x-teacher-code": code } : {};
}
