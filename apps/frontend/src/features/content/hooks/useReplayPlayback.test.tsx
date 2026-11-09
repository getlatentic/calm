// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ReplayPositionProvider } from "../context/ReplayPositionContext";
import { ReplayEvent } from "../types";
import { useReplayPlayback } from "./useReplayPlayback";

const events: ReplayEvent[] = Array.from({ length: 6 }, (_, index) => ({
  kind: "agent_text",
  data: { part_id: `t${index}`, text: `Line ${index}` },
}));

function Page({ onShown }: { onShown: (shown: number) => void }) {
  onShown(useReplayPlayback("AT-1", events).shown);
  return null;
}

function App({
  open,
  onShown,
}: {
  open: boolean;
  onShown: (n: number) => void;
}) {
  return (
    <ReplayPositionProvider>
      {open ? <Page onShown={onShown} /> : null}
    </ReplayPositionProvider>
  );
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("useReplayPlayback", () => {
  it("carries on from where it was when the page is left and come back to", () => {
    let shown = 0;
    const onShown = (value: number) => (shown = value);
    const screen = render(<App open onShown={onShown} />);
    act(() => void vi.advanceTimersByTime(1000));
    const reached = shown;
    expect(reached).toBeGreaterThan(0);

    screen.rerender(<App open={false} onShown={onShown} />);
    shown = -1;
    screen.rerender(<App open onShown={onShown} />);

    expect(shown).toBe(reached);
  });
});
