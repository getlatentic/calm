import { SignInCard, SignInFact, SignInFacts, SignInName, SmallHint } from "./LearnerParts";

/** One learner's sign-in, as a card to cut out and hand them. */
export function SignInCardView({
  fullName,
  username,
  password,
}: {
  fullName: string;
  /** The starting password; null once the learner has chosen their own. */
  password: null | string;
  username: string;
}) {
  const passwordText = password ?? "their own";
  return (
    <SignInCard>
      <SignInName>{fullName}</SignInName>
      <SignInFacts>
        <SignInFact term="Student ID">{username}</SignInFact>
        <SignInFact term="Password">{passwordText}</SignInFact>
      </SignInFacts>
      <SmallHint>
        Sign in at {window.location.origin}/student. You choose a new password the first time.
      </SmallHint>
    </SignInCard>
  );
}
