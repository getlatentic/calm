/**
 * Signing in, in the browser against the real backend and database: a new teacher with Google,
 * and a learner of theirs with a student ID. A local OpenID Connect provider stands in for Google
 * (cypress/mock-google/compose.yaml), and the API is told to trust it:
 *
 *   docker compose -f cypress/mock-google/compose.yaml up -d
 *   GOOGLE_OIDC_ISSUER=http://localhost:8080/default GOOGLE_OAUTH_CLIENT_SECRET=mock-secret \
 *     uvicorn app.main:app --port 8011                                   # in apps/backend
 *   VITE_API_BASE_URL=http://localhost:8011 npx vite --port 3001
 *   CYPRESS_API_URL=http://localhost:8011 CYPRESS_BASE_URL=http://localhost:3001 \
 *     npx cypress run --spec cypress/e2e/sign_in.cy.ts
 */

import { api, env, required } from "../support/stack";

const MOCK_GOOGLE = () => env("MOCK_GOOGLE_URL", "http://localhost:8080");

type Person = { email: string; name: string; sub: string; verified?: boolean };
type WorkspaceSummary = { id: string };
type Teaching = { classes: { class_id: string }[] };
type SignInCard = { password: string; username: string };

/** A person nobody has signed in as yet, so each run starts as a stranger to CALM. */
const newPerson = (): Person => {
  const run = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  return { sub: `mock-${run}`, email: `teacher.${run}@example.org`, name: `Ada Run${run.slice(-4)}` };
};

/** Click through Google's sign-in, as ``person``, on the stand-in's login form. */
const signInAtGoogle = (person: Person) => {
  cy.get("[data-testid=google-sign-in]").click();
  cy.origin(MOCK_GOOGLE(), { args: person }, ({ sub, email, name, verified }) => {
    // Filled through the DOM: Cypress cannot log this form's textarea, whose placeholder has
    // line breaks, across origins.
    cy.document({ log: false }).then((doc) => {
      const form = required(doc.querySelector("form"), "the sign-in form");
      (form.elements.namedItem("username") as HTMLInputElement).value = sub;
      (form.elements.namedItem("claims") as HTMLTextAreaElement).value = JSON.stringify({
        email,
        name,
        email_verified: verified ?? true,
      });
      form.requestSubmit();
    });
  });
};

const withSession = <T extends object>(path: string, method = "GET", body?: object): Cypress.Chainable<T> =>
  cy.window().then((win) =>
    cy
      .request<T>({
        method,
        url: `${api()}${path}`,
        headers: { Authorization: `Bearer ${win.localStorage.getItem("calm_session")}` },
        body,
      })
      .its("body"),
  );

describe("signing in", () => {
  it("a new teacher signs in with Google to a class made for them, and a learner of theirs signs in", () => {
    const teacher = newPerson();
    cy.visit("/sign-in");
    signInAtGoogle(teacher);

    cy.location("pathname", { timeout: 20000 }).should("eq", "/app/home");
    cy.location("hash").should("eq", "");
    cy.get("[data-testid=home-ask]").should("be.visible");
    cy.get("[data-testid=home-idea]").first().should("contain.text", "Plan");

    withSession<WorkspaceSummary[]>("/workspaces")
      .then(([own]) => withSession<Teaching>(`/workspaces/${own.id}/teaching`))
      .then((teaching) =>
        withSession<SignInCard>(`/classes/${teaching.classes[0].class_id}/learners`, "POST", {
          first_name: "Chika",
          surname: "Obi",
        }),
      )
      .then((card) => {
        cy.clearLocalStorage();
        cy.visit("/student");
        cy.get("[data-testid=student-id]").type(card.username);
        cy.get("[data-testid=student-password]").type(card.password, { log: false });
        cy.get("[data-testid=student-sign-in]").click();

        cy.get("[data-testid=card-password]").type(card.password, { log: false });
        cy.get("[data-testid=new-password]").type("chika-own-pass", { log: false });
        cy.get("[data-testid=new-password-again]").type("chika-own-pass", { log: false });
        cy.get("[data-testid=save-password]").click();
        cy.get("[data-testid=student-home]", { timeout: 20000 }).should("be.visible");
      });
  });

  it("someone whose email Google has not verified is sent back to sign in", () => {
    cy.visit("/sign-in");
    signInAtGoogle({ ...newPerson(), verified: false });

    cy.location("pathname", { timeout: 20000 }).should("eq", "/sign-in");
    cy.get("[data-testid=sign-in-error]").should("be.visible");
    cy.window().its("localStorage").invoke("getItem", "calm_session").should("be.null");
  });
});
