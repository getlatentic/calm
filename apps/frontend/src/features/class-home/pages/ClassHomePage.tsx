import { PageSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { useAuthMe } from "@/shared/hooks/useAuthMe";
import { Link } from "@/shared/router";

import { AskBox } from "../components/AskBox";
import { IdeaList } from "../components/IdeaList";
import { WaitingList } from "../components/WaitingList";
import { useClassHome } from "../hooks/useClassHome";

const firstName = (fullName: string | null | undefined) => fullName?.trim().split(/\s+/)[0] ?? null;

/** ``/app/home``: what to make for the open class, then what waits for the teacher. */
export function ClassHomePage() {
  const { data: actor } = useAuthMe();
  const home = useClassHome();
  if (home.isLoading) return <PageSkeleton label="Loading your class" className="mx-auto max-w-2xl pt-10" />;
  const name = firstName(actor?.full_name);

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 pt-6 sm:pt-14">
      <header className="flex flex-col gap-1.5 sm:items-center sm:text-center">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          {name ? `What shall we make, ${name}?` : "What shall we make?"}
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
        planned={home.planned}
      />
      <IdeaList ideas={home.ideas} />
      <WaitingList items={home.waiting} />
    </main>
  );
}
