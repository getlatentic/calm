import { ArrowUpRightIcon } from "lucide-react";

import { StudyFigures } from "@/features/study/components/StudyFigures";
import { OPEN_DATA_URL } from "@/shared/brand/brand";
import { Section } from "@/shared/components/site/Section";
import { Link } from "@/shared/router";

export function StudyTeaser() {
  return (
    <Section
      title="Studied in a Nigerian JSS1 class"
      lede="Six Mathematics lessons were taught, and four expert raters scored the revision notes. The methods and data are open."
    >
      <StudyFigures />
      <div className="mt-8 flex flex-wrap gap-3">
        <Link
          href="/study"
          className="inline-flex h-11 items-center rounded-md bg-(--accent) px-5 text-[15px] font-semibold text-white no-underline hover:bg-(--accent-bright)"
        >
          Read the study
        </Link>
        <a
          href={OPEN_DATA_URL}
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-11 items-center gap-1.5 rounded-md border border-(--line-2) bg-(--surface) px-5 text-[15px] font-semibold text-(--ink) no-underline hover:bg-(--sunken)"
        >
          Open data
          <ArrowUpRightIcon aria-hidden="true" className="size-4" />
        </a>
      </div>
    </Section>
  );
}
