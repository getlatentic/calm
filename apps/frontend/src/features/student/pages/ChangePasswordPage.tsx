import { errorDetail } from "@/shared/api/errors";
import { signOut } from "@/shared/auth/signOut";
import { SignInHeading, SignInLayout, SignInPicture } from "@/shared/components/site/SignInLayout";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { useAuthMe, useRefreshAuthMe } from "@/shared/hooks/useAuthMe";

import { ErrorAlert, MutedText } from "../components/PageParts";
import { FieldGroup, FieldHint, FieldLabel, FormStack } from "../components/SignInParts";
import { useChangePassword } from "../hooks/useChangePassword";

const MIN_LENGTH = 6;
const TABLET = { src: "/brand/tablet.webp", width: 640, height: 616 };

/** Who is signed in, and a way out for someone who is not them. */
function NotYou({ name }: { name: null | string }) {
  const refreshAuthMe = useRefreshAuthMe();
  const signedInAs = name ? `Signed in as ${name} · ` : null;
  return (
    <MutedText>
      {signedInAs}
      <Button
        className="h-auto p-0 text-sm"
        data-testid="not-you"
        variant="link"
        onClick={() => {
          void signOut().finally(refreshAuthMe);
        }}
      >
        Not you?
      </Button>
    </MutedText>
  );
}

type PasswordFieldProps = {
  onChange: (value: string) => void;
  value: string;
};

const CARD_PASSWORD = {
  required: true,
  type: "password",
  autoComplete: "current-password",
  "data-testid": "card-password",
} as const;

const NEW_PASSWORD = {
  required: true,
  type: "password",
  autoComplete: "new-password",
  minLength: MIN_LENGTH,
  "aria-describedby": "new-password-rule",
  "data-testid": "new-password",
} as const;

const REPEAT_PASSWORD = {
  required: true,
  type: "password",
  autoComplete: "new-password",
  "data-testid": "new-password-again",
} as const;

function CardPasswordField({ value, onChange }: PasswordFieldProps) {
  return (
    <FieldLabel label="Password on your card">
      <Input {...CARD_PASSWORD} value={value} onChange={(event) => onChange(event.target.value)} />
    </FieldLabel>
  );
}

function NewPasswordField({ value, onChange }: PasswordFieldProps) {
  return (
    <FieldGroup>
      <FieldLabel label="New password">
        <Input {...NEW_PASSWORD} value={value} onChange={(event) => onChange(event.target.value)} />
      </FieldLabel>
      <FieldHint id="new-password-rule">At least {MIN_LENGTH} characters</FieldHint>
    </FieldGroup>
  );
}

function RepeatPasswordField({ value, onChange }: PasswordFieldProps) {
  return (
    <FieldLabel label="New password again">
      <Input {...REPEAT_PASSWORD} value={value} onChange={(event) => onChange(event.target.value)} />
    </FieldLabel>
  );
}

/** A learner on their starting password chooses their own before anything else. */
export default function ChangePasswordPage() {
  const { data: me } = useAuthMe();
  const firstName = me?.full_name?.trim().split(/\s+/)[0] ?? null;
  const fullName = me?.full_name ?? null;
  const title = firstName ? `Hi ${firstName}, choose your password` : "Choose your password";
  const { current, setCurrent, next, setNext, again, setAgain, mismatch, change, submit } = useChangePassword();

  const saveError = change.isError ? errorDetail(change.error, "The password could not be saved.") : null;

  return (
    <SignInLayout aside={<SignInPicture {...TABLET} />} corner={<NotYou name={fullName} />}>
      <SignInHeading
        line="The password on your card is your surname. Choose a new one that only you know."
        title={title}
      />
      <FormStack onSubmit={submit}>
        <CardPasswordField value={current} onChange={setCurrent} />
        <NewPasswordField value={next} onChange={setNext} />
        <RepeatPasswordField value={again} onChange={setAgain} />
        <Button
          className="h-12 w-full text-base"
          data-testid="save-password"
          isLoading={change.isPending}
          size="lg"
          type="submit"
        >
          Save and continue
        </Button>
        {mismatch && <ErrorAlert>The two new passwords are not the same.</ErrorAlert>}
        {saveError && <ErrorAlert>{saveError}</ErrorAlert>}
      </FormStack>
    </SignInLayout>
  );
}
