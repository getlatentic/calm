import { useEffect } from "react";

import { useAuthMe } from "@/shared/hooks/useAuthMe";
import { useRouter } from "@/shared/router";

import { AlignmentThread } from "../components/AlignmentThread";
import { Hero } from "../components/landing/Hero";
import { LandingFooter } from "../components/landing/LandingFooter";
import { LandingNav } from "../components/landing/LandingNav";
import { OpenData } from "../components/landing/OpenData";
import { Section } from "../components/landing/Section";
import { TeacherAndLearner } from "../components/landing/TeacherAndLearner";
import { TheStudy } from "../components/landing/TheStudy";

/** The front door (``/``): what CALM does, how it was tested, and how to start. */
export default function HomePage() {
  const router = useRouter();
  const { data: me } = useAuthMe();

  useEffect(() => {
    if (me && me.role !== "anonymous") router.replace("/research");
  }, [me, router]);

  return (
    <div className="min-h-screen bg-(--bg)">
      <LandingNav />
      <main>
        <Hero onSignedIn={() => router.push("/research")} />
        <Section
          id="how-it-works"
          title="One objective, from the plan to each learner"
          lede="The curriculum objective a lesson teaches is carried into everything made from it."
        >
          <AlignmentThread />
        </Section>
        <TeacherAndLearner />
        <TheStudy />
        <OpenData />
      </main>
      <LandingFooter />
    </div>
  );
}
