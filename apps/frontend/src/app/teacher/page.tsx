"use client";

import Link from "next/link";
import { Card } from "@/shared/components/ui/Card";
import { Button } from "@/shared/components/ui/Button";

export default function TeacherHomePage() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-6 bg-linear-to-b from-transparent to-white/50">
      <div className="w-full max-w-4xl animate-fade-up">
        <Card className="p-12 md:p-16 border-2 border-transparent bg-white/80 shadow-2xl shadow-orange-500/5 backdrop-blur-sm">
          <div className="space-y-8">
            <div className="inline-flex items-center rounded-full bg-orange-100 px-3 py-1 text-xs font-medium text-orange-800">
              Teacher workspace
            </div>

            <div className="space-y-4 max-w-2xl">
              <h1 className="text-4xl md:text-5xl font-display font-bold tracking-tight text-(--ink)">
                Plan, approve, and personalize lessons.
              </h1>
              <p className="text-lg text-(--muted) leading-relaxed">
                Start with a lesson plan, compile a pack, then generate
                student-specific packs.
              </p>
            </div>

            <div className="flex flex-wrap gap-4 pt-4">
              <Link href="/teacher/lesson-plan">
                <Button size="lg" className="text-lg px-8 h-12">
                  Open Lesson Plan
                </Button>
              </Link>
              <Link href="/teacher/lesson-preview">
                <Button
                  variant="secondary"
                  size="lg"
                  className="text-lg px-8 h-12 bg-white border border-(--line) hover:border-(--accent-soft)"
                >
                  Open Lesson Preview
                </Button>
              </Link>
              <Link href="/teacher/learners">
                <Button
                  variant="secondary"
                  size="lg"
                  className="text-lg px-8 h-12 bg-white border border-(--line) hover:border-(--accent-soft)"
                >
                  Manage Learners
                </Button>
              </Link>
              <Link href="/teacher/pack-reviews">
                <Button
                  variant="secondary"
                  size="lg"
                  className="text-lg px-8 h-12 bg-white border border-(--line) hover:border-(--accent-soft)"
                >
                  Review Student Packs
                </Button>
              </Link>
              <Link href="/teacher/to-do">
                <Button
                  variant="secondary"
                  size="lg"
                  className="text-lg px-8 h-12 bg-white border border-(--line) hover:border-(--accent-soft)"
                >
                  Lessons To Create
                </Button>
              </Link>
            </div>
          </div>
        </Card>
      </div>
    </main>
  );
}
