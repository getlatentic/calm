import { Link } from "@/shared/router";

export function BackToLessonPreparation({ experimentId }: { experimentId: string }) {
  return (
    <Link
      className="text-sm font-semibold text-primary hover:underline"
      href={`/app/experiment-plans/${experimentId}`}
    >
      ← Back to lesson preparation
    </Link>
  );
}
