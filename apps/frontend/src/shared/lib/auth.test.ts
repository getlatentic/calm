// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";

import { authHeaders, clearCredentials, getAccessCode, setSessionToken } from "./auth";

afterEach(() => localStorage.clear());

it("moves an access code from where older browsers kept it, once", () => {
  localStorage.setItem("teacher_code", "teacher-1");

  expect(getAccessCode()).toBe("teacher-1");
  expect(localStorage.getItem("access_code")).toBe("teacher-1");
  expect(localStorage.getItem("teacher_code")).toBeNull();
  expect(authHeaders()).toEqual({ "x-teacher-code": "teacher-1" });
});

it("a session replaces the access code, and clearing forgets both", () => {
  localStorage.setItem("teacher_code", "teacher-1");
  setSessionToken("tok");

  expect(authHeaders()).toEqual({ Authorization: "Bearer tok" });
  expect(getAccessCode()).toBeNull();
  clearCredentials();
  expect(authHeaders()).toEqual({});
});
