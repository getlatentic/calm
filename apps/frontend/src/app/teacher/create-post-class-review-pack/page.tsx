"use client";

import Link from "next/link";

export default function TeacherCreateReviewPackIndexPage() {
  return (
    <main className="page">
      <section className="panel animate-fade-up">
        <div className="panel__title">
          <h2>Review Packs</h2>
          <span>Start from a compiled lesson preview to create them.</span>
        </div>
        <div className="flex flex-col gap-3">
          <p className="text-sm text-[color:var(--muted)]">
            Choose a lesson to create review packs for your learners.
          </p>
          <Link className="btn btn--primary w-fit" href="/teacher/lesson-preview">
            Go to Lesson Preview
          </Link>
        </div>
      </section>
    </main>
  );
}
