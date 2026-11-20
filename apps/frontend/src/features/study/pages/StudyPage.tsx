import { SiteFooter } from "@/shared/components/site/SiteFooter";
import { SiteHeader } from "@/shared/components/site/SiteHeader";

import { Datasets } from "../components/Datasets";
import { StoryList } from "../components/StoryList";
import { StudyFigures } from "../components/StudyFigures";

/** ``/study``: the study behind CALM, its lesson stories and its datasets. Open to anyone. */
export default function StudyPage() {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main>
        <header className="mx-auto w-full max-w-[1200px] px-4 pb-12 pt-[clamp(40px,6vw,80px)] sm:px-6">
          <h1 className="text-[clamp(34px,5vw,52px)] font-semibold leading-tight tracking-[-0.03em] text-foreground">
            The study
          </h1>
          <p className="mt-3 text-[17px] text-muted-foreground">
            JSS1 Mathematics, in a Nigerian school.
          </p>
          <div className="mt-10">
            <StudyFigures />
          </div>
        </header>
        <StoryList />
        <Datasets />
      </main>
      <SiteFooter />
    </div>
  );
}
