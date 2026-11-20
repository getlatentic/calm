import { Link } from "@/shared/router";

import { useGoogleSignIn } from "../../hooks/useGoogleSignIn";
import { SkyGround } from "@/shared/components/site/SkyGround";
import { GoogleButton } from "./GoogleButton";
import { ProductStack } from "./ProductStack";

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
        <ProductStack className="mx-auto lg:mr-6" />
      </div>
    </section>
  );
}
