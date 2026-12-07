/**
 * What the full-path specs share: who is signed in, the API they poll, and the run they
 * hand from one spec to the next.
 */

export const env = (name: string, fallback?: string): string => {
  const value = (Cypress.env(name) as string | undefined) ?? fallback;
  if (!value) {
    throw new Error(`Set CYPRESS_${name}.`);
  }
  return value;
};

export const api = (): string => env("API_URL", "http://localhost:8010");
// The access codes come from the backend seed (cypress.config.ts) or from CYPRESS_* variables.
export const teacher = (): string => env("TEACHER_CODE");
export const researcher = (): string => env("RESEARCHER_CODE");
export const rater = (): string => env("RATER_CODE");
export const students = (): string[] => env("STUDENT_CODES").split(",");

/** Signs a page in as `code` before it loads. */
export const as = (code: string) => ({
  onBeforeLoad: (win: Window) => win.localStorage.setItem("access_code", code),
});

export const get = <T extends object = object>(path: string, code: string): Cypress.Chainable<T> =>
  cy.request<T>({ url: `${api()}${path}`, headers: { "x-teacher-code": code } }).its("body");

export const post = <T extends object = object>(path: string, code: string, body?: unknown): Cypress.Chainable<T> =>
  cy
    .request<T>({
      method: "POST",
      url: `${api()}${path}`,
      headers: { "x-teacher-code": code },
      body: body ?? {},
    })
    .its("body");

/** Polls `read` until `done` holds, failing after `timeoutMs`. */
export const until = <T>(
  read: () => Cypress.Chainable<T>,
  done: (value: T) => boolean,
  timeoutMs: number,
  label: string,
): Cypress.Chainable<T> => {
  const started = Date.now();
  const attempt = (): Cypress.Chainable<T> =>
    read().then((value) => {
      if (done(value)) {
        return cy.wrap(value, { log: false });
      }
      if (Date.now() - started > timeoutMs) {
        throw new Error(`Timed out waiting for ${label}.`);
      }
      // eslint-disable-next-line sonarjs/no-fixed-wait-in-tests -- the pause between two reads of a generation that takes minutes
      cy.wait(5000, { log: false });
      return attempt();
    });
  return attempt();
};

/** Each generation step gets this long: a plan or a class note takes one to three minutes. */
export const GENERATION_MS = 8 * 60 * 1000;

/** The run the everyday spec leaves for the research spec. */
export type Run = {
  experimentId: string;
  planVersionId: string;
  studentIds: string[];
};

export const RUN_FILE = "cypress/fixtures/e2e-run.json";

/** A value the test cannot go on without; the error names what is missing. */
export const required = <T>(value: null | T | undefined, what: string): T => {
  if (value === null || value === undefined) {
    throw new Error(`${what} is missing.`);
  }
  return value;
};
