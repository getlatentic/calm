import type { UserSummary } from "../types";

/** Only an account that signs in with a code gets a new one: for any other it would be a second way in. */
export const canGetNewAccessCode = (user: UserSummary): boolean => user.sign_in_method === "access_code";
