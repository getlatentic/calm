import type { AuthMe } from "@/shared/api/auth";

import { NavUser } from "@/shared/components/layouts/NavUser";

/** The signed-in person's menu at the foot of the teacher sidebar; none when nobody is signed in. */
export function teacherUserMenu(actor: AuthMe | null, onSignOut: () => void) {
  if (!actor) {
    return null;
  }
  return <NavUser actor={actor} settingsHref="/app/settings" onSignOut={onSignOut} />;
}
