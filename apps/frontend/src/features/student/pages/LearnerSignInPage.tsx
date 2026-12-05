import { errorDetail } from "@/shared/api/errors";
import { SignInHeading, SignInLayout, SignInPicture } from "@/shared/components/site/SignInLayout";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Link } from "@/shared/router";

import { ErrorAlert } from "../components/PageParts";
import { FieldLabel, FormStack, TeacherNote } from "../components/SignInParts";
import { useLearnerSignIn } from "../hooks/useLearnerSignIn";

const STUDENT_PASSWORD = {
  required: true,
  type: "password",
  autoComplete: "current-password",
  "data-testid": "student-password",
} as const;

const TABLET = { src: "/brand/tablet.webp", width: 640, height: 616 };

const STUDENT_ID = {
  required: true,
  autoComplete: "username",
  autoCapitalize: "characters",
  placeholder: "OBI-4821",
  "data-testid": "student-id",
  className: "font-mono",
} as const;

/** ``/student``: a learner signs in with the student ID and password on their card. */
export default function LearnerSignInPage() {
  const form = useLearnerSignIn();

  return (
    <SignInLayout aside={<SignInPicture {...TABLET} />}>
      <SignInHeading
        line="Your student ID and first password are on the card your teacher gave you."
        title="Student sign-in"
      />
      <FormStack onSubmit={form.submit}>
        <FieldLabel label="Student ID">
          <Input {...STUDENT_ID} value={form.username} onChange={(event) => form.setUsername(event.target.value)} />
        </FieldLabel>
        <FieldLabel label="Password">
          <Input
            {...STUDENT_PASSWORD}
            value={form.password}
            onChange={(event) => form.setPassword(event.target.value)}
          />
        </FieldLabel>
        <Button
          className="h-12 w-full text-base"
          data-testid="student-sign-in"
          isLoading={form.signIn.isPending}
          size="lg"
          type="submit"
        >
          Sign in
        </Button>
        {form.signIn.isError && (
          <ErrorAlert>{errorDetail(form.signIn.error, "Signing in did not work. Try again.")}</ErrorAlert>
        )}
      </FormStack>
      <TeacherNote>
        A teacher?{" "}
        <Link className="font-semibold text-primary underline" href="/sign-in">
          Sign in with Google
        </Link>
      </TeacherNote>
    </SignInLayout>
  );
}
