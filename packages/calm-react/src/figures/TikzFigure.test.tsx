// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { figureId } from "./figures";
import { FigureSourcesProvider } from "./FigureSources";
import { TikzFigure } from "./TikzFigure";


const SOURCE = "\\begin{tikzpicture}\\draw (0,0) rectangle (2,1);\\end{tikzpicture}";

it("loads the drawing from where the host serves it, by the hash of its source", async () => {
  render(
    <FigureSourcesProvider sources={{ tikz: (id) => `https://host.example/figures/${id}.svg` }}>
      <TikzFigure caption="A rectangle" source={SOURCE} />
    </FigureSourcesProvider>,
  );

  const image = await screen.findByRole("img", { name: "A rectangle" });

  expect(image.getAttribute("src")).toBe(
    `https://host.example/figures/${await figureId(SOURCE)}.svg`,
  );
});

it("shows the caption where the host serves no drawings, and never the source", () => {
  render(<TikzFigure caption="A rectangle" source={SOURCE} />);

  expect(screen.getByText("Figure: A rectangle")).toBeTruthy();
  expect(document.body.textContent).not.toContain("tikzpicture");
});
