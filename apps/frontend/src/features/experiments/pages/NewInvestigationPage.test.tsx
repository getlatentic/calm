// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import NewInvestigationPage from "./NewInvestigationPage";
import { snapshotMarkup } from "./snapshotMarkup";

const state = vi.hoisted(() => ({ isError: false, isPending: false }));

vi.mock("@/shared/router", () => ({ useRouter: () => ({ push: () => undefined }) }));
vi.mock("../hooks/useInvestigations", () => ({
  useCreateInvestigation: () => ({ ...state, mutateAsync: () => undefined }),
}));

beforeEach(() => {
  state.isError = false;
  state.isPending = false;
});

it("draws the empty form", () => {
  const { container } = render(<NewInvestigationPage />);
  expect(snapshotMarkup(container)).toMatchSnapshot();
});

it("draws a failed create and a missing name", async () => {
  state.isError = true;
  const view = render(<NewInvestigationPage />);
  fireEvent.click(screen.getByText("Create study"));
  await screen.findByText("Name the study.");
  expect(snapshotMarkup(view.container)).toMatchSnapshot();
});
