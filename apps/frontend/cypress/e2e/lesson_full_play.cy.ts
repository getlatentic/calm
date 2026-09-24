/**
 * One lesson, played through in the browser against the real backend, database, worker and
 * model: the teacher approves the class revision note and sends the class test; a student takes
 * the test and the survey; the worker writes that student's personalised note from their
 * answers; the teacher approves it; the student reads it.
 *
 *   CYPRESS_TEACHER_CODE=<teacher code> CYPRESS_STUDENT_CODE=<a code of a student in the
 *   lesson's class> CYPRESS_API_URL=http://localhost:8010 CYPRESS_BASE_URL=http://localhost:3000 \
 *   npx cypress run --spec cypress/e2e/lesson_full_play.cy.ts
 *
 * Needs a Celery worker on the artefacts queue. CYPRESS_EXPERIMENT_ID picks the lesson;
 * otherwise the first one with an accepted plan. Each step skips what is already done, so a
 * rerun continues where the last one stopped.
 */

type Experiment = {
  experiment_id: string;
  plan_version_id: string | null;
  baseline_approved_by: string | null;
};
type Me = {
  role: string;
  teacher_id: string | null;
  student_id: string | null;
};
type ContentItem = {
  id: string;
  level: string;
  student_id: string | null;
  review_status: string;
};
type GenerationStatus = {
  student_id: string;
  status: string;
  error_category?: string | null;
  produced_artefact_id?: string | null;
};

const GENERATION_TIMEOUT_MS = 15 * 60 * 1000;
const POLL_MS = 10 * 1000;

const env = (name: string): string => {
  const value = Cypress.env(name) as string | undefined;
  if (!value) throw new Error(`Set CYPRESS_${name}.`);
  return value;
};
const api = (): string =>
  (Cypress.env("API_URL") as string | undefined) ?? "http://localhost:8010";
const as = (code: string) => ({ "x-teacher-code": code });
const signedInAs = (code: string) => ({
  onBeforeLoad: (win: Window) => win.localStorage.setItem("teacher_code", code),
});

const whoIs = (
  code: string,
  role: "teacher" | "student",
): Cypress.Chainable<Me> =>
  cy
    .request<Me>({ url: `${api()}/auth/me`, headers: as(code) })
    .then(({ body }) => {
      if (body.role !== role)
        throw new Error(
          `That code signs in as "${body.role}", not a ${role}, on ${api()}.`,
        );
      return body;
    });

const theLesson = (): Cypress.Chainable<Experiment> =>
  whoIs(env("TEACHER_CODE"), "teacher").then((me) =>
    cy
      .request<Experiment[]>({
        url: `${api()}/experiments?teacher_id=${encodeURIComponent(me.teacher_id ?? "")}`,
        headers: as(env("TEACHER_CODE")),
      })
      .then(({ body }) => {
        const wanted = Cypress.env("EXPERIMENT_ID") as string | undefined;
        const lesson = body.find((experiment) =>
          wanted
            ? experiment.experiment_id === wanted
            : Boolean(
                experiment.plan_version_id && experiment.baseline_approved_by,
              ),
        );
        if (!lesson?.plan_version_id)
          throw new Error(
            "No lesson with an accepted plan is available to this teacher.",
          );
        return lesson;
      }),
  );

const content = (
  planVersionId: string,
  query: string,
): Cypress.Chainable<ContentItem[]> =>
  cy
    .request<ContentItem[]>({
      url: `${api()}/content?plan_version_id=${encodeURIComponent(planVersionId)}&${query}`,
      headers: as(env("TEACHER_CODE")),
    })
    .its("body");

/** The student's pack once the worker has written it; fails as soon as the job fails. */
const learnersPack = (
  planVersionId: string,
  studentId: string,
  deadline = Date.now() + GENERATION_TIMEOUT_MS,
): Cypress.Chainable<ContentItem> =>
  content(
    planVersionId,
    `type=revision-note&level=learner&student_id=${encodeURIComponent(studentId)}`,
  ).then((packs) => {
    if (packs.length > 0) return cy.wrap(packs[0]);
    return cy
      .request<GenerationStatus[]>({
        url: `${api()}/artefacts/post-class-review-packs/generation-statuses?plan_version_id=${encodeURIComponent(planVersionId)}`,
        headers: as(env("TEACHER_CODE")),
      })
      .then(({ body }) => {
        const job = body.find((row) => row.student_id === studentId);
        if (job?.status === "failed")
          throw new Error(
            `The worker failed the student's pack (${job.error_category ?? "?"}).`,
          );
        if (Date.now() > deadline)
          throw new Error(
            `No pack after ${GENERATION_TIMEOUT_MS / 60000} minutes: job ${job?.status ?? "not queued"}. Is a worker running?`,
          );
        cy.wait(POLL_MS, { log: false });
        return learnersPack(planVersionId, studentId, deadline);
      });
  });

