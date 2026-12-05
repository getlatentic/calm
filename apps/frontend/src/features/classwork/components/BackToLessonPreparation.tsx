import { Link } from "@/shared/router";

export function BackToLessonPreparation({ experimentId }: { experimentId: string }) {
  return (
    <Link
      href={`/app/experiment-plans/${experimentId}`}
      className="text-sm font-semibold text-primary hover:underline"
    >
      ← Back to lesson preparation
    </Link>
  );
}
