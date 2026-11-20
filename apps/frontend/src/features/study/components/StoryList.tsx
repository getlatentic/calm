import { Section } from "@/shared/components/site/Section";
import { Link } from "@/shared/router";

import { useStudyStories } from "../hooks/useStudyStories";
import type { StudyStory } from "../types";
import { Card, CardContent } from "@/shared/components/ui/card";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";

function place(story: StudyStory): string {
  return [story.term, story.week != null ? `Week ${story.week}` : null]
    .filter(Boolean)
    .join(" · ");
}

function StoryCard({ story }: { story: StudyStory }) {
  return (
    <Link
      href={`/study/stories/${story.experiment_id}`}
      className="group block h-full no-underline"
    >
      <Card
    size="sm"
    className="h-full transition-colors group-hover:border-primary"
  ><CardContent>
        <span className="block text-xs text-muted-foreground">{place(story)}</span>
        <span className="mt-1 block font-semibold text-foreground">
          {story.lesson_title}
        </span>
      </CardContent></Card>
    </Link>
  );
}

function Stories() {
  const view = useStudyStories();
  switch (view.kind) {
    case "loading":
      return <ContentSkeleton label="Loading" />;
    case "error":
      return (
        <p className="text-sm text-destructive">
          The stories didn&apos;t load. Refresh to try again.
        </p>
      );
    case "empty":
      return (
        <p className="text-sm text-muted-foreground">No stories are published yet.</p>
      );
    case "list":
      return (
        <ul className="grid gap-4 md:grid-cols-3">
          {view.stories.map((story) => (
            <li key={story.experiment_id}>
              <StoryCard story={story} />
            </li>
          ))}
        </ul>
      );
  }
}

export function StoryList() {
  return (
    <Section id="stories" title="Lesson stories">
      <Stories />
    </Section>
  );
}
