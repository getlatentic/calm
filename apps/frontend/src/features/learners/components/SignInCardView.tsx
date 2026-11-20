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
    <article className="flex break-inside-avoid flex-col gap-2 border border-dashed border-input bg-card p-4">
      <p className="text-sm font-semibold text-foreground">{fullName}</p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        <dt className="text-muted-foreground">Student ID</dt>
        <dd className="font-mono text-foreground">{username}</dd>
        <dt className="text-muted-foreground">Password</dt>
        <dd className="font-mono text-foreground">{password ?? "their own"}</dd>
      </dl>
      <p className="text-xs text-muted-foreground">
        Sign in at {window.location.origin}/student. You choose a new password the first time.
      </p>
    </article>
  );
}
