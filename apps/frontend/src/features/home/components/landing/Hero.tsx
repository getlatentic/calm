import { Link } from "@/shared/router";

import { useGoogleSignIn } from "../../hooks/useGoogleSignIn";
import { GoogleButton } from "./GoogleButton";
import { LessonNoteReview } from "./LessonNoteReview";

export function Hero() {
  const google = useGoogleSignIn("/research");

  return (
    <section className="overflow-hidden bg-(--sky)">
      <div className="mx-auto grid w-full max-w-[1200px] items-center gap-12 px-4 py-[clamp(56px,8vw,104px)] sm:px-6 lg:grid-cols-2">
        <div>
          <p className="text-sm font-semibold text-(--accent-deep)">
            Aligned with the curriculum. Approved by the teacher.
          </p>
          <h1 className="mt-4 max-w-[17ch] text-[clamp(36px,4.6vw,54px)] font-semibold leading-[1.08] tracking-[-0.03em] text-(--ink)">
            One lesson plan. Class materials and a note for every learner.
          </h1>
          <p className="mt-6 max-w-[46ch] text-lg leading-relaxed text-(--ink)">
            CALM writes the lesson note and class test from your plan, then a revision note for each
            learner from their test. You approve each one before learners see it.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <GoogleButton onClick={google.signIn} busy={google.busy} className="w-full sm:w-auto" />
            <Link
              href="/study"
              className="inline-flex h-12 items-center justify-center rounded-md border border-(--line-2) bg-(--surface) px-5 text-[15px] font-semibold text-(--ink) no-underline shadow-(--shadow) hover:bg-(--sunken) w-full sm:w-auto"
            >
              Explore the study
            </Link>
          </div>
        </div>
        <LessonNoteReview className="mx-auto lg:mr-8" />
      </div>
    </section>
  );
}
