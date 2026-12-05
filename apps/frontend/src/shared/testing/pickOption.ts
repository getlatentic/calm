import { fireEvent, screen } from "@testing-library/react";

/**
 * Open a Select and choose the option of this name, as a pointer does. A bare click is not
 *  enough: the Select acts on the press and release of the pointer.
 */
export async function pickOption(trigger: HTMLElement, name: RegExp | string): Promise<void> {
  fireEvent.click(trigger);
  const option = await screen.findByRole("option", { name });
  fireEvent.pointerDown(option);
  fireEvent.pointerUp(option);
  fireEvent.click(option);
}
