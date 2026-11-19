/** One learner's sign-in, as a card to cut out and hand them. */
export function SignInCardView({
  fullName,
  username,
  password,
}: {
  fullName: string;
  username: string;
  /** The starting password; null once the learner has chosen their own. */
  password: string | null;
}) {
  return (
    <article className="flex break-inside-avoid flex-col gap-2 border border-dashed border-(--line-2) bg-(--surface) p-4">
      <p className="text-sm font-semibold text-(--ink)">{fullName}</p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        <dt className="text-(--ink-2)">Student ID</dt>
        <dd className="font-mono text-(--ink)">{username}</dd>
        <dt className="text-(--ink-2)">Password</dt>
        <dd className="font-mono text-(--ink)">{password ?? "their own"}</dd>
      </dl>
      <p className="text-xs text-(--ink-2)">
        Sign in at {window.location.origin}/student. You choose a new password the first time.
      </p>
    </article>
  );
}
