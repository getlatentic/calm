import type { Session } from "@calm/attention";

// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { useCameraSetup } from "./useCameraSetup";

const camera = vi.hoisted(() => ({ made: 0, stopped: 0, fail: false, release: null as (() => void) | null }));
vi.mock("@/shared/lib/gaze/webgazerSensor", () => ({
  CameraError: function CameraError() {},
  WebGazerSensor: function WebGazerSensor() {
    camera.made += 1;
    return {
      start: () =>
        new Promise<void>((resolve, reject) => {
          camera.release = () => {
            if (camera.fail) {
              reject(new Error("model failed"));
            } else {
              resolve();
            }
          };
        }),
      stop: () => {
        camera.stopped += 1;
      },
    };
  },
}));

const session = { useSensor: vi.fn() } as unknown as Session;

beforeEach(() => {
  Object.assign(camera, { made: 0, stopped: 0, fail: false, release: null });
});
afterEach(() => vi.restoreAllMocks());

it("starts one camera however many times start is pressed", async () => {
  const { result } = renderHook(() => useCameraSetup(session));
  await act(() => {
    void result.current.start();
    void result.current.start();
    return Promise.resolve();
  });
  expect(camera.made).toBe(1);
  await act(() => Promise.resolve(camera.release?.()));
  expect(result.current.setup.step).toBe("ready");
});

it("a failed start can be tried again", async () => {
  camera.fail = true;
  const { result } = renderHook(() => useCameraSetup(session));
  await act(() => {
    void result.current.start();
    return Promise.resolve();
  });
  await act(() => Promise.resolve(camera.release?.()));
  expect(result.current.setup).toMatchObject({ step: "failed", reason: "failed" });
  expect(result.current.setup).toHaveProperty("cause.message", "model failed");

  camera.fail = false;
  await act(() => {
    result.current.reset();
    void result.current.start();
    return Promise.resolve();
  });
  await act(() => Promise.resolve(camera.release?.()));
  expect(result.current.setup.step).toBe("ready");
  expect(camera.made).toBe(2);
});

it("closing setup turns off a camera the session never took", async () => {
  const { result } = renderHook(() => useCameraSetup(session));
  await act(() => {
    void result.current.start();
    return Promise.resolve();
  });
  await act(() => Promise.resolve(camera.release?.()));
  act(() => result.current.reset());
  expect(camera.stopped).toBe(1);
  expect(result.current.setup.step).toBe("off");
});
