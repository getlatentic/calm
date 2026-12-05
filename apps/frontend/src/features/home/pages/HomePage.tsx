import { useEffect, useRef, type ReactNode, type RefObject } from "react";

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

function PageBackground({ pageRef, children }: { pageRef: RefObject<HTMLDivElement | null>; children: ReactNode }) {
  return (
    <div ref={pageRef} className="min-h-screen bg-background">
      {children}
    </div>
  );
}

function PageBody({ children }: { children: ReactNode }) {
  return <main>{children}</main>;
}

/** The front door (``/``): what CALM does, how it was tested, and how to start. */
export default function HomePage() {
  const router = useRouter();
  const { data: me } = useAuthMe();
  const page = useRef<HTMLDivElement>(null);
  useLandingMotion(page);

  useEffect(() => {
    if (me && me.role !== "anonymous") router.replace("/app");
  }, [me, router]);

  return (
    <PageBackground pageRef={page}>
      <SiteHeader />
      <PageBody>
        <Hero />
        <HowItWorks />
        <LearnerBands />
        <StudyTeaser />
        <FinalCall />
      </PageBody>
      <SiteFooter />
    </PageBackground>
  );
}
