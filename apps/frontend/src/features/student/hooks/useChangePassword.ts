import { useMutation } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";

import { useRefreshAuthMe } from "@/shared/hooks/useAuthMe";

import { changeLearnerPassword } from "../api/learnerSignIn";

/** The three password fields, the check that the new one was typed twice, and the save. */
export function useChangePassword() {
  const refreshAuthMe = useRefreshAuthMe();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [mismatch, setMismatch] = useState(false);
  const change = useMutation({
    mutationFn: () => changeLearnerPassword(current, next),
    onSuccess: () => refreshAuthMe(),
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setMismatch(next !== again);
    if (next === again) {
      change.mutate();
    }
  };
  return { current, setCurrent, next, setNext, again, setAgain, mismatch, change, submit };
}
