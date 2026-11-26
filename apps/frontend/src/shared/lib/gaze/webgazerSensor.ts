import { poseFromLandmarks, type GazeSample, type GazeSensor } from "@calm/attention";
import type { WebGazer } from "webgazer";

import { loadWebgazer } from "./loadWebgazer";

/** Why the camera could not start. */
export type CameraFailure = "denied" | "no_camera" | "failed" | "timeout";

/** The camera could not be started; `reason` says why in terms a learner can act on. */
export class CameraError extends Error {
  constructor(
    readonly reason: CameraFailure,
    message: string,
  ) {
    super(message);
  }
}

const SAMPLE_INTERVAL_MS = 45;
const START_TIMEOUT_MS = 90_000;

function failureOf(error: unknown): CameraError {
  if (error instanceof CameraError) return error;
  const name = error instanceof DOMException || error instanceof Error ? error.name : "";
  const message = error instanceof Error ? error.message : String(error);
  if (name === "NotAllowedError" || name === "SecurityError") return new CameraError("denied", message);
  if (name === "NotFoundError" || name === "OverconstrainedError") return new CameraError("no_camera", message);
  return new CameraError("failed", message);
}

/**
 * A gaze sensor backed by WebGazer and MediaPipe in this page. Only gaze estimates and the face pose
 * derived from the landmarks leave it: no frame is stored or sent anywhere.
 */
export class WebGazerSensor implements GazeSensor {
  readonly kind = "webgazer" as const;
  private readonly listeners = new Set<(sample: GazeSample) => void>();
  private lastSentMs = 0;
  private running = false;
  private opened = false;

  /** Opens the camera. Rejects with a CameraError if it is denied, missing or too slow. */
  async start(): Promise<void> {
    if (this.running) return;
    const timeout = new Promise<never>((_, reject) => setTimeout(() => reject(new CameraError("timeout", "the camera did not start in time")), START_TIMEOUT_MS));
    try {
      await Promise.race([this.open(), timeout]);
      this.running = true;
    } catch (error) {
      this.stop();
      throw failureOf(error);
    }
  }

  private async open(): Promise<void> {
    this.opened = true;
    const webgazer = await loadWebgazer();
    webgazer.saveDataAcrossSessions(false).applyKalmanFilter(true).showVideoPreview(true).showFaceOverlay(false).showFaceFeedbackBox(false).showPredictionPoints(false);
    webgazer.setGazeListener((data) => {
      const now = performance.now();
      if (now - this.lastSentMs < SAMPLE_INTERVAL_MS) return;
      this.lastSentMs = now;
      // Only the derived pose is kept, never the landmarks themselves.
      const pose = poseFromLandmarks(webgazer.getTracker().getPositions());
      const valid = data !== null && Number.isFinite(data.x) && Number.isFinite(data.y);
      // No face mesh in the frame means no face in view: nobody is looking at the screen.
      const sample: GazeSample = { tsMs: now, x: valid ? data.x : 0, y: valid ? data.y : 0, valid, faceFound: pose !== null, ...(pose !== null ? { pose } : {}) };
      for (const listener of this.listeners) listener(sample);
    });
    await webgazer.begin();
    this.shrinkPreview();
  }

  /** WebGazer draws its camera preview large in a corner; keep it a small tile the learner can see. */
  private shrinkPreview(): void {
    const tile = document.getElementById("webgazerVideoContainer");
    if (tile === null) return;
    tile.style.cssText = "position:fixed;left:1rem;bottom:4.25rem;width:7rem;height:5.25rem;z-index:30;border-radius:0.75rem;overflow:hidden;pointer-events:none;box-shadow:0 0 0 2px var(--success, #3fae3f),0 2px 8px rgb(0 0 0 / 0.2);";
    for (const child of tile.querySelectorAll<HTMLElement>("video, canvas")) child.style.cssText = "width:100%;height:100%;object-fit:cover;";
  }

  /** Stops the camera and removes WebGazer's elements from the page. */
  stop(): void {
    this.running = false;
    if (!this.opened) return;
    this.opened = false;
    void loadWebgazer().then(releaseCamera);
  }

  /**
   * Pauses for a break or while the learner has paused support: the camera is turned off, not only
   * the estimates, so its light goes out. WebGazer keeps its calibration in memory meanwhile.
   */
  pause(): void {
    if (!this.running) return;
    void loadWebgazer().then((webgazer) => {
      webgazer.pause();
      releaseCamera(webgazer);
    });
  }

  /** Turns the camera back on after a pause, with the calibration it had. */
  resume(): void {
    if (!this.running) return;
    void loadWebgazer()
      .then(async (webgazer) => {
        await webgazer.begin();
        this.shrinkPreview();
      })
      .catch((error: unknown) => console.error("The camera could not resume", error));
  }

  /** Receives each sample until the returned function is called. */
  subscribe(listener: (sample: GazeSample) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Teaches the estimator that the learner is looking at this point. */
  train(x: number, y: number): void {
    void loadWebgazer().then((webgazer) => webgazer.recordScreenPosition(x, y, "click"));
  }

  /** The samples that arrive over the next `durationMs`. */
  collect(durationMs: number): Promise<GazeSample[]> {
    return new Promise((resolve) => {
      const out: GazeSample[] = [];
      const off = this.subscribe((s) => out.push(s));
      setTimeout(() => {
        off();
        resolve(out);
      }, durationMs);
    });
  }
}

/** Turns the camera off and removes WebGazer's preview, including one a failed start left behind. */
function releaseCamera(webgazer: WebGazer): void {
  const feed = document.getElementById("webgazerVideoFeed");
  if (feed instanceof HTMLVideoElement && feed.srcObject instanceof MediaStream) for (const track of feed.srcObject.getTracks()) track.stop();
  try {
    webgazer.end();
  } catch {
    // WebGazer's elements may already be gone; the camera is stopped either way.
  }
  document.getElementById("webgazerVideoContainer")?.remove();
}
