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
          <h1 className="mt-4 max-w-[16ch] text-[clamp(38px,4.8vw,58px)] font-semibold leading-[1.08] tracking-[-0.03em] text-(--ink)">
            Turn your curriculum into ready-to-teach lessons.
          </h1>
          <p className="mt-6 max-w-[40ch] text-lg leading-relaxed text-(--ink)">
            Lesson plans, class materials and a revision note for every learner.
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
