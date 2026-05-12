describe("Student Full Flow: Pack Runner", () => {
  const mockPack = {
    artefact_id: "test-pk-1",
    plan_version_id: "test-ver-1",
    subject: "Mathematics",
    track: "General",
    grade: "SS1",
    term: "First Term",
    week: 1,
    topic: "Logarithms",
    subtopic: "Intro to Logs",
    objectives: ["Understand logs"],
    steps: [
      {
        step_id: "step-1",
        type: "explanation",
        title: "Introduction to Logarithms",
        estimated_minutes: 10,
        items: [
          {
            type: "explanation",
            content: "This is a comprehensive explanation of logarithms.",
            markdown: "Logarithms are the **inverse** of exponentiation.",
          },
        ],
      },
      {
        step_id: "step-2",
        type: "practice",
        title: "Quick Check",
        estimated_minutes: 5,
        items: [
          {
            type: "practice",
            question: "Calculate log10(100)",
            answer: "2",
            hints: ["Think about powers of 10", "10 to what power equals 100?"],
          },
        ],
      },
    ],
  };

  const mockTutorResponse = {
    answer:
      "The logarithm of a number is the exponent to which another fixed value, the base, must be raised to produce that number.",
    citations: ["Math Textbook p.42"],
    refusal: false,
  };

  beforeEach(() => {
    // Intercept pack request
    cy.intercept("GET", "/artefacts/test-pk-1", {
      statusCode: 200,
      body: {
        artefact_id: "test-pk-1",
        plan_version_id: "test-ver-1",
        manifest: mockPack,
      },
    }).as("getPack");

    // Intercept tutor request
    cy.intercept("POST", "/tutor/query", {
      statusCode: 200,
      body: mockTutorResponse,
    }).as("askTutor");

    // Intercept sessions (used for filter, return empty or mock)
    cy.intercept("GET", "/curriculum/sessions*", {
      body: [],
    }).as("getSessions");

    // Intercept versions (used for library, return empty or mock)
    cy.intercept("GET", "/artefacts/lesson-plans*", {
      body: [],
    }).as("getVersions");
  });

  it("should complete the full student learning flow", () => {
    // 1. Visit page with artefact_id param
    cy.visit("/student/pack-runner?artefact_id=test-pk-1");

    // Wait for pack to load
    cy.wait("@getPack");

    // Verify Title and initial state
    cy.contains("Introduction to Logarithms").should("be.visible");
    cy.contains("This is a comprehensive explanation of logarithms.").should(
      "be.visible"
    );
    cy.contains("Step 1 of 2").should("be.visible");

    // Screenshot Step 1
    cy.screenshot("01_student_step_1");

    // 2. Navigate to Next Step
    cy.contains("button", "Next").click();

    // Verify Step 2
    cy.contains("Quick Check").should("be.visible");
    cy.contains("Calculate log10(100)").should("be.visible");
    cy.contains("Step 2 of 2").should("be.visible");

    // Screenshot Step 2
    cy.screenshot("02_student_step_2");

    // 3. Test Interaction (Reveal Answer)
    cy.contains("button", "Check Answer").click();
    cy.contains("Answer: 2").should("be.visible");

    // 4. Test Tutor Interaction
    // Enable help
    cy.contains("button", "Enable Help").click();

    // Type question
    cy.get("input[placeholder*='Ask about']").type("What is a logarithm?");

    // Ask Tutor
    cy.contains("button", "Ask Tutor").click();

    // Wait for response
    cy.wait("@askTutor");

    // Verify response
    cy.contains(mockTutorResponse.answer).should("be.visible");
    cy.contains("Citations: Math Textbook p.42").should("be.visible");

    // Screenshot Tutor Interaction
    cy.screenshot("03_student_tutor_interaction");

    // 5. Navigate Previous
    cy.contains("button", "Previous").click();
    cy.contains("Introduction to Logarithms").should("be.visible");

    // 6. Navigate to end (Complete)
    cy.contains("button", "Next").click();
    cy.contains("button", "Complete").should("be.visible");

    // Screenshot Complete State
    cy.screenshot("04_student_complete_flow");
  });
});
