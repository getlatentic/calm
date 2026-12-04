import { useRef } from "react";

import { PageSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { Link } from "@/shared/router";

import { AskBox } from "../components/AskBox";
import { IdeaList } from "../components/IdeaList";
import { WaitingList } from "../components/WaitingList";
import { useClassHome } from "../hooks/useClassHome";
import { useHomeExit } from "../motion/useHomeExit";

/** ``/app/home``: one box to ask, what waits for the teacher's review, then ideas from the scheme of work. */
export function ClassHomePage() {
  const home = useClassHome();
  const scope = useRef<HTMLDivElement>(null);
  const leave = useHomeExit(scope);
  if (home.isLoading) return <PageSkeleton label="Loading your class" className="mx-auto max-w-2xl pt-10" />;

  return (
    <div ref={scope} className="mx-auto flex w-full max-w-2xl flex-col gap-6 pt-6 sm:pt-14">
      <header data-home="head" className="flex flex-col gap-1.5 sm:items-center sm:text-center">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          What would you like to prepare?
        </h1>
        <p className="text-sm text-muted-foreground">
          {[home.classLabel, home.term].filter(Boolean).join(", ")}
          {home.settingsHref ? (
            <>
              {" · "}
              <Link href={home.settingsHref} className="text-primary hover:underline">
                Change
              </Link>
            </>
          ) : null}
        </p>
      </header>
      <AskBox
        weeks={home.weeks}
        teachingWeek={home.teachingWeek}
        materials={home.materials}
        leave={leave}
      />
      <WaitingList items={home.waiting} />
      <IdeaList ideas={home.ideas} leave={leave} />
    </div>
  );
}
