// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { NewChatButton } from "./NewChatButton";

it("starts a new chat when pressed", () => {
  const onStart = vi.fn();
  render(<NewChatButton onStart={onStart} />);
  fireEvent.click(screen.getByRole("button", { name: "New chat" }));
  expect(onStart).toHaveBeenCalledOnce();
});
