/**
 * Content, end to end in the browser: a teacher creates, revises and approves a
 * lesson note, and creates and sends the class test, on a lesson whose plan is
 * accepted. Real backend, real database, real model calls (about five).
 *
 *   CYPRESS_TEACHER_CODE=<code> CYPRESS_API_URL=http://localhost:8010 \
 *   CYPRESS_BASE_URL=http://localhost:3000 npx cypress run --spec cypress/e2e/content_flow.cy.ts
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

const contentRow = (name: RegExp) => cy.contains("li", name);

describe("Content: create, revise, approve and send", () => {
  beforeEach(() => {
    cy.intercept("GET", "**/content/types").as("types");
    cy.intercept("GET", "**/content?plan_version_id=*").as("lessonContent");
    cy.intercept("POST", "**/content").as("create");
    cy.intercept("POST", "**/content/*/revisions").as("revise");
    cy.intercept("POST", "**/content/*/approvals").as("approve");
  });

  it("lists every content type with its spec on the lesson page", () => {
    lessonWithAcceptedPlan().then((lesson) => {
      cy.visit(
        `/research/teacher/experiment-plans/${lesson.experiment_id}`,
        signedIn,
      );
      cy.wait("@types").its("response.statusCode").should("eq", 200);
      cy.contains("Teaching content").should("be.visible");
      cy.contains("Learning materials").should("be.visible");
      cy.contains("one section of a take-home revision pack");
      cy.contains("a short multiple-choice class test");
      cy.contains("the lesson note for one step");
      cy.contains("What it must do (spec revision").should("exist");
    });
  });

  it("drafts a lesson note, revises it, and approves the revised version", () => {
    lessonWithAcceptedPlan().then((lesson) => {
      cy.visit(
        `/research/teacher/experiment-plans/${lesson.experiment_id}`,
        signedIn,
      );
      cy.wait("@lessonContent");
      contentRow(/the lesson note for one step/).then(($row) => {
        if ($row.text().includes("Create it")) {
          cy.wrap($row).contains("button", "Create it").click();
          cy.wait("@create", { timeout: 180000 })
            .its("response.statusCode")
            .should("eq", 201);
        }
      });
      contentRow(/the lesson note for one step/)
        .contains("a", "Review it", { timeout: 180000 })
        .click();

      cy.contains("Lesson note", { timeout: 20000 }).should("be.visible");
      cy.get("#content-feedback").type(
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
      cy.wait("@lessonContent");
      contentRow(/a short multiple-choice class test/).then(($row) => {
        if ($row.text().includes("Create it")) {
          cy.wrap($row).contains("button", "Create it").click();
          cy.wait("@create", { timeout: 180000 })
            .its("response.statusCode")
            .should("eq", 201);
        }
      });
      contentRow(/a short multiple-choice class test/)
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
      cy.get("#content-feedback").should("not.exist");
    });
  });
});
