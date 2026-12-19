import { type ReactNode, useRef } from "react";

import { PageSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { Link } from "@/shared/router";

import { AskBox } from "../components/AskBox";
import { HomeHeading, HomeLayout } from "../components/HomeParts";
import { IdeaList } from "../components/IdeaList";
import { RecentChatList } from "../components/RecentChatList";
import { WaitingList } from "../components/WaitingList";
import { useClassHome } from "../hooks/useClassHome";
import { useRecentChats } from "../hooks/useRecentChats";
import { homeSubtitle } from "../lib/homeHeading";
import { useHomeExit } from "../motion/useHomeExit";

const LOADING = <PageSkeleton className="mx-auto max-w-2xl pt-10" label="Loading your class" />;

/**
 * ``/app/chat``: one box to ask, the chats she has had lately, what waits for the teacher's review, then ideas from the scheme of
 * work. ``loading`` stands in until the class is known.
 */
const HOME_CHATS = 5;

export function ClassHomePage({ loading = LOADING }: { loading?: ReactNode }) {
  const home = useClassHome();
  const recentChats = useRecentChats(HOME_CHATS);
  const scope = useRef<HTMLDivElement>(null);
  const leave = useHomeExit(scope);
  if (home.isLoading) {
    return <>{loading}</>;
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
        focus={{
          shownLesson: home.shownLesson,
          shownWeek: home.shownWeek,
          teachingWeek: home.teachingWeek,
          weeks: home.weeks,
        }}
        leave={leave}
        materials={home.materials}
      />
      <RecentChatList rows={recentChats} />
      <WaitingList items={home.waiting} />
      <IdeaList ideas={home.ideas} leave={leave} />
    </HomeLayout>
  );
}
