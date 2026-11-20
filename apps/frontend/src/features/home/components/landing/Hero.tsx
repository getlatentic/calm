import { Link } from "@/shared/router";

import { useGoogleSignIn } from "../../hooks/useGoogleSignIn";
import { SkyGround } from "@/shared/components/site/SkyGround";
import { ApprovedNotePreview } from "./ApprovedNotePreview";
import { GoogleButton } from "./GoogleButton";

export function Hero() {
  const google = useGoogleSignIn("/research");

  return (
    <section className="relative isolate overflow-hidden bg-(--sky)">
      <SkyGround />
      <div className="mx-auto grid w-full max-w-[1200px] items-center gap-12 px-4 py-[clamp(56px,8vw,104px)] sm:px-6 lg:grid-cols-2">
        <div>
          <h1 className="max-w-[16ch] text-[clamp(40px,5.2vw,60px)] font-semibold leading-[1.05] tracking-[-0.035em] text-(--ink)">
            Aligned with the curriculum. Approved by the teacher.
          </h1>
          <p className="mt-6 max-w-[44ch] text-lg leading-relaxed text-(--ink)">
            CALM turns your lesson plan into a lesson note, a class test and a revision note for each
            learner.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <GoogleButton onClick={google.signIn} busy={google.busy} />
            <Link
              href="/study"
              className="inline-flex h-12 items-center rounded-md border-2 border-(--ink) px-5 text-[15px] font-semibold text-(--ink) no-underline hover:bg-white/40"
            >
              Explore the study
            </Link>
          </div>
        </div>
        <div className="relative mx-auto w-full max-w-[460px] lg:mr-0">
          <img
            src="/brand/still-life.webp"
            alt=""
            width={800}
            height={923}
            className="w-full rounded-[28px]"
          />
          <ApprovedNotePreview className="-mt-20 mx-4 sm:absolute sm:bottom-8 sm:-left-12 sm:mx-0 sm:mt-0 sm:w-[320px]" />
        </div>
      </div>
    </section>
  );
}
