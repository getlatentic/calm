import type { ReactNode } from "react";

import { SiteFooter } from "@/shared/components/site/SiteFooter";
import { SiteHeader } from "@/shared/components/site/SiteHeader";

import { Datasets } from "../components/Datasets";
import { StoryList } from "../components/StoryList";
import { StudyFigures } from "../components/StudyFigures";
import { PageBackground } from "../components/StudyParts";

function Intro({ children }: { children: ReactNode }) {
  return (
    <header className="mx-auto w-full max-w-[1200px] px-4 pt-[clamp(40px,6vw,80px)] pb-12 sm:px-6">{children}</header>
  );
}

function StudyTitle({ children }: { children: ReactNode }) {
  return (
    <h1 className="text-[clamp(34px,5vw,52px)] leading-tight font-semibold tracking-[-0.03em] text-foreground">
      {children}
    </h1>
  );
}

function StudyLede({ children }: { children: ReactNode }) {
  return <p className="mt-3 text-[17px] text-muted-foreground">{children}</p>;
}

function FiguresBox({ children }: { children: ReactNode }) {
  return <div className="mt-10">{children}</div>;
}

/** ``/study``: the study behind CALM, its lesson stories and its datasets. Open to anyone. */
export default function StudyPage() {
  return (
    <PageBackground>
      <SiteHeader />
      <main>
        <Intro>
          <StudyTitle>The study</StudyTitle>
          <StudyLede>JSS1 Mathematics, in a Nigerian school.</StudyLede>
          <FiguresBox>
            <StudyFigures />
          </FiguresBox>
        </Intro>
        <StoryList />
        <Datasets />
      </main>
      <SiteFooter />
    </PageBackground>
  );
}
