// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { AddLearnerDialog } from "./AddLearnerDialog";

const api = vi.hoisted(() => ({ addLearner: vi.fn() }));
vi.mock("../api/signIns", () => api);
vi.mock("@/features/teaching-workspace/context/TeachingWorkspaceContext", () => ({
  useTeachingWorkspace: () => ({
    currentWorkspace: { class_id: "cl-gold", class_name: "JSS1 Gold", subject_name: "Mathematics" },
  }),
}));
vi.mock("@/shared/router", () => ({
  Link: ({ href, children }: { href: string; children: ReactNode }) => <a href={href}>{children}</a>,
}));

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>;
}

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

it("names the class, adds the learner to it and shows the card to hand them", async () => {
  api.addLearner.mockResolvedValue({
    learner_id: "LRN-1",
    full_name: "Tunde Obi",
    username: "OBI-4821",
    password: "obi",
  });
  render(<AddLearnerDialog open onOpenChange={() => undefined} />, { wrapper });

  expect(screen.getByText("Add a learner to JSS1 Gold")).toBeTruthy();
  fireEvent.change(screen.getByLabelText("First name"), { target: { value: " Tunde " } });
  fireEvent.change(screen.getByLabelText("Surname"), { target: { value: "Obi" } });
  fireEvent.click(screen.getByRole("button", { name: "Add learner" }));

  expect(await screen.findByText("OBI-4821")).toBeTruthy();
  expect(screen.getByText("obi")).toBeTruthy();
  expect(api.addLearner).toHaveBeenCalledWith("cl-gold", { first_name: "Tunde", surname: "Obi" });
  expect(screen.getByText("Tunde Obi is in JSS1 Gold")).toBeTruthy();

  fireEvent.click(screen.getByRole("button", { name: "Add another" }));
  expect(((await screen.findByLabelText("First name")) as HTMLInputElement).value).toBe("");
});

it("says why the learner was not added", async () => {
  api.addLearner.mockRejectedValue(new Error(JSON.stringify({ detail: "only a teacher of the class does this" })));
  render(<AddLearnerDialog open onOpenChange={() => undefined} />, { wrapper });

  fireEvent.change(screen.getByLabelText("First name"), { target: { value: "Tunde" } });
  fireEvent.change(screen.getByLabelText("Surname"), { target: { value: "Obi" } });
  fireEvent.click(screen.getByRole("button", { name: "Add learner" }));

  expect((await screen.findByRole("alert")).textContent).toBe("only a teacher of the class does this");
});
