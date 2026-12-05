import type { WebGazer } from "webgazer";

/** Where the build copies MediaPipe's face-mesh files, served from the app's own origin. */
export const FACE_MESH_PATH = "/mediapipe/face_mesh";

let loading: null | Promise<WebGazer> = null;

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`could not load ${src}`));
    document.head.append(script);
  });
}

/**
 * Loads WebGazer on first use, so the several megabytes of model files are fetched only after a
 * learner has chosen to turn the camera on. MediaPipe's script must be on the page before WebGazer
 * is imported, because WebGazer reads the `FaceMesh` it registers.
 */
export function loadWebgazer(): Promise<WebGazer> {
  loading ??= (async () => {
    await loadScript(`${FACE_MESH_PATH}/face_mesh.js`);
    const { default: webgazer } = await import("webgazer");
    webgazer.params.faceMeshSolutionPath = FACE_MESH_PATH;
    return webgazer;
  })();
  loading.catch(() => {
    loading = null;
  });
  return loading;
}
