import { useGoogleSignIn } from "../../hooks/useGoogleSignIn";
import { GoogleButton } from "./GoogleButton";

export function FinalCall() {
  const google = useGoogleSignIn("/app");

  return (
    <section className="bg-(--sky)">
      <div
        data-reveal
        className="mx-auto flex w-full max-w-[1200px] flex-col items-start gap-6 px-4 py-[clamp(48px,7vw,88px)] sm:px-6 md:flex-row md:items-center md:justify-between"
      >
        <h2 className="text-[clamp(28px,3.2vw,36px)] font-semibold leading-tight tracking-[-0.025em] text-foreground">
          Plan your next lesson with CALM.
        </h2>
        <GoogleButton
          onClick={google.signIn}
          busy={google.busy}
          className="w-full md:w-auto"
        />
      </div>
    </section>
  );
}
