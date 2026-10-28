// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { DownloadSlidesButton } from "./DownloadSlidesButton";

const { downloadSlideDeck, saveBlob } = vi.hoisted(() => ({
  downloadSlideDeck: vi.fn(),
  saveBlob: vi.fn(),
}));
vi.mock("../api/content", () => ({ downloadSlideDeck }));
vi.mock("@/shared/lib/saveBlob", () => ({ saveBlob }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const shown = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <DownloadSlidesButton contentId="AT-1" />
    </QueryClientProvider>,
  );

it("saves the deck under the name the server gave it", async () => {
  const blob = new Blob(["deck"]);
  downloadSlideDeck.mockResolvedValue({ blob, filename: "AT-1.pptx" });
  shown();

  fireEvent.click(screen.getByRole("button", { name: "Download PowerPoint" }));

  await waitFor(() => expect(saveBlob).toHaveBeenCalledWith(blob, "AT-1.pptx"));
  expect(downloadSlideDeck).toHaveBeenCalledWith("AT-1");
});

it("tells the teacher when the slides could not be prepared", async () => {
  downloadSlideDeck.mockRejectedValue(new Error("down"));
  shown();

  fireEvent.click(screen.getByRole("button", { name: "Download PowerPoint" }));

  expect(await screen.findByRole("alert")).toHaveProperty(
    "textContent",
    "The slides could not be prepared. Try again.",
  );
  expect(saveBlob).not.toHaveBeenCalled();
});