describe("A lesson, played through: class note, class test, a student's note", () => {
  it("the teacher approves the class revision note and sends the class test", () => {
    theLesson().then((lesson) => {
      const planVersionId = lesson.plan_version_id as string;
      cy.intercept("POST", "**/content/*/approvals").as("approve");
      cy.intercept("POST", "**/content").as("create");

      content(planVersionId, "type=revision-note&level=class").then(
        ([classPack]) => {
          if (!classPack)
            throw new Error("The lesson has no class revision note to approve.");
          if (classPack.review_status === "approved") return;
          cy.visit(
            `/research/teacher/content/${classPack.id}`,
            signedInAs(env("TEACHER_CODE")),
          );
          cy.contains("button", /^Approve$/, { timeout: 20000 }).click();
          cy.wait("@approve").its("response.statusCode").should("eq", 201);
        },
      );

      content(planVersionId, "type=class-test").then(([classTest]) => {
        if (classTest?.review_status === "approved") return;
        cy.visit(
          `/research/teacher/experiment-plans/${lesson.experiment_id}`,
          signedInAs(env("TEACHER_CODE")),
        );
        const row = () =>
          cy.contains("li", /a short multiple-choice class test/, {
            timeout: 20000,
          });
        if (!classTest) {
          row().contains("button", "Create it").click();
          cy.wait("@create", { timeout: 180000 })
            .its("response.statusCode")
            .should("eq", 201);
        }
        row().contains("a", "Review it", { timeout: 60000 }).click();
        cy.contains("button", "Approve and send to students", {
          timeout: 20000,
        }).click();
        cy.wait("@approve").its("response.statusCode").should("eq", 201);
        cy.contains("Sent to students").should("be.visible");
      });
    });
  });

  it("the student takes the class test, then the survey", () => {
    theLesson().then((lesson) => {
      const planVersionId = lesson.plan_version_id as string;
      whoIs(env("STUDENT_CODE"), "student").then(() =>
        cy
          .request<{ plan_version_id: string }[]>({
            url: `${api()}/assessments/exit-assessment/submissions`,
            headers: as(env("STUDENT_CODE")),
          })
          .then(({ body }) => {
            if (body.some((row) => row.plan_version_id === planVersionId))
              return;
            cy.intercept("POST", "**/assessments/exit-assessment").as(
              "answers",
            );
            cy.intercept("POST", "**/assessments/exit-assessment/*/survey").as(
              "survey",
            );
            cy.visit(
              `/research/student/exit-assessment?plan_version_id=${encodeURIComponent(planVersionId)}`,
              signedInAs(env("STUDENT_CODE")),
            );
            cy.get("ol > li", { timeout: 20000 }).each(($question) => {
              cy.wrap($question).find('input[type="radio"]').first().check();
            });
            cy.contains("button", "Submit my answers").click();
            cy.wait("@answers").its("response.statusCode").should("eq", 200);
            cy.contains("Your answers are in!").should("be.visible");
            cy.contains("button", "Send my survey").click();
            cy.wait("@survey").its("response.statusCode").should("eq", 200);
          }),
      );
    });
  });

  it("the worker writes the student's note from their answers, and the teacher approves it", () => {
    theLesson().then((lesson) => {
      const planVersionId = lesson.plan_version_id as string;
      whoIs(env("STUDENT_CODE"), "student").then((me) =>
        learnersPack(planVersionId, me.student_id as string).then((pack) => {
          if (pack.review_status === "approved") return;
          cy.intercept(
            "POST",
            `**/post-class-review-packs/${pack.id}/approve`,
          ).as("approve");
          cy.visit(
            "/research/teacher/pack-reviews",
            signedInAs(env("TEACHER_CODE")),
          );
          cy.get(`a[href="/research/teacher/pack-reviews/${pack.id}"]`, {
            timeout: 20000,
          }).click();
          cy.contains("button", "Approve for student", {
            timeout: 20000,
          }).click();
          cy.wait("@approve").its("response.statusCode").should("eq", 200);
          cy.contains("Approved ✓").should("be.visible");
        }),
      );
    });
  });

  it("the student reads the note written for them", () => {
    theLesson().then((lesson) => {
      cy.visit(
        `/research/student/lesson/${lesson.plan_version_id as string}`,
        signedInAs(env("STUDENT_CODE")),
      );
      cy.contains("a", "Read your revision note", { timeout: 20000 }).click();
      cy.location("search").should("contain", "artefact_id=");
      cy.get("h1", { timeout: 20000 }).should("be.visible");
      cy.contains("couldn’t load your revision note").should("not.exist");
    });
  });
});
