/**
 * Materials, end to end in the browser: a teacher creates, revises and approves a
 * lesson-note draft, and creates and sends the class test, on a lesson whose plan is
 * accepted. Real backend, real database, real model calls (about five).
 *
 *   CYPRESS_TEACHER_CODE=<code> CYPRESS_API_URL=http://localhost:8010 \
 *   CYPRESS_BASE_URL=http://localhost:3000 npx cypress run --spec cypress/e2e/materials_flow.cy.ts
 *
 * CYPRESS_EXPERIMENT_ID picks the lesson; otherwise the first one with an accepted plan.
 */

type Experiment = {
  experiment_id: string;
  plan_version_id: string | null;
  baseline_approved_by: string | null;
};

const code = (): string => {
  const value = Cypress.env("TEACHER_CODE") as string | undefined;
  if (!value)
    throw new Error("Set CYPRESS_TEACHER_CODE to a teacher's access code.");
  return value;
};
const api = (): string =>
  (Cypress.env("API_URL") as string | undefined) ?? "http://localhost:8010";

const signedIn = {
  onBeforeLoad: (win: Window) =>
    win.localStorage.setItem("teacher_code", code()),
};

/** The lessons assigned to the signed-in teacher, as their "Lessons to prepare" page lists them. */
const lessonWithAcceptedPlan = (): Cypress.Chainable<Experiment> =>
  cy
    .request<{ role: string; teacher_id: string | null }>({
      url: `${api()}/auth/me`,
      headers: { "x-teacher-code": code() },
    })
    .then(({ body: me }) => {
      if (me.role !== "teacher" || !me.teacher_id)
        throw new Error(
          `CYPRESS_TEACHER_CODE signs in as "${me.role}", not a teacher: use a teacher's access code on ${api()}.`,
        );
      return cy.request<Experiment[]>({
        url: `${api()}/experiments?teacher_id=${encodeURIComponent(me.teacher_id)}`,
        headers: { "x-teacher-code": code() },
      });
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
      if (!lesson)
        throw new Error(
          "No lesson with an accepted plan is available to this teacher.",
        );
      return lesson;
    });

const materialRow = (name: RegExp) => cy.contains("li", name);

describe("Materials: create, revise, approve and send", () => {
  beforeEach(() => {
    cy.intercept("GET", "**/materials/types").as("types");
    cy.intercept("GET", "**/materials?plan_version_id=*").as("lessonMaterials");
    cy.intercept("POST", "**/materials").as("create");
    cy.intercept("POST", "**/materials/*/revisions").as("revise");
    cy.intercept("POST", "**/materials/*/approvals").as("approve");
  });

  it("lists every material type with its spec on the lesson page", () => {
    lessonWithAcceptedPlan().then((lesson) => {
      cy.visit(
        `/research/teacher/experiment-plans/${lesson.experiment_id}`,
        signedIn,
      );
      cy.wait("@types").its("response.statusCode").should("eq", 200);
      cy.contains("Materials for this lesson").should("be.visible");
      cy.contains("one section of a take-home revision pack");
      cy.contains("a short multiple-choice class test");
      cy.contains("one part of a lesson note");
      cy.contains("What this material must do (spec revision").should("exist");
    });
  });

  it("creates a lesson-note draft, revises it, and approves the revised version", () => {
    lessonWithAcceptedPlan().then((lesson) => {
      cy.visit(
        `/research/teacher/experiment-plans/${lesson.experiment_id}`,
        signedIn,
      );
      cy.wait("@lessonMaterials");
      materialRow(/one part of a lesson note/).then(($row) => {
        if ($row.text().includes("Create it")) {
          cy.wrap($row).contains("button", "Create it").click();
          cy.wait("@create", { timeout: 180000 })
            .its("response.statusCode")
            .should("eq", 201);
        }
      });
      materialRow(/one part of a lesson note/)
        .contains("a", "Review it", { timeout: 180000 })
        .click();

      cy.contains("Lesson-note draft", { timeout: 20000 }).should("be.visible");
      cy.get("#material-feedback").type(
        "Add one more worked example to the first step.",
      );
      cy.contains("button", "Send revision").click();
      cy.wait("@revise", { timeout: 180000 })
        .its("response.statusCode")
        .should("eq", 201);
      cy.contains("Revision 1:").should("be.visible");

      cy.contains("button", /^Approve$/).click();
      cy.wait("@approve").its("response.statusCode").should("eq", 201);
      cy.contains("Approved").should("be.visible");
      cy.contains(/Approved version \d+/).should("be.visible");
    });
  });

  it("creates the class test and sends it to students, after which it cannot be revised", () => {
    lessonWithAcceptedPlan().then((lesson) => {
      cy.visit(
        `/research/teacher/experiment-plans/${lesson.experiment_id}`,
        signedIn,
      );
      cy.wait("@lessonMaterials");
      materialRow(/a short multiple-choice class test/).then(($row) => {
        if ($row.text().includes("Create it")) {
          cy.wrap($row).contains("button", "Create it").click();
          cy.wait("@create", { timeout: 180000 })
            .its("response.statusCode")
            .should("eq", 201);
        }
      });
      materialRow(/a short multiple-choice class test/)
        .contains("a", "Review it", { timeout: 60000 })
        .click();

      cy.contains("Class test", { timeout: 20000 }).should("be.visible");
      cy.get("body").then(($body) => {
        if ($body.text().includes("Sent to students")) return;
        cy.contains("button", "Approve and send to students").click();
        cy.wait("@approve").its("response.statusCode").should("eq", 201);
      });
      cy.contains("Sent to students").should("be.visible");
      cy.contains("it can no longer be revised").should("be.visible");
      cy.get("#material-feedback").should("not.exist");
    });
  });
});
