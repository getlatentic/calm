// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { createMemoryRouter, MemoryRouter, RouterProvider } from "react-router";
import { expect, it, vi } from "vitest";

import { NotFoundRoute } from "./redirects";
import { RouteErrorPage } from "./RouteErrorPage";
import { StudentRootRoute } from "./StudentRootRoute";

vi.mock("@/features/student/context/StudentContext", () => ({
  StudentProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useStudentAuth: () => ({ student: null, isLoading: true }),
}));
vi.mock("@/features/student/pages/StudentLoginPage", () => ({ default: () => <p>login</p> }));
vi.mock("@/features/student/pages/StudentWorkspacePage", () => ({ default: () => <p>workspace</p> }));

const strip = (html: string) => html.replace(/\s(id|aria-controls|aria-labelledby|for)="[^"]*"/g, "");

function Crash(): never {
  throw new Error("boom");
}

const htmlOf = (ui: React.ReactElement) => {
  const view = render(ui);
  const html = view.container.innerHTML;
  view.unmount();
  return html;
};

it("route pages", () => {
  const out: string[] = [];
  out.push(
    htmlOf(
      <MemoryRouter>
        <NotFoundRoute />
      </MemoryRouter>,
    ),
  );
  out.push(htmlOf(<StudentRootRoute />));
  const router = createMemoryRouter([{ path: "*", element: <Crash />, errorElement: <RouteErrorPage /> }], {
    initialEntries: ["/app/content/C-1/review"],
  });
  vi.spyOn(console, "error").mockImplementation(() => {});
  out.push(strip(render(<RouterProvider router={router} />).container.innerHTML));
  expect(out).toMatchSnapshot();
});
