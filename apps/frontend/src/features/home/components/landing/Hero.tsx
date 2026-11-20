import { useGoogleSignIn } from "../../hooks/useGoogleSignIn";
import { GoogleButton } from "./GoogleButton";
import { LessonNoteReview } from "./LessonNoteReview";
import { buttonVariants } from "@/shared/components/ui/button";
import { cn } from "@/shared/lib/utils";

export function Hero() {
  const google = useGoogleSignIn("/app");

  return (
    <section className="overflow-hidden bg-(--sky)">
      <div className="mx-auto grid w-full max-w-[1200px] items-center gap-12 px-4 py-[clamp(56px,8vw,104px)] sm:px-6 lg:grid-cols-2">
        <div>
          <h1
            data-hero
            className="text-balance text-[clamp(36px,4.4vw,56px)] font-semibold leading-[1.08] tracking-[-0.03em] text-foreground"
          >
            Plan lessons faster with{" "}
            <span className="whitespace-nowrap">curriculum-aligned</span> AI.
          </h1>
          <p
            data-hero
            className="mt-6 max-w-[40ch] text-lg leading-relaxed text-foreground"
          >
            Create and personalize every material for your lesson, from the
            lesson plan to notes and slides.
          </p>
          <div
            data-hero
            className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center"
          >
            <GoogleButton
              onClick={google.signIn}
              busy={google.busy}
              className="w-full sm:w-auto"
            />
            <a
              href="#how-it-works"
              className={cn(buttonVariants({ size: "lg", variant: "outline" }), "w-full sm:w-auto")}
            >
              See how it works
            </a>
          </div>
        </div>
        <LessonNoteReview className="mx-auto lg:mr-8" />
      </div>
    </section>
  );
}
