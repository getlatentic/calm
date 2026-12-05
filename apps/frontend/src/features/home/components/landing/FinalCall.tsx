import type { ReactNode } from "react";

import { useGoogleSignIn } from "../../hooks/useGoogleSignIn";
import { GoogleButton } from "./GoogleButton";

function FinalSection({ children }: { children: ReactNode }) {
  return <section className="bg-(--sky)">{children}</section>;
}

function FinalRow({ children }: { children: ReactNode }) {
  return (
    <div
      data-reveal
      className="mx-auto flex w-full max-w-[1200px] flex-col items-start gap-6 px-4 py-[clamp(48px,7vw,88px)] sm:px-6 md:flex-row md:items-center md:justify-between"
    >
      {children}
    </div>
  );
}

function FinalHeading({ children }: { children: ReactNode }) {
  return (
    <h2 className="text-[clamp(28px,3.2vw,36px)] leading-tight font-semibold tracking-[-0.025em] text-foreground">
      {children}
    </h2>
  );
}

export function FinalCall() {
  const google = useGoogleSignIn("/app");

  return (
    <FinalSection>
      <FinalRow>
        <FinalHeading>Plan your next lesson with CALM.</FinalHeading>
        <GoogleButton busy={google.busy} className="w-full md:w-auto" onClick={google.signIn} />
      </FinalRow>
    </FinalSection>
  );
}
