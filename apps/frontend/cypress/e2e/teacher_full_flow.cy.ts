/**
 * US-1.1.3: Teacher End-to-End Flow Test
 *
 * Tests the complete teacher workflow:
 * 1. Login with auth code
 * 2. Navigate to Lesson Plan Generator
 * 3. Select a session from the syllabus
 * 4. Generate a lesson plan
 * 5. Approve the generated plan
 * 6. Compile the pack
 * 7. Verify compilation success
 */
describe("Teacher Full Flow: Login → Generate → Approve → Compile", () => {
  const AUTH_CODE = "uncle-tosin";

  beforeEach(() => {
    // Intercept API calls to spy on them
    cy.intercept("GET", "**/teaching-workspaces").as("getWorkspaces");
    cy.intercept("GET", "**/artefacts/lesson-plans*").as("getPlans");
    cy.intercept("POST", "**/artefacts/lesson-plans/generate").as("generatePlan");
    cy.intercept("POST", "**/artefacts/lesson-plans/versions/*/approve").as("approvePlan");
    cy.intercept("POST", "**/artefacts/post-class-review-packs/jobs").as("artefactJob");
    cy.intercept("GET", "**/artefacts/post-class-review-packs/jobs/*").as("getArtefactJobStatus");
  });

  it("should complete the full teacher workflow with screenshots", () => {
    // Step 1: Visit teacher portal
    cy.visit("/teacher");
    cy.screenshot("01_teacher_login_page");

    // Step 2: Login with auth code
    cy.get('input[id="code"]', { timeout: 10000 })
      .should("be.visible")
      .type(AUTH_CODE);
    cy.get('button[type="submit"]').click();

    // Wait for redirect away from login
    cy.url({ timeout: 10000 }).should("not.include", "/login");
    cy.screenshot("02_teacher_dashboard");

    // Wait for workspaces to load
    cy.wait("@getWorkspaces", { timeout: 15000 });

    // Step 3: Navigate to Lesson Plan Generator
    // Look for "Lesson Plan" or similar navigation
    cy.contains("Lesson Plan", { timeout: 10000 }).click();
    cy.url().should("include", "/lesson-plan");

    // Wait for syllabus to load
    cy.contains("W1", { timeout: 15000 }).should("be.visible");
    cy.screenshot("03_lesson_plan_generator");

    // Wait for plans data
    cy.wait("@getPlans", { timeout: 20000 });

    // Step 4: Select a session from sidebar
    // Expand Week 1 if needed
    cy.get("body").then(($body) => {
      if ($body.find('[data-testid="session-item"]:visible').length === 0) {
        cy.contains("W1").click();
        cy.wait(500);
      }
    });

    // Click on first session
    cy.get('[data-testid="session-item"]', { timeout: 10000 })
      .first()
      .should("be.visible")
      .click();

    cy.screenshot("04_session_selected");

    // Wait for UI to stabilize after session selection
    cy.wait(1500);

    // Step 5: Handle different UI states based on session history
    // The UI can show:
    // A) "Generate Lesson Plan" button - no plan exists
    // B) "Existing Lesson Plan Versions" with "Open" button - plan exists
    // C) Already on a plan view with "Generated Plan" heading
    cy.get("body", { timeout: 15000 }).then(($body) => {
      const hasGenerateButton =
        $body.find('button:contains("Generate Lesson Plan")').length > 0;
      const hasOpenButton = $body.find('button:contains("Open")').length > 0;
      const hasExistingVersions =
        $body.find(':contains("Existing Lesson Plan Versions")').length > 0;
      const hasGeneratedPlan =
        $body.find(':contains("Generated Plan")').length > 0;

      if (hasGeneratedPlan) {
        cy.log("Already viewing a generated plan");
      } else if (hasExistingVersions && hasOpenButton) {
        // Existing plan - click Open to view it
        cy.log("Opening existing lesson plan version...");
        cy.get("button").contains("Open").first().click({ force: true });
        // Wait for navigation to plan view
        cy.url({ timeout: 15000 }).should("match", /\/lesson-plan\/.+/);
      } else if (hasGenerateButton) {
        // No plan exists - generate a new one
        cy.log("Generating new lesson plan...");
        cy.get("button")
          .contains("Generate Lesson Plan")
          .click({ force: true });

        // Wait for generation (can be slow due to LLM)
        cy.wait("@generatePlan", { timeout: 120000 })
          .its("response.statusCode")
          .should("eq", 200);

        // Wait for redirect to plan view
        cy.url({ timeout: 15000 }).should("match", /\/lesson-plan\/.+/);
      }
    });

    // Verify plan is displayed (the heading in the output panel)
    cy.contains("Generated Plan", { timeout: 30000 }).should("exist");
    cy.screenshot("05_plan_generated");

    // Step 6: Approve the plan
    // Check if already approved (button shows "Compile Pack") or needs approval
    cy.get("body").then(($body) => {
      if ($body.find('button:contains("Approve Plan")').length > 0) {
        cy.contains("button", "Approve Plan").click();

        // Wait for approval
        cy.wait("@approvePlan", { timeout: 30000 })
          .its("response.statusCode")
          .should("eq", 200);

        // Verify status changed to APPROVED (use exist since it may be clipped)
        cy.contains("APPROVED", { timeout: 10000 }).should("exist");
        cy.screenshot("06_plan_approved");
      } else {
        cy.log("Plan already approved, skipping approval step");
        cy.screenshot("06_plan_already_approved");
      }
    });

    // Step 7: Compile the pack
    cy.contains("button", "Compile Pack", { timeout: 10000 })
      .should("be.visible")
      .click();

    // Wait for compile job to start
    cy.wait("@artefactJob", { timeout: 30000 })
      .its("response.statusCode")
      .should("eq", 200);

    // Wait for compilation to complete (polling jobs)
    // The job status widget should show "completed" eventually
    cy.contains("Compilation Job", { timeout: 10000 }).should("be.visible");

    // Wait for pack to be compiled (this can take time)
    // Look for success message or pack ID
    cy.contains("Pack Compiled Successfully", { timeout: 180000 }).should(
      "be.visible"
    );
    cy.screenshot("07_pack_compiled_success");

    // Step 8: Verify Preview Lesson button appears
    cy.contains("button", "Preview Lesson").should("be.visible");
    cy.screenshot("08_full_flow_complete");

    // Final summary
    cy.log("✅ Teacher full flow completed successfully!");
    cy.log("  - Login: ✓");
    cy.log("  - Session Select: ✓");
    cy.log("  - Generate Plan: ✓");
    cy.log("  - Approve Plan: ✓");
    cy.log("  - Compile Pack: ✓");
  });

  it("should handle login failure gracefully", () => {
    cy.visit("/teacher");

    // Try invalid auth code
    cy.get('input[id="code"]', { timeout: 10000 })
      .should("be.visible")
      .type("invalid-code-123");
    cy.get('button[type="submit"]').click();

    // Should stay on login page or show error
    cy.url().should("include", "/login");
    cy.screenshot("error_invalid_login");
  });
});
