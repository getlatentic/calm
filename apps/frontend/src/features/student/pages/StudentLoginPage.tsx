import { useState } from "react";

import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";

import { LoginCard, LoginError, LoginField, LoginForm, LoginIntro, LoginMain } from "../components/LoginParts";
import { useStudentAuth } from "../context/StudentContext";

const LEARNER_ID = {
  id: "code",
  type: "text",
  placeholder: "e.g. ST-0aa8a863",
  className: "h-auto rounded-none px-4 py-3 font-mono",
} as const;

const SUBMIT = { type: "submit", className: "w-full justify-center py-3" } as const;

export default function StudentLoginPage() {
  const { login, error, isLoading } = useStudentAuth();
  const [code, setCode] = useState("");

  const codeEmpty = !code;
  const submitLabel = isLoading ? "Verifying…" : "Continue";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) {
      return;
    }
    await login(code.trim());
  };

  return (
    <LoginMain>
      <LoginCard>
        <LoginIntro
          eyebrow="Student Portal"
          line="See the portal as a learner does. Learners sign in at /student."
          title="Open a learner's portal"
        />

        <LoginForm
          onSubmit={(event) => {
            void handleSubmit(event);
          }}
        >
          <LoginField>
            <Label className="text-muted-foreground" htmlFor="code">
              Learner ID
            </Label>
            <Input {...LEARNER_ID} value={code} onChange={(e) => setCode(e.target.value)} />
          </LoginField>

          {error && <LoginError>{error}</LoginError>}

          <Button {...SUBMIT} disabled={codeEmpty} isLoading={isLoading}>
            {submitLabel}
          </Button>
        </LoginForm>
      </LoginCard>
    </LoginMain>
  );
}
