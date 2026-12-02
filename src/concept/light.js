// Shared light and shading constants for the blind-emboss paper (pure math, safe during SSR).
// Screen space: x right, y down, z towards the reader. The page normal is Z = (0, 0, 1).

const raw = [-0.45, -0.55, 0.7]; // upper-left-front, i.e. normalize(-0.45, 0.55, 0.70) with y up
const len = Math.hypot(...raw);
export const LIGHT = raw.map((v) => v / len);

// Alpha caps calibrated in sRGB compositing: hero reads clearly as folded paper while dark stays well
// below half the weak–paper difference (0.5) so it never glows; section ridges remain whisper-quiet.
export const CAPS = {
  hero: { light: 0.16, dark: 0.3 },
  ridge: { light: 0.04, dark: 0.09 },
};
export const GAIN = {
  hero: { light: 0.32, dark: 0.62 },
  ridge: { light: 0.6, dark: 1.2 },
};

/** δ = N·L − Z·L: zero for any face parallel to the page, so flat paper is exactly invisible. */
export function relativeShade(n, l = LIGHT) {
  return n[0] * l[0] + n[1] * l[1] + n[2] * l[2] - l[2];
}

/** Light mode darkens faces turned away from the light; dark mode lifts faces turned towards it. */
export function shadeAlpha(delta, mode, kind) {
  const gain = GAIN[kind][mode];
  const cap = CAPS[kind][mode];
  const a = mode === "dark" ? delta * gain : -delta * gain;
  return Math.min(cap, Math.max(0, a));
}

export const smoothstep = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

/**
 * Section ridge: a strip folded once along its centre line by θ (mountain fold), so each half tilts by θ/2.
 * Returns the alpha of the upper and lower half for each theme.
 */
export function ridgeShading(thetaDeg = 15) {
  const half = (thetaDeg / 2) * (Math.PI / 180);
  const up = [0, -Math.sin(half), Math.cos(half)]; // upper half leans towards the top of the screen
  const down = [0, Math.sin(half), Math.cos(half)];
  const dUp = relativeShade(up);
  const dDown = relativeShade(down);
  return {
    light: { upper: shadeAlpha(dUp, "light", "ridge"), lower: shadeAlpha(dDown, "light", "ridge") },
    dark: { upper: shadeAlpha(dUp, "dark", "ridge"), lower: shadeAlpha(dDown, "dark", "ridge") },
  };
}
