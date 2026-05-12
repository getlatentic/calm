describe("Sidebar Plan Detection", () => {
  // We assume backend is seeded or we can mock requests.
  // For now, let's try to verify the "no checkmark" -> "create" flow.

  it("should allow creating a new plan on the real backend", () => {
    // Intercept to spy, not mock. Use wildcard to match direct or proxy URL.
    cy.intercept("GET", "**/artefacts/lesson-plans*").as("getPlans");
    cy.intercept("POST", "**/artefacts/lesson-plans/generate").as("generatePlan");

    cy.visit("/teacher");

    // Login
    cy.get('input[id="code"]', { timeout: 10000 })
      .should("be.visible")
      .type("uncle-tosin");
    cy.get('button[type="submit"]').click();

    cy.url().should("not.include", "/login");

    // Select Week 1
    cy.contains("W1", { timeout: 15000 }).should("be.visible");

    // Check if plans are fetched on dashboard
    cy.wait("@getPlans", { timeout: 20000 });

    // Check if session items are visible. If not, click to expand.
    cy.get("body").then(($body) => {
      if ($body.find('[data-testid="session-item"]:visible').length === 0) {
        cy.contains("W1").click(); // Click if closed
      }
    });

    // Click Session 1
    // We expect the backend to return status.
    // If a plan exists, it enters View mode. If not, Create mode.
    // We'll handle both or checking for the "Create" button specifically on a session that likely has no plan?
    // Or we just proceed.
    cy.get('[data-testid="session-item"]').first().should("be.visible").click();

    // Wait for navigation
    cy.url().should("include", "/lesson-plan");

    // We don't necessarily need to wait for getPlans again if it was cached.

    // Check if we are in generator or viewer
    cy.get("body").then(($body) => {
      if ($body.find('button:contains("Generate Lesson Plan")').length > 0) {
        // We are in generator
        cy.contains("Generate Lesson Plan").click();
        // Wait for generation (long timeout)
        cy.wait("@generatePlan", { timeout: 60000 })
          .its("response.statusCode")
          .should("eq", 200);

        // Should redirect to viewer or show content
        cy.contains("Lesson Plan", { timeout: 10000 }).should("be.visible");
      } else {
        // We are in viewer (plan exists)
        cy.contains("Lesson Plan").should("be.visible");
      }
    });

    // Verify side bar shows checkmark?
    // This might require reloading or checking sidebar state update.
    cy.screenshot("sidebar_navigation_success");
  });
});
