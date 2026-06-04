"use client";

import { useRouter } from "next/navigation";
import { Card } from "@/shared/components/ui/Card";

const RoleTile = ({
  role,
  onSelect,
}: {
  role: "teacher" | "student" | "rater";
  onSelect: () => void;
}) => {
  const isTeacher = role === "teacher";
  const isRater = role === "rater";
  const title = isTeacher ? "Teacher" : isRater ? "Rater" : "Student";
  const desc = isTeacher
    ? "Build lesson plans, generate packs, and manage your class roster."
    : isRater
    ? "Review blinded H1 and H2 packets with the right rubric for each study lane."
    : "Access classwork and take-home review packs assigned to you.";

  return (
    <div
      onClick={onSelect}
      className="relative cursor-pointer group transition-all duration-300 hover:scale-[1.01]"
    >
      <Card className="h-full border-2 p-8 flex flex-col items-center justify-center text-center gap-4 transition-all border-transparent bg-(--surface) hover:bg-white hover:border-(--line)">
        <div className="w-16 h-16 rounded-2xl flex items-center justify-center mb-2 transition-colors bg-(--accent-soft) text-(--accent-deep) group-hover:bg-(--accent) group-hover:text-white">
          {isTeacher ? (
            <svg
              className="w-8 h-8"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
              />
            </svg>
          ) : isRater ? (
            <svg
              className="w-8 h-8"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 12h6m-6 4h6M7 4h10a2 2 0 012 2v12a2 2 0 01-2 2H7a2 2 0 01-2-2V6a2 2 0 012-2z"
              />
            </svg>
          ) : (
            <svg
              className="w-8 h-8"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 14l9-5-9-5-9 5 9 5z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z"
              />
            </svg>
          )}
        </div>

        <div className="space-y-2">
          <h3 className="text-xl font-display font-semibold text-(--ink)">
            {title}
          </h3>
          <p className="text-sm text-(--muted) leading-relaxed max-w-[240px] mx-auto">
            {desc}
          </p>
        </div>
      </Card>
    </div>
  );
};

export default function HomePage() {
  const router = useRouter();

  const handleSelect = (role: "teacher" | "student" | "rater") => {
    router.push(`/${role}`);
  };

  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-6 bg-linear-to-b from-transparent to-white/50">
      <div className="w-full max-w-4xl space-y-10 animate-fade-up">
        <div className="text-center space-y-4">
          <h1 className="text-4xl md:text-5xl font-display font-bold tracking-tight text-(--ink)">
            Select your role
          </h1>
          <p className="text-lg text-(--muted)">
            Choose how you want to use Plan-to-Tutor.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-3 max-w-5xl mx-auto">
          <RoleTile role="teacher" onSelect={() => handleSelect("teacher")} />
          <RoleTile role="student" onSelect={() => handleSelect("student")} />
          <RoleTile role="rater" onSelect={() => handleSelect("rater")} />
        </div>

        <p className="text-center text-xs text-(--muted) opacity-60">
          You can switch roles later in settings.
        </p>
      </div>
    </main>
  );
}
