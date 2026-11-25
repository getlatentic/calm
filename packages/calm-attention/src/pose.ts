/** Head pose and eye openness from MediaPipe face-mesh landmarks. Pure arithmetic on points. */

export interface FacePose {
  /** Nose offset from the face midline as a share of face width: 0 faces the screen, ±0.5 is a full profile. */
  yaw: number;
  /** Nose offset from the forehead-chin midpoint as a share of face height: 0 faces the screen, positive looks down. */
  pitch: number;
  /** Eye height over eye width, averaged over both eyes: about 0.3 open, near 0 closed. */
  eyeOpenness: number;
}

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

function at(points: readonly Landmark[], index: number): { x: number; y: number } | null {
  const p = points[index];
  const x = p?.[0];
  const y = p?.[1];
  return typeof x === "number" && typeof y === "number" && Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
}

function eyeOpenness(points: readonly Landmark[]): number | null {
  const ratios: number[] = [];
  for (const [upper, lower, outer, inner] of EYES) {
    const u = at(points, upper);
    const l = at(points, lower);
    const a = at(points, outer);
    const b = at(points, inner);
    if (u === null || l === null || a === null || b === null) return null;
    const width = Math.abs(a.x - b.x);
    if (width === 0) return null;
    ratios.push(Math.abs(u.y - l.y) / width);
  }
  return (ratios[0]! + ratios[1]!) / 2;
}

/** Null when the mesh is missing a point or the face has no extent: the sample then carries no pose. */
export function poseFromLandmarks(points: readonly Landmark[] | null | undefined): FacePose | null {
  if (points === null || points === undefined || points.length < MESH_LANDMARKS) return null;
  const nose = at(points, NOSE_TIP);
  const left = at(points, FACE_LEFT);
  const right = at(points, FACE_RIGHT);
  const top = at(points, FOREHEAD);
  const bottom = at(points, CHIN);
  if (nose === null || left === null || right === null || top === null || bottom === null) return null;
  const faceWidth = Math.abs(right.x - left.x);
  const faceHeight = Math.abs(bottom.y - top.y);
  const openness = eyeOpenness(points);
  if (faceWidth === 0 || faceHeight === 0 || openness === null) return null;
  return {
    yaw: (nose.x - (left.x + right.x) / 2) / faceWidth,
    pitch: (nose.y - (top.y + bottom.y) / 2) / faceHeight,
    eyeOpenness: openness,
  };
}
