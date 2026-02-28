"use client";

import Link from "next/link";

export default function TeacherCreatePersonalizationIndexPage() {
  return (
    <main className="page">
      <section className="panel animate-fade-up">
        <div className="panel__title">
          <h2>Personalization</h2>
          <span>Start from a compiled lesson preview to personalize it.</span>
        </div>
        <div className="flex flex-col gap-3">
          <p className="text-sm text-[color:var(--muted)]">
            Choose a lesson to personalize for your students.
          </p>
          <Link className="btn btn--primary w-fit" href="/teacher/lesson-preview">
            Go to Lesson Preview
          </Link>
        </div>
      </section>
    </main>
  );
}
