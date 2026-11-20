// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider, useLocation } from "react-router";
import { afterEach, expect, it } from "vitest";

import { MovedTo } from "./redirects";

afterEach(cleanup);

function Where() {
  const { pathname, search, hash } = useLocation();
  return <p data-testid="where">{`${pathname}${search}${hash}`}</p>;
}

function open(path: string) {
  const router = createMemoryRouter(
    [
      { path: "/research/teacher/*", element: <MovedTo from="/research/teacher" to="/app" /> },
      { path: "/research/setup/users", element: <MovedTo from="/research/setup/users" to="/admin/users" /> },
      { path: "*", element: <Where /> },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
  const where = screen.getByTestId("where").textContent;
  cleanup();
  return where;
}

it("opens the same page under its new address, with the query and hash", () => {
  expect(open("/research/teacher/lessons/lp-1?tab=plan#notes")).toBe("/app/lessons/lp-1?tab=plan#notes");
  expect(open("/research/setup/users")).toBe("/admin/users");
});
