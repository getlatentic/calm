import { useId, useState } from "react";

import { useCodeSignIn } from "../hooks/useCodeSignIn";

export function SignInCard({ onSignedIn }: { onSignedIn: () => void }) {
  const inputId = useId();
  const [code, setCode] = useState("");
  const { signIn, error, busy } = useCodeSignIn(onSignedIn);

  return (
    <form
      className="border border-(--line) bg-(--surface) p-6"
      onSubmit={(event) => {
        event.preventDefault();
        void signIn(code);
      }}
    >
      <div className="space-y-2">
        <label htmlFor={inputId} className="block text-sm font-semibold text-(--ink)">
          Access code
        </label>
        <input
          id={inputId}
          autoFocus
          autoComplete="off"
          className="h-11 w-full border border-(--line-2) bg-(--surface) px-3 font-mono text-sm text-(--ink) outline-none transition focus:border-(--accent) focus-visible:ring-2 focus-visible:ring-(--accent)/30"
          value={code}
          onChange={(event) => setCode(event.target.value)}
        />
      </div>
      {error ? (
        <p role="alert" className="mt-3 text-sm text-(--danger-ink)">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={busy}
        className="mt-4 inline-flex h-11 w-full items-center justify-center bg-(--accent) text-sm font-semibold text-white transition hover:bg-(--accent-bright) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent) disabled:opacity-60"
      >
        {busy ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
