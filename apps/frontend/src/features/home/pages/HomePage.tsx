import { useEffect } from "react";

import { BRAND, OPEN_DATA_URL } from "@/shared/brand/brand";
import { useAuthMe } from "@/shared/hooks/useAuthMe";
import { useRouter } from "@/shared/router";

import { AlignmentThread } from "../components/AlignmentThread";
import { SignInCard } from "../components/SignInCard";

/**
 * The front door (``/``): what CALM does, and one sign-in for every role. The backend resolves
 * the role from the code; ``/research`` then opens that role's workspace. A signed-in visitor
 * goes straight there.
 */
export default function HomePage() {
  const router = useRouter();
  const { data: me } = useAuthMe();

  useEffect(() => {
    if (me && me.role !== "anonymous") router.replace("/research");
  }, [me, router]);

  return (
    <main className="min-h-screen bg-(--bg)">
      <div className="mx-auto flex min-h-screen w-full max-w-[1120px] flex-col px-5 sm:px-7">
        <header className="flex h-[60px] items-center gap-3 border-b border-(--line)">
          <span className="font-(family-name:--font-display) text-lg font-bold tracking-[0.08em] text-(--ink)">
            {BRAND.name}
          </span>
          <span className="hidden text-sm text-(--ink-2) sm:inline">{BRAND.expansion}</span>
        </header>

        <section className="grid grid-cols-1 items-start gap-8 pt-[clamp(32px,8vw,88px)] md:grid-cols-[1fr_340px] md:gap-16">
          <div className="space-y-5">
            <h1 className="max-w-[16ch] text-[clamp(34px,5vw,52px)] font-semibold leading-[1.04] tracking-[-0.025em] text-(--ink)">
              Learning materials that keep to the lesson plan.
            </h1>
            <p className="max-w-[54ch] text-[17px] leading-relaxed text-(--ink-2)">
              {BRAND.name} writes the lesson note, the class test and each learner&apos;s revision
              note from a teacher&apos;s approved plan. Every one names the curriculum objective it
              teaches.
            </p>
          </div>
          <SignInCard onSignedIn={() => router.push("/research")} />
        </section>

        <section className="py-[clamp(32px,7vw,72px)]">
          <AlignmentThread />
        </section>

        <footer className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-(--line) py-5 text-[13px] text-(--ink-2)">
          <span>Studied with JSS1 Mathematics classes in Nigeria</span>
          <span aria-hidden="true" className="text-(--line-2)">
            ·
          </span>
          <a
            href={OPEN_DATA_URL}
            target="_blank"
            rel="noreferrer"
            className="text-(--ink) underline decoration-(--line-2) underline-offset-4 hover:decoration-(--accent)"
          >
            Open data on Hugging Face
          </a>
        </footer>
      </div>
    </main>
  );
}
