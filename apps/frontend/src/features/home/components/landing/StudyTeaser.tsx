import { StudyFigures } from "@/features/study/components/StudyFigures";
import { Section } from "@/shared/components/site/Section";
import { Link } from "@/shared/router";

export function StudyTeaser() {
  return (
    <Section title="Built and tested in a Nigerian classroom">
      <StudyFigures />
      <Link
        href="/study"
        className="mt-8 inline-flex text-sm font-semibold text-(--accent-deep) underline underline-offset-4"
      >
        Explore the study
      </Link>
    </Section>
  );
}
