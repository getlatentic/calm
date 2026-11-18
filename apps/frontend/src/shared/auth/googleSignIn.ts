import type { Auth } from "firebase/auth";

import { FIREBASE_CONFIG } from "./firebaseConfig";

// The only module that imports Firebase, on demand, so the first page load does not carry it.

let started: Promise<Auth> | null = null;

function firebaseAuth(): Promise<Auth> {
  started ??= (async () => {
    const [{ initializeApp }, firebase] = await Promise.all([
      import("firebase/app"),
      import("firebase/auth"),
    ]);
    const auth = firebase.initializeAuth(initializeApp(FIREBASE_CONFIG, "calm"), {
      persistence: [firebase.browserLocalPersistence],
      popupRedirectResolver: firebase.browserPopupRedirectResolver,
    });
    await auth.authStateReady();
    return auth;
  })();
  return started;
}

/** Load Firebase ahead of the click: Safari and phones block a popup opened after an await. */
export function prepareGoogleSignIn(): void {
  void firebaseAuth().catch(() => undefined);
}

/** Open Google's sign-in popup; the Firebase ID token for the account chosen. */
export async function googleIdToken(): Promise<string> {
  const [auth, { GoogleAuthProvider, signInWithPopup }] = await Promise.all([
    firebaseAuth(),
    import("firebase/auth"),
  ]);
  const { user } = await signInWithPopup(auth, new GoogleAuthProvider());
  return user.getIdToken();
}

export async function signOutOfGoogle(): Promise<void> {
  if (!started) return;
  const [auth, { signOut }] = await Promise.all([started, import("firebase/auth")]);
  await signOut(auth);
}
