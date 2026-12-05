import type { ReactNode } from "react";

import { buttonVariants } from "@/shared/components/ui/button";
import { cn } from "@/shared/lib/utils";

import { useGoogleSignIn } from "../../hooks/useGoogleSignIn";
import { GoogleButton } from "./GoogleButton";
import { LessonNoteReview } from "./LessonNoteReview";

function HeroSection({ children }: { children: ReactNode }) {
  return <section className="overflow-hidden bg-(--sky)">{children}</section>;
}

function HeroGrid({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto grid w-full max-w-[1200px] items-center gap-12 px-4 py-[clamp(56px,8vw,104px)] sm:px-6 lg:grid-cols-2">
      {children}
    </div>
  );
}

function HeroTitle({ children }: { children: ReactNode }) {
  return (
    <h1
      data-hero
      className="text-[clamp(36px,4.4vw,56px)] leading-[1.08] font-semibold tracking-[-0.03em] text-balance text-foreground"
    >
      {children}
    </h1>
  );
}

function HeroLede({ children }: { children: ReactNode }) {
  return (
    <p data-hero className="mt-6 max-w-[40ch] text-lg leading-relaxed text-foreground">
      {children}
    </p>
  );
}

function HeroActions({ children }: { children: ReactNode }) {
  return (
    <div data-hero className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
      {children}
    </div>
  );
}

function HowItWorksLink() {
  return (
    <a className={cn(buttonVariants({ size: "lg", variant: "outline" }), "w-full sm:w-auto")} href="#how-it-works">
      See how it works
    </a>
  );
}

export function Hero() {
  const google = useGoogleSignIn("/app");

  return (
    <HeroSection>
      <HeroGrid>
        <div>
          <HeroTitle>
            Plan lessons faster with <span className="whitespace-nowrap">curriculum-aligned</span> AI.
          </HeroTitle>
          <HeroLede>
            Create and personalize every material for your lesson, from the lesson plan to notes and slides.
          </HeroLede>
          <HeroActions>
            <GoogleButton busy={google.busy} className="w-full sm:w-auto" onClick={google.signIn} />
            <HowItWorksLink />
          </HeroActions>
        </div>
        <LessonNoteReview className="mx-auto lg:mr-8" />
      </HeroGrid>
    </HeroSection>
  );
}
