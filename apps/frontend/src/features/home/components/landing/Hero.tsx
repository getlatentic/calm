import { BRAND, OPEN_DATA_URL } from "@/shared/brand/brand";

import { useGoogleSignIn } from "../../hooks/useGoogleSignIn";
import { ApprovedNotePreview } from "./ApprovedNotePreview";
import { GoogleButton } from "./GoogleButton";

export function Hero({ onSignedIn }: { onSignedIn: () => void }) {
  const google = useGoogleSignIn(onSignedIn);

  return (
    <section className="mx-auto grid w-full max-w-[1200px] items-center gap-12 px-4 pb-16 pt-[clamp(48px,8vw,104px)] sm:px-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
      <div>
        <h1 className="max-w-[18ch] text-[clamp(38px,6vw,64px)] font-light leading-[1.05] tracking-[-0.02em] text-(--ink)">
          Aligned with the curriculum. Approved by the teacher.
        </h1>
        <p className="mt-6 max-w-[58ch] text-[18px] leading-relaxed text-(--ink-2)">
          {BRAND.name} turns a teacher&apos;s lesson plan into the class&apos;s
          learning materials and a revision note for each learner. Each one
          names the curriculum objective it teaches, and none reaches a learner
          until the teacher approves it.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <GoogleButton
            onClick={() => void google.signIn()}
            busy={google.busy}
          />
          <a
            href={OPEN_DATA_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-12 items-center rounded-md border border-(--line-2) bg-(--surface) px-5 text-[15px] font-semibold text-(--ink) no-underline hover:border-(--accent)"
          >
            Explore the open data
          </a>
        </div>
        {google.error ? (
          <p role="alert" className="mt-3 text-sm text-(--danger-ink)">
            {google.error}
          </p>
        ) : null}
        <p className="mt-4 text-sm text-(--ink-2)">Free for teachers.</p>
      </div>
      <ApprovedNotePreview />
    </section>
  );
}
