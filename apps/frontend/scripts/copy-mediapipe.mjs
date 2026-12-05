// Copies MediaPipe's face-mesh model files from WebGazer into public/, so the app serves them itself.
// Run before dev and build; the copy is not committed.
import { cpSync, existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const candidates = [
  path.join(root, "node_modules/webgazer/dist/mediapipe/face_mesh"),
  path.join(root, "../../node_modules/webgazer/dist/mediapipe/face_mesh"),
];
const source = candidates.find((candidate) => existsSync(candidate));
if (source === undefined) {
  throw new Error("WebGazer's MediaPipe files are missing; run npm install");
}
const target = path.join(root, "public/mediapipe/face_mesh");
mkdirSync(target, { recursive: true });
cpSync(source, target, { recursive: true });
