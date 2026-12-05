import type { LearnerAnswer } from "../api/studyResults";

/** What one answer row says: whether it was right, what was given, and the help beneath a wrong one. */
export function answerFacts(answer: LearnerAnswer) {
  return {
    verdict: answer.correct ? "Right: " : "Wrong: ",
    given: answer.student_answer || "No answer kept",
    showsCorrection: !answer.correct,
  };
}
