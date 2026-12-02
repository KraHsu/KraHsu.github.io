// C-lite footer seal: the double-outline (双钩) of a Noto Serif SC 700 glyph, lifted into space so that it only
// reads as the character from one viewpoint. Every outline point p is pushed along its own sight ray from the
// final camera: P = camEnd + rayDir(p) · d(t). Perspective maps each ray to one pixel, so from camEnd the
// lines coincide exactly with the 2D outline (the SSR SVG); from anywhere else they separate in depth.

const DEG = Math.PI / 180;
const DIST = 12; // camEnd distance to the seal centre
const FOV = 30 * DEG;
const T = Math.tan(FOV / 2);
const FILL = 0.8; // glyph ±1 → ±0.8 of the box (matches the SVG viewBox ±1.25)
const PLANE = FILL * DIST * T; // half-size of the glyph on the z = 0 plane

// Smooth 1D value noise in [-1, 1], deterministic.
function hash(i) {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
}
function noise1D(x) {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return hash(i) * (1 - u) + hash(i + 1) * u;
}

/** Build the 3D polylines once from the normalised contours (see scripts/build-seal.py). */
export function buildSeal(contours, { maxStep = 0.06 } = {}) {
  const cam = [0, 0, DIST];
  return contours.map((flat, ci) => {
    // Closed polyline, subdivided so depth can vary along long straight strokes.
    const pts = [];
    const n = flat.length / 2;
    for (let i = 0; i < n; i++) {
      const ax = flat[i * 2], ay = flat[i * 2 + 1];
      const j = (i + 1) % n;
      const bx = flat[j * 2], by = flat[j * 2 + 1];
      const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / maxStep));
      for (let s = 0; s < steps; s++) pts.push([ax + ((bx - ax) * s) / steps, ay + ((by - ay) * s) / steps]);
    }
    // Arc length along the contour (normalised glyph units). 枢's outline merges into two long contours,
    // so depth undulates per unit of arc length rather than per contour: neighbouring strokes separate.
    const lens = [0];
    for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const seed = ci * 7.31 + 1.7;
    return pts.map(([x, y], i) => {
      const q = [x * PLANE, -y * PLANE, 0]; // world: y up
      const r = [q[0] - cam[0], q[1] - cam[1], q[2] - cam[2]];
      const l = Math.hypot(r[0], r[1], r[2]);
      const d = 10 + 3.5 * noise1D(lens[i] * 1.3 + seed); // depth 6.5–13.5 along the sight ray
      return [cam[0] + (r[0] / l) * d, cam[1] + (r[1] / l) * d, cam[2] + (r[2] / l) * d];
    });
  });
}

/**
 * Project the seal for a camera orbiting the centre by (yaw, pitch) degrees into the anchor rect (css px).
 * Returns line segments [ax, ay, bx, by, ...] for closed polylines.
 */
export function projectSeal(polylines, rect, yawDeg, pitchDeg) {
  const yaw = yawDeg * DEG;
  const pitch = pitchDeg * DEG;
  const eye = [DIST * Math.sin(yaw) * Math.cos(pitch), DIST * Math.sin(pitch), DIST * Math.cos(yaw) * Math.cos(pitch)];
  // Camera basis looking at the origin with world up.
  const fwd = [-eye[0] / DIST, -eye[1] / DIST, -eye[2] / DIST];
  let right = [-fwd[2], 0, fwd[0]]; // fwd × world up (0, 1, 0)
  const rl = Math.hypot(right[0], right[1], right[2]);
  right = [right[0] / rl, right[1] / rl, right[2] / rl];
  const up = [right[1] * fwd[2] - right[2] * fwd[1], right[2] * fwd[0] - right[0] * fwd[2], right[0] * fwd[1] - right[1] * fwd[0]];
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const hx = rect.width / 2;
  const hy = rect.height / 2;
  const project = (p) => {
    const v = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]];
    const z = v[0] * fwd[0] + v[1] * fwd[1] + v[2] * fwd[2];
    const x = (v[0] * right[0] + v[1] * right[1] + v[2] * right[2]) / (z * T);
    const y = (v[0] * up[0] + v[1] * up[1] + v[2] * up[2]) / (z * T);
    return [cx + x * hx, cy - y * hy];
  };
  const segments = [];
  polylines.forEach((poly) => {
    const screen = poly.map(project);
    for (let i = 0; i < screen.length; i++) {
      const a = screen[i];
      const b = screen[(i + 1) % screen.length];
      segments.push(a[0], a[1], b[0], b[1]);
    }
  });
  return segments;
}

export const SEAL_START = { yaw: 18, pitch: 10 };
