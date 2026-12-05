import { expect, it } from "vitest";

import type { StudyLearnerResult } from "../api/studyResults";

import {
  learnerLabel,
  learnerOptions,
  standInRequests,
  studyLearnerLabel,
  studyOptions,
  suggestStandIns,
} from "./standIns";

const study = (id: string, band: StudyLearnerResult["band"]) =>
  ({ student_id: id, full_name: id, band }) as StudyLearnerResult;
const learner = (id: string, name: string, answered = false) => ({
  student_id: id,
  full_name: name,
  answered,
});

it("pairs the learners who have not answered with one study learner from each band", () => {
  const pairs = suggestStandIns(
    [
      learner("S3", "Student Three"),
      learner("S1", "Student One"),
      learner("S2", "Student Two"),
      learner("S9", "Ada", true),
    ],
    [study("a", "remediate"), study("b", "reinforce"), study("c", "extend"), study("d", "extend")],
  );

  expect(pairs).toEqual([
    { studentId: "S1", studyStudentId: "c" },
    { studentId: "S3", studyStudentId: "b" },
    { studentId: "S2", studyStudentId: "a" },
  ]);
});

it("suggests nothing when every learner has answered", () => {
  expect(suggestStandIns([learner("S1", "One", true)], [study("a", "extend")])).toEqual([]);
});

const ONE_STUDY = [
  { student_id: "st1", full_name: "Study One", band: "extend", correct: 3, out_of: 4 },
] as unknown as StudyLearnerResult[];

it("lists class learners by name", () => {
  expect(learnerOptions([{ student_id: "S-1", full_name: "Ada" }])).toEqual([{ value: "S-1", label: "Ada" }]);
});

it("lists study learners with their band and score", () => {
  expect(studyOptions(ONE_STUDY)).toEqual([{ value: "st1", label: "Study One · Ready for extension · 3 of 4" }]);
});

it("counts pairs from one", () => {
  expect(learnerLabel(0)).toBe("Learner 1");
  expect(studyLearnerLabel(2)).toBe("Study learner 3");
});

it("names each pair as the server does", () => {
  expect(standInRequests([{ student: "S-1", study: "st1" }])).toEqual([{ student_id: "S-1", study_student_id: "st1" }]);
});
