import { Section } from "@/shared/components/site/Section";
import { Link } from "@/shared/router";

import { useStudyStories } from "../hooks/useStudyStories";
import type { StudyStory } from "../types";
import { Card } from "@/shared/components/ui/card";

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
        className="h-full transition-colors group-hover:border-(--accent)"
      >
        <span className="block text-xs text-(--ink-2)">{place(story)}</span>
        <span className="mt-1 block font-semibold text-(--ink)">
          {story.lesson_title}
        </span>
      </Card>
    </Link>
  );
}

function Stories() {
  const view = useStudyStories();
  switch (view.kind) {
    case "loading":
      return <p className="text-sm text-(--ink-2)">Loading…</p>;
    case "error":
      return (
        <p className="text-sm text-(--danger-ink)">
          The stories didn&apos;t load. Refresh to try again.
        </p>
      );
    case "empty":
      return (
        <p className="text-sm text-(--ink-2)">No stories are published yet.</p>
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
