// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { expect, it } from "vitest";

import { LegacyLessonPlanRedirect, NavigateWithSearch } from "./redirects";


function Where() {
  const { pathname, search } = useLocation();
  return <p>{`${pathname}${search}`}</p>;
}

function visit(entry: string) {
  render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route
          element={<NavigateWithSearch to="/app/lesson-plan" />}
          path="/lesson-plan"
        />
        <Route element={<LegacyLessonPlanRedirect />} path="/lesson-plan/:planId" />
        <Route element={<Where />} path="*" />
      </Routes>
    </MemoryRouter>,
  );
}

it("sends the top-level generator to the teacher route and keeps the query", () => {
  visit("/lesson-plan?session_id=S-1");
  expect(screen.getByText("/app/lesson-plan?session_id=S-1")).toBeTruthy();
});

it("sends a plan to the teacher route that edits it", () => {
  visit("/lesson-plan/LPV-1?tab=edit");
  expect(screen.getByText("/app/lesson-plan/LPV-1?tab=edit")).toBeTruthy();
});
