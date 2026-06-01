/**
 * Pure async fetchers for the student capture flow (no hooks, no JSX).
 *
 * Loads the lesson context from a rendered study-pack artefact and submits the
 * student's diagnostic + survey as an exit-ticket submission.
 */

import { apiFetch } from "@/shared/api/client";
import type {
  CaptureLessonContext,
  ExitTicketSubmissionRequest,
  ExitTicketSubmissionResponse,
} from "@/features/student/types/capture";

type ManifestObjective = {
  lesson_objective_id?: string;
  objective_text?: string;
  curriculum_objective_text?: string;
};

type PackManifest = {
  artefact_id: string;
  plan_version_id: string;
  subject?: string | null;
  subtopic?: string | null;
  lesson_plan_objectives?: ManifestObjective[];
};

type PackResponse = {
  artefact_id: string;
  plan_version_id: string;
  manifest: PackManifest;
};

/** Load the lesson context a capture page needs from a rendered study-pack artefact. */
export async function fetchCaptureLessonContext(
  artefactId: string
): Promise<CaptureLessonContext> {
  const response = await apiFetch<PackResponse>(
    `/artefacts/post-class-review-packs/${artefactId}`
  );
  const manifest = response.manifest;
  const objectives = (manifest.lesson_plan_objectives ?? [])
    .filter((objective) => objective.lesson_objective_id)
    .map((objective) => ({
      lessonObjectiveId: String(objective.lesson_objective_id),
      objectiveText: String(
        objective.objective_text ?? objective.curriculum_objective_text ?? ""
      ),
    }));
  return {
    artefactId: response.artefact_id,
    planVersionId: response.plan_version_id ?? manifest.plan_version_id,
    subject: manifest.subject ?? null,
    subtopic: manifest.subtopic ?? null,
    objectives,
  };
}

/** Submit a student's diagnostic + survey as an exit-ticket submission. */
export async function submitExitTicket(
  request: ExitTicketSubmissionRequest
): Promise<ExitTicketSubmissionResponse> {
  return apiFetch<ExitTicketSubmissionResponse>("/assessments/exit-ticket-submissions", {
    method: "POST",
    body: JSON.stringify(request),
  });
}
