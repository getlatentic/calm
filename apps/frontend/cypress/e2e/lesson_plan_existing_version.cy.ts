describe("Lesson Plan Existing Version Preview", () => {
  const AUTH_CODE = "uncle-tosin";

  function ensureTeacherSession() {
    cy.visit("/teacher/lesson-plan");
    cy.url({ timeout: 10000 }).then((currentUrl) => {
      if (currentUrl.includes("/login")) {
        cy.get('input[id="code"]', { timeout: 10000 }).should("be.visible").type(AUTH_CODE);
        cy.get('button[type="submit"]').click();
        cy.url({ timeout: 10000 }).should("include", "/teacher/lesson-plan");
      }
    });
  }

  beforeEach(() => {
    cy.intercept("GET", "**/artefacts/lesson-plans*").as("getPlans");
    cy.intercept("GET", "**/artefacts/lesson-plans/**").as("getPlanById");
  });

  it("opens an existing stored lesson plan and renders the generated preview", () => {
    ensureTeacherSession();
    cy.wait("@getPlans", { timeout: 20000 });

    cy.contains("Millions", { timeout: 10000 }).click();
    cy.contains("Millions and billions", { timeout: 10000 }).click();

    cy.contains("Existing Lesson Plan Versions", { timeout: 15000 }).should("be.visible");
    cy.contains("button", "Open", { timeout: 10000 }).first().click();

    cy.wait("@getPlanById", { timeout: 20000 })
      .its("response.statusCode")
      .should("eq", 200);

    cy.url({ timeout: 15000 }).should("match", /\/teacher\/lesson-plan\/.+/);
    cy.contains("Generated Plan", { timeout: 20000 }).should("be.visible");
    cy.contains("Opening the World of Large Numbers", { timeout: 20000 }).should("be.visible");
    cy.contains("Generated content will appear here", { timeout: 20000 }).should("not.exist");
  });
});
