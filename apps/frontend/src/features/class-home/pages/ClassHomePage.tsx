import { useRef } from "react";

import { PageSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { Link } from "@/shared/router";

import { AskBox } from "../components/AskBox";
import { HomeHeading, HomeLayout } from "../components/HomeParts";
import { IdeaList } from "../components/IdeaList";
import { WaitingList } from "../components/WaitingList";
import { useClassHome } from "../hooks/useClassHome";
import { homeSubtitle } from "../lib/homeHeading";
import { useHomeExit } from "../motion/useHomeExit";

/** ``/app/home``: one box to ask, what waits for the teacher's review, then ideas from the scheme of work. */
export function ClassHomePage() {
  const home = useClassHome();
  const scope = useRef<HTMLDivElement>(null);
  const leave = useHomeExit(scope);
  if (home.isLoading) {
    return <PageSkeleton className="mx-auto max-w-2xl pt-10" label="Loading your class" />;
  }

  const subtitle = homeSubtitle(home.classLabel, home.term);

  return (
    <HomeLayout scope={scope}>
      <HomeHeading title="What would you like to prepare?">
        {subtitle}
        {home.settingsHref && (
          <>
            {" · "}
            <Link className="text-primary hover:underline" href={home.settingsHref}>
              Change
            </Link>
          </>
        )}
      </HomeHeading>
      <AskBox
        leave={leave}
        materials={home.materials}
        shownWeek={home.shownWeek}
        teachingWeek={home.teachingWeek}
        weeks={home.weeks}
      />
      <WaitingList items={home.waiting} />
      <IdeaList ideas={home.ideas} leave={leave} />
    </HomeLayout>
  );
}
