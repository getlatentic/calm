import type { ReactNode } from "react";

// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { RichText } from "../text/RichText";
import { FigureSourcesProvider } from "./FigureSources";
import { TextbookImage } from "./TextbookImage";


const BOOK =
  "https://electricbookworks.github.io/siyavula-open-textbooks-images/items/images/web/ebw-jss1-01-001.png";
const COPY = "https://api.example.org/textbook-images/ebw-jss1-01-001.png";

/** A host that serves its own copy of each textbook image. */
function Host({ children }: { children: ReactNode }) {
  const copy = (url: string) =>
    url.includes("electricbookworks")
      ? `https://api.example.org/textbook-images/${url.split("/").pop()}`
      : url;
  return <FigureSourcesProvider sources={{ textbookImage: copy }}>{children}</FigureSourcesProvider>;
}

it("loads a textbook image from the host's copy", () => {
  render(<TextbookImage alt="A grid of squares" src={BOOK} />, { wrapper: Host });

  expect(screen.getByRole("img").getAttribute("src")).toBe(COPY);
});

it("falls back to the original URL once, when the copy is missing", () => {
  render(<TextbookImage alt="A grid of squares" src={BOOK} />, { wrapper: Host });
  const image = screen.getByRole("img") as HTMLImageElement;

  fireEvent.error(image);
  expect(image.getAttribute("src")).toBe(BOOK);

  fireEvent.error(image);
  expect(image.getAttribute("src")).toBe(BOOK);
});

it("loads any other image as given", () => {
  render(<TextbookImage alt="A chart" src="https://example.org/chart.png" />, { wrapper: Host });

  expect(screen.getByRole("img").getAttribute("src")).toBe("https://example.org/chart.png");
});

it("loads a textbook image in Markdown from the host's copy", () => {
  render(<RichText text={`Count the squares.\n\n![](${BOOK})`} />, {
    wrapper: Host,
  });

  expect(screen.getByRole("presentation").getAttribute("src")).toBe(COPY);
});
