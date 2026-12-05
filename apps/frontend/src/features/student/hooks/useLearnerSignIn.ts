import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { useRefreshAuthMe } from "@/shared/hooks/useAuthMe";
import { setSessionToken } from "@/shared/lib/auth";
import { useRouter } from "@/shared/router";

import { signInLearner } from "../api/learnerSignIn";

const STUDENT_HOME = "/learn";

/** The learner sign-in form: the typed ID and password, and the request that opens the learner's workspace. */
export function useLearnerSignIn() {
  const router = useRouter();
  const refreshAuthMe = useRefreshAuthMe();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const signIn = useMutation({
    mutationFn: () => signInLearner(username.trim(), password),
    onSuccess: ({ session_token }) => {
      setSessionToken(session_token);
      refreshAuthMe();
      router.replace(STUDENT_HOME);
    },
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    signIn.mutate();
  };

  return { username, setUsername, password, setPassword, signIn, submit };
}
