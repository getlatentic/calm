import { defineConfig } from "cypress";

import { seedCodes } from "./tests/seed-codes";

const codes = seedCodes();

export default defineConfig({
  e2e: {
    baseUrl: "http://localhost:3000",
    supportFile: false,
    defaultCommandTimeout: 15000,
    video: false,
    // The local seed's codes; CYPRESS_TEACHER_CODE and the rest override them for another stack.
    env: {
      TEACHER_CODE: codes["teacher-1"],
      RESEARCHER_CODE: codes.researcher,
      RATER_CODE: codes["rater-1"],
      STUDENT_CODES: ["student-1", "student-2", "student-3"].map((name) => codes[name]).join(","),
    },
  },
});
