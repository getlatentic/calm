import { type FormEvent, useState } from "react";

/** The access code a new account came back with, held until the admin presses Done. */
export function useCreatedAccessCode(onDone: () => void) {
  const [code, setCode] = useState<null | string>(null);
  return {
    code,
    /** Show the account's code, or finish at once when it has none. */
    created: (accessCode: null | string) => (accessCode ? setCode(accessCode) : onDone()),
    finish: (event: FormEvent) => {
      event.preventDefault();
      setCode(null);
      onDone();
    },
  };
}
