import { useState } from "react";

import type { UserSummary } from "../types";

/** The row dialog that is open, with the user it is for. */
type OpenDialog = { kind: "accessCode"; user: UserSummary } | { kind: "role"; user: UserSummary };

/** Which row dialog is open: at most one, opened from a row's menu. */
export function useUserDialogs() {
  const [open, setOpen] = useState<null | OpenDialog>(null);
  return {
    actions: {
      onChangeRole: (user: UserSummary) => setOpen({ kind: "role", user }),
      onNewAccessCode: (user: UserSummary) => setOpen({ kind: "accessCode", user }),
    },
    changingRole: open?.kind === "role" ? open.user : null,
    makingAccessCode: open?.kind === "accessCode" ? open.user : null,
    close: () => setOpen(null),
  };
}
