// Miura-ori: a single-degree-of-freedom rigid fold. Every vertex follows from one fold angle θ ∈ [0°, 90°]
// (0 = flat, 90 = fully folded), using the closed form of Schenk & Guest (2013):
//   H = a·sinθ·sinγ
//   S = b·cosθ·tanγ / √(1 + cos²θ·tan²γ)
//   L = a·√(1 − sin²θ·sin²γ)
//   V = b / √(1 + cos²θ·tan²γ)
// Vertex (m, n): x = n·S, y = m·L + (n mod 2)·V, z = (m mod 2)·H.
// Every facet stays a planar parallelogram with sides a, b and angle γ, so the sheet never stretches.

const DEG = Math.PI / 180;

export function miuraDims(thetaDeg, a, b, gammaDeg) {
  const t = thetaDeg * DEG;
  const g = gammaDeg * DEG;
  const sinT = Math.sin(t);
  const cosT = Math.cos(t);
  const tanG = Math.tan(g);
  const sinG = Math.sin(g);
  const root = Math.sqrt(1 + cosT * cosT * tanG * tanG);
  return {
    H: a * sinT * sinG,
    S: (b * cosT * tanG) / root,
    L: a * Math.sqrt(1 - sinT * sinT * sinG * sinG),
    V: b / root,
  };
}

export const EDGE = 0;
export const VALLEY = 1;
export const MOUNTAIN = 2;

const sub = (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
const cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
const normalize = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

/**
 * Sheet of M × N facets. `positions(θ)` returns centred local coordinates (x right, y down, z towards the reader).
 * Facets and creases (with mountain/valley classification) are fixed topology.
 */
export function createMiura(M, N, { a = 44, b = 52, gamma = 68 } = {}) {
  const cols = N + 1;
  const id = (m, n) => m * cols + n;
  const facets = [];
  for (let m = 0; m < M; m++) for (let n = 0; n < N; n++) facets.push([id(m, n), id(m, n + 1), id(m + 1, n + 1), id(m + 1, n)]);

  function positions(thetaDeg, scale = 1) {
    const { H, S, L, V } = miuraDims(thetaDeg, a * scale, b * scale, gamma);
    const out = new Float32Array((M + 1) * cols * 3);
    const cx = (N * S) / 2;
    const cy = (M * L + V) / 2;
    const cz = H / 2;
    for (let m = 0; m <= M; m++) {
      for (let n = 0; n <= N; n++) {
        const i = id(m, n) * 3;
        out[i] = n * S - cx;
        out[i + 1] = m * L + (n % 2) * V - cy;
        out[i + 2] = (m % 2) * H - cz;
      }
    }
    return out;
  }

  // Classify creases once at a small fold: a crease is a mountain when the neighbouring facet falls away
  // from the reader relative to the first facet's plane (convex towards the reader), otherwise a valley.
  const probe = positions(10);
  const P = (i) => [probe[i * 3], probe[i * 3 + 1], probe[i * 3 + 2]];
  const facetNormal = (f) => {
    const nrm = normalize(cross(sub(P(f[1]), P(f[0])), sub(P(f[3]), P(f[0]))));
    return nrm[2] < 0 ? nrm.map((v) => -v) : nrm;
  };
  const centroid = (f) => {
    const c = [0, 0, 0];
    f.forEach((i) => {
      const p = P(i);
      c[0] += p[0] / 4;
      c[1] += p[1] / 4;
      c[2] += p[2] / 4;
    });
    return c;
  };

  const edgeMap = new Map();
  facets.forEach((f, fi) => {
    for (let k = 0; k < 4; k++) {
      const u = f[k];
      const v = f[(k + 1) % 4];
      const key = u < v ? `${u}:${v}` : `${v}:${u}`;
      if (!edgeMap.has(key)) edgeMap.set(key, { u: Math.min(u, v), v: Math.max(u, v), facets: [] });
      edgeMap.get(key).facets.push(fi);
    }
  });

  const edges = [...edgeMap.values()].map((e) => {
    if (e.facets.length < 2) return { u: e.u, v: e.v, type: EDGE, facets: e.facets };
    const f1 = facets[e.facets[0]];
    const f2 = facets[e.facets[1]];
    const s = dot(sub(centroid(f2), P(e.u)), facetNormal(f1));
    return { u: e.u, v: e.v, type: s < 0 ? MOUNTAIN : VALLEY, facets: e.facets };
  });

  // For each facet, the valley creases on its border (used for the narrow ambient occlusion).
  const facetValleys = facets.map(() => []);
  edges.forEach((e) => {
    if (e.type === VALLEY) e.facets.forEach((fi) => facetValleys[fi].push([e.u, e.v]));
  });

  return { M, N, facets, edges, facetValleys, positions, vertexCount: (M + 1) * cols };
}
