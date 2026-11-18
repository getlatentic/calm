// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import { ResearchManagerGate } from "./ResearchManagerGate";

const auth = vi.hoisted(() => ({ role: "anonymous", isError: false }));

vi.mock("@/shared/hooks/useAuthMe", () => ({
  useAuthMe: () => ({
    data: auth.isError ? undefined : { role: auth.role },
    isLoading: false,
    isFetching: false,
    isError: auth.isError,
    error: auth.isError ? new TypeError("Failed to fetch") : null,
    refetch: vi.fn(),
  }),
}));

afterEach(() => {
  cleanup();
  auth.role = "anonymous";
  auth.isError = false;
});

function renderGate() {
  return render(
    <MemoryRouter initialEntries={["/research"]}>
      <Routes>
        <Route
          path="/research"
          element={
            <ResearchManagerGate>
              <p>workspace</p>
            </ResearchManagerGate>
          }
        />
        <Route path="/sign-in" element={<p>sign-in page</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

it("lets a signed-in person into the workspace", () => {
  auth.role = "teacher";
  renderGate();

  expect(screen.getByText("workspace")).toBeTruthy();
});

it("sends a signed-out visitor to sign in", () => {
  renderGate();

  expect(screen.getByText("sign-in page")).toBeTruthy();
});

it("says the service is unreachable instead of asking to sign in again", () => {
  auth.isError = true;
  renderGate();

  expect(screen.getByText("We can't reach the service")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
});
