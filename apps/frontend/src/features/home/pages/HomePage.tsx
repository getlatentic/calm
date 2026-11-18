import { useEffect } from "react";

import { useAuthMe } from "@/shared/hooks/useAuthMe";
import { useRouter } from "@/shared/router";

import { AlignmentThread } from "../components/AlignmentThread";
import { Hero } from "../components/landing/Hero";
import { SiteFooter } from "@/shared/components/site/SiteFooter";
import { SiteHeader } from "@/shared/components/site/SiteHeader";
import { Section } from "@/shared/components/site/Section";
import { TeacherAndLearner } from "../components/landing/TeacherAndLearner";
import { StudyTeaser } from "../components/landing/StudyTeaser";

/** The front door (``/``): what CALM does, how it was tested, and how to start. */
export default function HomePage() {
  const router = useRouter();
  const { data: me } = useAuthMe();

  useEffect(() => {
    if (me && me.role !== "anonymous") router.replace("/research");
  }, [me, router]);

  return (
    <div className="min-h-screen bg-(--bg)">
      <SiteHeader />
      <main>
        <Hero onSignedIn={() => router.push("/research")} />
        <Section id="how-it-works" title="One objective, from the plan to each learner">
          <AlignmentThread />
        </Section>
        <TeacherAndLearner />
        <StudyTeaser />
      </main>
      <SiteFooter />
    </div>
  );
}
