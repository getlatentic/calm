/** A learner's account carries a placeholder address on the reserved ``.invalid`` domain, not a real one. */
export function realEmail(email: string | null | undefined): string | null {
  return email && !email.endsWith(".invalid") ? email : null;
}

/** How the user signs in: Google, the student ID on a learner's card, or an older access code. */
export function signInLabel(authId: string): string {
  const [provider, value] = authId.split("|", 2);
  if (provider === "google") return "Google";
  if (provider === "learner" && value) return `Student ID ${value}`;
  return provider === "code" && value ? `Access code: ${value}` : authId;
}
