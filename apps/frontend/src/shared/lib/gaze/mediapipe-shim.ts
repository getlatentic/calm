/**
 * MediaPipe's face-mesh script registers `FaceMesh` as a global and exports nothing to a bundler, so
 * the face-landmarks library would import `undefined`. The sensor loads that script before WebGazer;
 * this module re-exports what the script registered.
 */
type FaceMeshGlobal = {
  FaceMesh?: new (config: { locateFile(file: string): string }) => unknown;
};

const registered = (globalThis as FaceMeshGlobal).FaceMesh;
if (registered === undefined) {
  throw new Error("MediaPipe face_mesh.js did not register FaceMesh");
}

/** The MediaPipe face-mesh constructor the script registered. */
export const FaceMesh = registered;
