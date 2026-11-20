import { useEffect, useRef } from "react";

import { useAuthMe } from "@/shared/hooks/useAuthMe";
import { useRouter } from "@/shared/router";

import { Hero } from "../components/landing/Hero";
import { SiteFooter } from "@/shared/components/site/SiteFooter";
import { SiteHeader } from "@/shared/components/site/SiteHeader";
import { HowItWorks } from "../components/landing/HowItWorks";
import { LearnerBands } from "../components/landing/LearnerBands";
import { StudyTeaser } from "../components/landing/StudyTeaser";
import { FinalCall } from "../components/landing/FinalCall";
import { useLandingMotion } from "../motion/useLandingMotion";

/** The front door (``/``): what CALM does, how it was tested, and how to start. */
export default function HomePage() {
  const router = useRouter();
  const { data: me } = useAuthMe();
  const page = useRef<HTMLDivElement>(null);
  useLandingMotion(page);

  useEffect(() => {
    if (me && me.role !== "anonymous") router.replace("/research");
  }, [me, router]);

  return (
    <div ref={page} className="min-h-screen bg-(--bg)">
      <SiteHeader />
      <main>
        <Hero />
        <HowItWorks />
        <LearnerBands />
        <StudyTeaser />
        <FinalCall />
      </main>
      <SiteFooter />
    </div>
  );
}
