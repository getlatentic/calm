import type { ReactNode } from "react";

import { assertNever } from "@/shared/lib/assertNever";
import { Section } from "@/shared/components/site/Section";
import { Link } from "@/shared/router";

import { useStudyStories } from "../hooks/useStudyStories";
import type { StudyStory } from "../types";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";

import { CardGrid, ErrorNote, LinkedCard, MutedNote } from "./StudyParts";

function place(story: StudyStory): string {
  return [story.term, story.week != null ? `Week ${story.week}` : null]
    .filter(Boolean)
    .join(" · ");
}

function StoryLink({ experimentId, children }: { experimentId: string; children: ReactNode }) {
  return (
    <Link href={`/study/stories/${experimentId}`} className="group block h-full no-underline">
      {children}
    </Link>
  );
}

function StoryPlace({ children }: { children: ReactNode }) {
  return <span className="block text-xs text-muted-foreground">{children}</span>;
}

function StoryTitle({ children }: { children: ReactNode }) {
  return <span className="mt-1 block font-semibold text-foreground">{children}</span>;
}

function StoryCard({ story }: { story: StudyStory }) {
  return (
    <StoryLink experimentId={story.experiment_id}>
      <LinkedCard>
        <StoryPlace>{place(story)}</StoryPlace>
        <StoryTitle>{story.lesson_title}</StoryTitle>
      </LinkedCard>
    </StoryLink>
  );
}

function Stories() {
  const view = useStudyStories();
  switch (view.kind) {
    case "loading":
      return <ContentSkeleton label="Loading" />;
    case "error":
      return <ErrorNote>The stories didn&apos;t load. Refresh to try again.</ErrorNote>;
    case "empty":
      return <MutedNote>No stories are published yet.</MutedNote>;
    case "list":
      return (
        <CardGrid columns={3}>
          {view.stories.map((story) => (
            <li key={story.experiment_id}>
              <StoryCard story={story} />
            </li>
          ))}
        </CardGrid>
      );
    default:
      return assertNever(view);
  }
}

export function StoryList() {
  return (
    <Section id="stories" title="Lesson stories">
      <Stories />
    </Section>
  );
}
