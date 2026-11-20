import { useId, useState } from "react";

import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { OptionSelect } from "@/shared/components/ui/option-select";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";

import { useCreateUser, usePickableLearners } from "../hooks/useUsers";
import { ONBOARDABLE_ROLES, OnboardableRole } from "../types";

const labelClass = "text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground";

const ROLE_LABELS: Record<OnboardableRole, string> = {
  research_manager: "Researcher",
  teacher: "Teacher",
  rater: "Rater",
  admin: "Admin",
  student: "Student",
};

/** Add a person: email, name and role. They sign in with the Google account of that email;
 *  an access code is only for a study account or a plugin, and a student login needs one. */
export function CreateUserForm({
  onSuccess,
  onCancel,
}: {
  onSuccess: () => void;
  onCancel: () => void;
}) {
  const [code, setCode] = useState("");
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<OnboardableRole>("teacher");
  const [studentId, setStudentId] = useState("");
  const create = useCreateUser();
  const learners = usePickableLearners(role === "student");
  const fieldId = useId();
  const learnerOptions = (learners.data ?? []).map((learner) => ({
    value: learner.student_id,
    label: `${learner.full_name}${learner.class_name ? ` · ${learner.class_name}` : ""} · ${
      learner.student_id
    }${learner.code ? " · has portal code" : ""}`,
  }));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    await create.mutateAsync({
      code: code.trim() || null,
      email: email.trim(),
      full_name: fullName.trim() || null,
      role,
      student_id: role === "student" ? studentId : null,
    });
    setCode("");
    setEmail("");
    setFullName("");
    setStudentId("");
    onSuccess();
  };

  return (
    <form
      onSubmit={submit}
      className="space-y-4 border border-border bg-card p-5"
    >
      <div className="grid gap-3 md:grid-cols-2">
        <div className="space-y-1">
          <Label className={labelClass} htmlFor={`${fieldId}-code`}>
            {role === "student" ? "Access code" : "Access code (optional)"}
          </Label>
          <Input
            id={`${fieldId}-code`}
            required={role === "student"}
            className="h-10"
            placeholder={role === "student" ? "e.g. st-ada-obi" : "Leave empty: they sign in with Google"}
            value={code}
            onChange={(event) => setCode(event.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label className={labelClass} htmlFor={`${fieldId}-email`}>
            Email
          </Label>
          <Input
            id={`${fieldId}-email`}
            required
            type="email"
            className="h-10"
            placeholder="name@school.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label className={labelClass} htmlFor={`${fieldId}-name`}>
            Full name (optional)
          </Label>
          <Input
            id={`${fieldId}-name`}
            className="h-10"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label className={labelClass} htmlFor={`${fieldId}-role`}>
            Role
          </Label>
          <OptionSelect
            id={`${fieldId}-role`}
            className="h-10"
            options={ONBOARDABLE_ROLES.map((r) => ({ value: r, label: ROLE_LABELS[r] }))}
            value={role}
            onValueChange={(next) => setRole(next as OnboardableRole)}
          />
        </div>
      </div>
      {role === "student" ? (
        <div className="space-y-1">
          <Label className={labelClass} htmlFor={`${fieldId}-student`}>
            Student profile
          </Label>
          <Select
            required
            items={learnerOptions}
            value={studentId || null}
            onValueChange={(next) => {
              if (typeof next === "string") setStudentId(next);
            }}
          >
            <SelectTrigger id={`${fieldId}-student`} className="h-10 w-full">
              <SelectValue
                placeholder={learners.isLoading ? "Loading learners…" : "Select a learner…"}
              />
            </SelectTrigger>
            <SelectContent>
              {learnerOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <span className="block text-xs text-muted-foreground">
            The login code above becomes this learner&apos;s sign-in AND portal code —
            one identity, so their submissions are attributed correctly.
          </span>
        </div>
      ) : null}
      {role === "rater" ? (
        <p className="text-xs text-muted-foreground">
          Raters get an evaluation profile automatically. A researcher can then
          assign them to H1 lessons, H2 focal learners or audit items.
        </p>
      ) : null}
      {create.isError ? (
        <p className="text-sm text-destructive">
          {create.error instanceof Error ? create.error.message : "Couldn't create user."}
        </p>
      ) : null}
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={create.isPending} className="font-semibold">
          {create.isPending ? "Creating…" : "Create user"}
        </Button>
        <Button type="button" variant="link" onClick={onCancel} className="h-auto px-0 font-normal text-muted-foreground hover:text-foreground">
          Cancel
        </Button>
      </div>
    </form>
  );
}
