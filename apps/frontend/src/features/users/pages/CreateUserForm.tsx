import { type FormEvent, useId } from "react";

import { Button } from "@/shared/components/ui/button";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Input } from "@/shared/components/ui/input";
import { OptionSelect } from "@/shared/components/ui/option-select";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";

import type { OnboardableRole } from "../types";

import { AccessCodeReveal } from "../components/AccessCodeReveal";
import { FieldGrid, FormActions, FormError, FormField, Help, UserFormLayout } from "../components/UserFormParts";
import { useCreateUserForm } from "../hooks/useCreateUserForm";
import { createButtonLabel, learnerPlaceholder } from "../services/userView";

type Form = ReturnType<typeof useCreateUserForm>;

type FieldProps = { form: Form; id: string };

const EMAIL_INPUT = {
  required: true,
  type: "email",
  className: "h-10",
  placeholder: "name@school.com",
} as const;

function AccessCodeField({ form, id }: FieldProps) {
  return (
    <label className="flex items-start gap-2 text-sm text-foreground" htmlFor={id}>
      <Checkbox
        checked={form.accessCode}
        className="mt-0.5"
        disabled={form.copy.accessCodeRequired}
        id={id}
        onCheckedChange={(checked) => form.setWantsAccessCode(checked)}
      />
      <span>
        <span className="font-medium">Give an access code</span>
        <span className="block text-xs leading-5 text-muted-foreground">
          For a study account or a plugin. Without one they sign in with Google.
        </span>
      </span>
    </label>
  );
}

function EmailField({ form, id }: FieldProps) {
  return (
    <FormField id={id} label="Email">
      <Input {...EMAIL_INPUT} id={id} value={form.email} onChange={(event) => form.setEmail(event.target.value)} />
    </FormField>
  );
}

function NameField({ form, id }: FieldProps) {
  return (
    <FormField id={id} label="Full name (optional)">
      <Input
        className="h-10"
        id={id}
        value={form.fullName}
        onChange={(event) => form.setFullName(event.target.value)}
      />
    </FormField>
  );
}

function RoleField({ form, id }: FieldProps) {
  return (
    <FormField id={id} label="Role">
      <OptionSelect
        className="h-10"
        id={id}
        options={form.roleOptions}
        value={form.role}
        onValueChange={(next) => form.setRole(next as OnboardableRole)}
      />
    </FormField>
  );
}

function LearnerField({ form, id }: FieldProps) {
  return (
    <FormField
      help="The learner signs in with the access code, and their submissions are theirs."
      id={id}
      label="Student profile"
    >
      <Select required items={form.learnerChoices} value={form.selectedLearner} onValueChange={form.chooseLearner}>
        <SelectTrigger className="h-10 w-full" id={id}>
          <SelectValue placeholder={learnerPlaceholder(form.learners.isLoading)} />
        </SelectTrigger>
        <SelectContent>
          {form.learnerChoices.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </FormField>
  );
}

function CreatedAccessCode({ code, onDone }: { code: string; onDone: (event: FormEvent) => void }) {
  return (
    <UserFormLayout onSubmit={onDone}>
      <AccessCodeReveal code={code} />
      <FormActions>
        <Button className="font-semibold" type="submit">
          Done
        </Button>
      </FormActions>
    </UserFormLayout>
  );
}

/**
 * Add a person: email, name and role. They sign in with the Google account of that email;
 *  an access code is only for a study account or a plugin, and a student login needs one.
 */
export function CreateUserForm({ onSuccess, onCancel }: { onCancel: () => void; onSuccess: () => void }) {
  const form = useCreateUserForm(onSuccess);
  const fieldId = useId();

  if (form.createdCode.code) {
    return <CreatedAccessCode code={form.createdCode.code} onDone={form.createdCode.finish} />;
  }
  return (
    <UserFormLayout
      onSubmit={(event) => {
        // The form shows a failed create through createError.
        form.submit(event).catch(() => undefined);
      }}
    >
      <FieldGrid>
        <EmailField form={form} id={`${fieldId}-email`} />
        <NameField form={form} id={`${fieldId}-name`} />
        <RoleField form={form} id={`${fieldId}-role`} />
      </FieldGrid>
      <AccessCodeField form={form} id={`${fieldId}-code`} />
      {form.copy.showLearnerPicker && <LearnerField form={form} id={`${fieldId}-student`} />}
      {form.copy.showRaterHelp && (
        <Help>
          Raters get an evaluation profile automatically. A researcher can then assign them to H1 lessons, H2 focal
          learners or audit items.
        </Help>
      )}
      {form.createError && <FormError>{form.createError}</FormError>}
      <FormActions>
        <Button className="font-semibold" disabled={form.isCreating} type="submit">
          {createButtonLabel(form.isCreating)}
        </Button>
        <Button
          className="h-auto px-0 font-normal text-muted-foreground hover:text-foreground"
          type="button"
          variant="link"
          onClick={onCancel}
        >
          Cancel
        </Button>
      </FormActions>
    </UserFormLayout>
  );
}
