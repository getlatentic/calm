"use client";

import { RoleTile } from "@/features/home/components/RoleTile";
import {
  APPLICATION_ROLES,
  RESEARCH_ROLES,
  RoleTileConfig,
} from "@/features/home/lib/roles";

const RoleSection = ({
  eyebrow,
  title,
  description,
  tiles,
}: {
  eyebrow: string;
  title: string;
  description: string;
  tiles: RoleTileConfig[];
}) => (
  <section className="space-y-4">
    <div className="space-y-1">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-(--accent-deep)">
        {eyebrow}
      </p>
      <h2 className="text-xl font-semibold text-(--ink)">{title}</h2>
      <p className="text-sm text-(--muted)">{description}</p>
    </div>
    <div className="grid gap-5 sm:grid-cols-2">
      {tiles.map((tile) => (
        <RoleTile key={tile.role} tile={tile} />
      ))}
    </div>
  </section>
);

/**
 * Landing page: split into the two worlds of Plan-to-Tutor — the live classroom
 * Application (student, teacher) and the Research study (researcher, rater) — so
 * each role enters through the right door.
 */
export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-linear-to-b from-transparent to-white/50 p-6">
      <div className="w-full max-w-4xl space-y-12 py-12 animate-fade-up">
        <header className="space-y-3 text-center">
          <h1 className="text-4xl font-display font-bold tracking-tight text-(--ink) md:text-5xl">
            Plan-to-Tutor
          </h1>
          <p className="text-lg text-(--muted)">
            Lesson-plan-driven, personalised review study packs — choose your door.
          </p>
        </header>

        <RoleSection
          eyebrow="Application"
          title="Classroom"
          description="The live product teachers and students use day to day."
          tiles={APPLICATION_ROLES}
        />

        <RoleSection
          eyebrow="Research"
          title="Study"
          description="Configure and run the experiment, then evaluate and replay the results."
          tiles={RESEARCH_ROLES}
        />
      </div>
    </main>
  );
}
