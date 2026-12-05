import {
  CompactLearnerTrait,
  formatMasteredSection,
  getLearnerSummary,
  misconceptionText,
} from "../services/raterPresentation";
import { H2PacketDetail } from "../types";
import { H2Section } from "./h2Progress";

export const learnerProfileText = (
  detail: H2PacketDetail,
  traits: CompactLearnerTrait[]
): string => {
  const summary = getLearnerSummary(detail.focal_learner);
  const traitText = traits.map((trait) => `${trait.key}: ${trait.value}`).join(" · ");
  return traitText ? `${summary} · ${traitText}` : summary;
};

export const objectiveText = (detail: H2PacketDetail, section: H2Section): string =>
  detail.objectives.find(
    (objective) => objective.lesson_objective_id === section.lesson_objective_id
  )?.objective_text ??
  section.objective_text ??
  "Objective unavailable";

export const objectiveMisconception = (detail: H2PacketDetail, section: H2Section) =>
  misconceptionText(
    detail.focal_learner.objective_states?.find(
      (state) => state.lesson_objective_id === section.lesson_objective_id
    )
  );

export const firstMasteredSection = (detail: H2PacketDetail): null | string => {
  const first = detail.focal_learner.mastered_sections.at(0);
  return first ? formatMasteredSection(first) : null;
};
