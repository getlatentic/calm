/** Head pose and eye openness from MediaPipe face-mesh landmarks. Pure arithmetic on points. */

export type FacePose = {
  /** Eye height over eye width, averaged over both eyes: about 0.3 open, near 0 closed. */
  eyeOpenness: number;
  /** Nose offset from the forehead-chin midpoint as a share of face height: 0 faces the screen, positive looks down. */
  pitch: number;
  /** Nose offset from the face midline as a share of face width: 0 faces the screen, ±0.5 is a full profile. */
  yaw: number;
};

type Landmark = readonly number[];

const NOSE_TIP = 1;
const FACE_LEFT = 234;
const FACE_RIGHT = 454;
const FOREHEAD = 10;
const CHIN = 152;
/** [upper lid, lower lid, outer corner, inner corner] of each eye. */
const EYES = [
  [159, 145, 33, 133],
  [386, 374, 362, 263],
] as const;

export const MESH_LANDMARKS = 468;

function at(points: readonly Landmark[], index: number): null | Point {
  const p = points[index];
  const x = p?.[0];
  const y = p?.[1];
  return typeof x === "number" && typeof y === "number" && Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
}

type Point = { x: number; y: number };
type Eye = readonly [upper: number, lower: number, outer: number, inner: number];

function eyeRatio(points: readonly Landmark[], [upper, lower, outer, inner]: Eye): null | number {
  const u = at(points, upper);
  const l = at(points, lower);
  const a = at(points, outer);
  const b = at(points, inner);
  if (u === null || l === null || a === null || b === null) {
    return null;
  }
  const width = Math.abs(a.x - b.x);
  return width === 0 ? null : Math.abs(u.y - l.y) / width;
}

function eyeOpenness(points: readonly Landmark[]): null | number {
  const ratios = EYES.map((eye) => eyeRatio(points, eye)).filter((ratio): ratio is number => ratio !== null);
  if (ratios.length < EYES.length) {
    return null;
  }
  return ratios.reduce((sum, ratio) => sum + ratio, 0) / ratios.length;
}

type FaceMarks = { bottom: Point; left: Point; nose: Point; right: Point; top: Point };

function faceMarks(points: readonly Landmark[]): FaceMarks | null {
  const nose = at(points, NOSE_TIP);
  const left = at(points, FACE_LEFT);
  const right = at(points, FACE_RIGHT);
  const top = at(points, FOREHEAD);
  const bottom = at(points, CHIN);
  if (nose === null || left === null || right === null || top === null || bottom === null) {
    return null;
  }
  return { nose, left, right, top, bottom };
}

/** Null when the mesh is missing a point or the face has no extent: the sample then carries no pose. */
export function poseFromLandmarks(points: null | readonly Landmark[] | undefined): FacePose | null {
  if (points === null || points === undefined || points.length < MESH_LANDMARKS) {
    return null;
  }
  const marks = faceMarks(points);
  const openness = eyeOpenness(points);
  if (marks === null || openness === null) {
    return null;
  }
  const { nose, left, right, top, bottom } = marks;
  const faceWidth = Math.abs(right.x - left.x);
  const faceHeight = Math.abs(bottom.y - top.y);
  if (faceWidth === 0 || faceHeight === 0) {
    return null;
  }
  return {
    yaw: (nose.x - (left.x + right.x) / 2) / faceWidth,
    pitch: (nose.y - (top.y + bottom.y) / 2) / faceHeight,
    eyeOpenness: openness,
  };
}
