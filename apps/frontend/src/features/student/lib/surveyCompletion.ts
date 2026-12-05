import type { SurveyScale } from "@/features/student/api/exitAssessment";

type Answered = {
  session: { affect: null | SurveyScale; interest: null | SurveyScale; };
  survey: {
    confidence: null | SurveyScale;
    perceived_difficulty: null | SurveyScale;
  }[];
};

/** True once the student has chosen an answer to every survey question. */
export const isSurveyComplete = ({ survey, session }: Answered): boolean =>
  survey.every(
    (row) => row.confidence !== null && row.perceived_difficulty !== null,
  ) &&
  session.interest !== null &&
  session.affect !== null;
