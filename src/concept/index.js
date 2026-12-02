// Concept stage: one native WebGL2 canvas (no three.js) for the blind-emboss Miura paper in the hero and the
// anamorphic footer seal. Section ridges are drawn with CSS (ConceptDivider.vue) from the same light model,
// so reading the body never costs a canvas frame.
//
// Rendering is on demand only: a frame is requested by scroll, pointer, resize, theme or a running spring,
// and the loop stops as soon as everything has settled (0 fps when idle).

import { createMiura, miuraDims } from "./miura.js";
import { LIGHT, CAPS, shadeAlpha, smoothstep } from "./light.js";
import { SHEET_VS, SHEET_FS, LINE_VS, LINE_FS } from "./shaders.js";
import { critical, underdamped, approach } from "./springs.js";
import { buildSeal, projectSeal, SEAL_START } from "./seal.js";
import { readTokens } from "./tokens.js";
import sealPaths from "./seal-paths.json";

export { readTokens };

const DEG = Math.PI / 180;
const THETA = { wide: 70, narrow: 54 }; // fold angle in the hero (θ ∈ [0°, 90°])
const GRID = { wide: [9, 12], narrow: [6, 9] }; // M × N facets (larger cells read clearly as folded sculpture)
const TILT = { x: -20, y: 15 }; // degrees at the hero pose, returning to 0 with θ
const PERSPECTIVE = 1150; // css px
const IMPULSE = 148.7; // deg/s → a ≈9° peak for ω = 10.5, ζ = 0.35
const SEAL_FORM_MS = 900;
const EXCLUDE_PAD = 16;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const easeOutCubic = (t) => 1 - (1 - t) ** 3;

function compile(gl, vs, fs) {
  const make = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || "shader compile failed");
    return s;
  };
  const p = gl.createProgram();
  gl.attachShader(p, make(gl.VERTEX_SHADER, vs));
  gl.attachShader(p, make(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "program link failed");
  const uniforms = {};
  const count = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < count; i++) {
    const info = gl.getActiveUniform(p, i);
    const name = info.name.replace(/\[0\]$/, "");
    uniforms[name] = gl.getUniformLocation(p, info.name);
  }
  return { program: p, uniforms };
}

function makeVao(gl, program, layout) {
  const vao = gl.createVertexArray();
  const buffer = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  const stride = layout.reduce((s, [, size]) => s + size, 0) * 4;
  let offset = 0;
  layout.forEach(([name, size]) => {
    const loc = gl.getAttribLocation(program, name);
    if (loc >= 0) {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, offset);
    }
    offset += size * 4;
  });
  gl.bindVertexArray(null);
  return { vao, buffer, floats: stride / 4 };
}

// Six vertices (two triangles) per line segment, expanded in screen space by the vertex shader.
const QUAD = [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]];
function pushSegment(out, o, ax, ay, az, bx, by, bz, type) {
  for (const [side, end] of QUAD) {
    out[o++] = ax; out[o++] = ay; out[o++] = az;
    out[o++] = bx; out[o++] = by; out[o++] = bz;
    out[o++] = side; out[o++] = end; out[o++] = type;
  }
  return o;
}

/**
 * Mount the concept canvas. Returns null when WebGL2 is unavailable (the page then keeps its
 * static fallbacks: flat paper, dashed dividers, SVG seal).
 */
export function mountConcept({ onLost } = {}) {
  const heroEl = document.querySelector('[data-concept="hero"]');
  const sealEl = document.querySelector('[data-concept="seal"]');
  if (!heroEl && !sealEl) return null;

  const canvas = document.createElement("canvas");
  canvas.className = "concept-canvas";
  canvas.setAttribute("aria-hidden", "true");
  Object.assign(canvas.style, {
    position: "fixed",
    inset: "0",
    width: "100%",
    height: "100%",
    zIndex: "-1",
    pointerEvents: "none",
    opacity: "0",
    transition: "opacity 150ms linear",
  });
  // preserveDrawingBuffer is fixed at creation: on-demand rendering keeps the last frame for View Transition snapshots.
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    premultipliedAlpha: true,
    antialias: true,
    depth: true,
    preserveDrawingBuffer: true,
    powerPreference: "low-power",
  });
  if (!gl) return null;

  let sheetProg, lineProg;
  try {
    sheetProg = compile(gl, SHEET_VS, SHEET_FS);
    lineProg = compile(gl, LINE_VS, LINE_FS);
  } catch (error) {
    console.warn("[concept] WebGL2 programs failed:", error);
    return null;
  }
  document.body.appendChild(canvas);

  const sheetVao = makeVao(gl, sheetProg.program, [["aPos", 3], ["aAlpha", 1], ["aV0", 4], ["aV1", 4], ["aVMask", 2]]);
  const lineVao = makeVao(gl, lineProg.program, [["aA", 3], ["aB", 3], ["aSide", 1], ["aEnd", 1], ["aType", 1]]);
  const sealVao = makeVao(gl, lineProg.program, [["aA", 3], ["aB", 3], ["aSide", 1], ["aEnd", 1], ["aType", 1]]);

  const media = {
    reduced: window.matchMedia("(prefers-reduced-motion: reduce)"),
    fine: window.matchMedia("(hover: hover) and (pointer: fine)"),
    narrow: window.matchMedia("(max-width: 640px)"),
    contrast: window.matchMedia("(prefers-contrast: more)"),
  };

  let tokens = readTokens();
  let dpr = 1;
  let vw = 0;
  let vh = 0;
  let rafId = 0;
  let last = 0;
  let lost = false;
  let shown = false;

  // ------------------------------------------------------------------ hero paper state
  const hero = {
    layout: null, // "wide" | "narrow"
    sheet: null,
    scale: 1,
    scaleKey: "",
    theta: { x: 0, v: 0 },
    imp: { x: 0, v: 0 },
    light: { az: 0, el: 0 },
    lightTarget: { az: 0, el: 0 },
    view: { yaw: 0, pitch: 0 },
    viewTarget: { yaw: 0, pitch: 0 },
    leaving: false,
    drawn: false,
    sheetData: null,
    lineData: null,
  };

  function heroLayout() {
    const layout = media.narrow.matches ? "narrow" : "wide";
    if (layout !== hero.layout) {
      hero.layout = layout;
      const [M, N] = GRID[layout];
      hero.sheet = createMiura(M, N);
      hero.sheetData = new Float32Array(M * N * 6 * sheetVao.floats);
      hero.lineData = new Float32Array(hero.sheet.edges.length * 6 * lineVao.floats);
      hero.scaleKey = "";
    }
    return layout;
  }

  function flatProgress() {
    if (media.reduced.matches) return 0;
    const flatEl = document.querySelector("[data-concept-flat]");
    const para = flatEl?.querySelector("p") ?? flatEl;
    if (!para) return 0;
    const top = para.getBoundingClientRect().top + window.scrollY;
    // Fully flat (with a margin for the spring) by the time the first paragraph reaches 75% of the viewport.
    const distance = Math.max((top - 0.75 * vh) * 0.9, 0.25 * vh);
    return clamp(window.scrollY / distance, 0, 1);
  }

  function heroTarget() {
    const max = THETA[heroLayout()];
    return max * (1 - easeInOutCubic(flatProgress()));
  }

  function heroVisible(rect) {
    return rect.width > 0 && rect.bottom > 0 && rect.top < vh;
  }

  function updateHero(dt) {
    if (!heroEl) return false;
    const rect = heroEl.getBoundingClientRect();
    const max = THETA[heroLayout()];
    const target = heroTarget();
    if (media.reduced.matches) {
      hero.theta.x = max;
      hero.theta.v = 0;
      hero.imp.x = hero.imp.v = 0;
      hero.light.az = hero.light.el = 0;
      hero.view.yaw = hero.view.pitch = 0;
      return false;
    }
    if (!heroVisible(rect)) {
      // Off screen: settle instantly instead of animating something nobody sees.
      hero.theta.x = target;
      hero.theta.v = 0;
      hero.imp.x = hero.imp.v = 0;
      hero.view.yaw = hero.view.pitch = 0;
      return false;
    }
    critical(hero.theta, target, 6, dt);
    underdamped(hero.imp, 10.5, 0.35, dt);
    const tau = hero.leaving ? 0.8 : 0.35;
    hero.light.az = approach(hero.light.az, hero.lightTarget.az, dt, tau);
    hero.light.el = approach(hero.light.el, hero.lightTarget.el, dt, tau);
    hero.view.yaw = approach(hero.view.yaw, hero.viewTarget.yaw, dt, tau);
    hero.view.pitch = approach(hero.view.pitch, hero.viewTarget.pitch, dt, tau);
    return (
      Math.abs(hero.theta.x - target) > 0.02 ||
      Math.abs(hero.theta.v) > 0.05 ||
      Math.abs(hero.imp.x) > 0.02 ||
      Math.abs(hero.imp.v) > 0.05 ||
      Math.abs(hero.light.az - hero.lightTarget.az) > 0.02 ||
      Math.abs(hero.light.el - hero.lightTarget.el) > 0.02 ||
      Math.abs(hero.view.yaw - hero.viewTarget.yaw) > 0.02 ||
      Math.abs(hero.view.pitch - hero.viewTarget.pitch) > 0.02
    );
  }

  function lightVector() {
    const az = Math.atan2(LIGHT[1], LIGHT[0]) + hero.light.az * DEG;
    const el = Math.asin(LIGHT[2]) + hero.light.el * DEG;
    return [Math.cos(el) * Math.cos(az), Math.cos(el) * Math.sin(az), Math.sin(el)];
  }

  function excludeRects(clip, skipEl = null) {
    const rects = [];
    document.querySelectorAll("[data-concept-exclude]").forEach((el) => {
      if (el === skipEl) return;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;
      if (r.right < clip[0] - EXCLUDE_PAD || r.left > clip[2] + EXCLUDE_PAD || r.bottom < clip[1] - EXCLUDE_PAD || r.top > clip[3] + EXCLUDE_PAD) return;
      if (rects.length < 8) rects.push([r.left, r.top, r.right, r.bottom]);
    });
    return rects;
  }

  function setMaskUniforms(prog, clip, feather, rects) {
    const u = prog.uniforms;
    gl.uniform1f(u.uDpr, dpr);
    gl.uniform1f(u.uCanvasH, canvas.height);
    gl.uniform4f(u.uClip, clip[0], clip[1], clip[2], clip[3]);
    gl.uniform1f(u.uClipFeather, feather);
    const flat = new Float32Array(32);
    rects.forEach((r, i) => flat.set(r, i * 4));
    gl.uniform4fv(u.uEx, flat);
    gl.uniform1i(u.uExN, rects.length);
    gl.uniform1f(u.uExPad, EXCLUDE_PAD);
  }

  function scissorTo(clip) {
    const x0 = clamp(Math.floor(clip[0] * dpr), 0, canvas.width);
    const x1 = clamp(Math.ceil(clip[2] * dpr), 0, canvas.width);
    const y0 = clamp(Math.floor(clip[1] * dpr), 0, canvas.height);
    const y1 = clamp(Math.ceil(clip[3] * dpr), 0, canvas.height);
    if (x1 <= x0 || y1 <= y0) return false;
    gl.scissor(x0, canvas.height - y1, x1 - x0, y1 - y0);
    return true;
  }

  function drawHero() {
    hero.drawn = false;
    if (!heroEl) return;
    const rect = heroEl.getBoundingClientRect();
    if (!heroVisible(rect)) return;
    const layout = heroLayout();
    const max = THETA[layout];
    const theta = clamp(hero.theta.x + hero.imp.x, 0, 89);
    if (theta < 0.05) return;

    const { sheet } = hero;
    // On desktop, start the straight left feather cleanly past .hero-copy (+16px) so the entire vertical
    // strip behind the copy is strictly alpha = 0 without .hero-copy's shorter height notching the left edge.
    const heroCopyEl = layout === "wide" ? heroEl.parentElement?.querySelector(".hero-copy") : null;
    const leftEdge = heroCopyEl ? Math.max(rect.left, heroCopyEl.getBoundingClientRect().right + EXCLUDE_PAD) : rect.left;
    const availW = Math.max(rect.right - leftEdge, 0);
    if (availW < 24) return;
    // Anchor the sheet to the in-column right zone (capped at 560px on ultrawide screens) so it sits
    // prominently inside the 1000px column + margin bleed rather than drifting off to the far screen edge.
    const stageW = layout === "wide" ? Math.min(availW, 560) : rect.width;
    const key = `${layout}:${Math.round(stageW)}x${Math.round(rect.height)}`;
    if (key !== hero.scaleKey) {
      const d = miuraDims(max, 44, 52, 68);
      const sx = (stageW * 1.05) / (sheet.N * d.S);
      const sy = (rect.height * 0.92) / (sheet.M * d.L + d.V);
      hero.scale = clamp(Math.min(sx, sy), 0.65, 1.85);
      hero.scaleKey = key;
    }

    const pos = sheet.positions(theta, hero.scale);
    const f = theta / max;
    const ax = (TILT.x + hero.view.pitch) * f * DEG;
    const ay = (TILT.y + hero.view.yaw) * f * DEG;
    const cosX = Math.cos(ax), sinX = Math.sin(ax), cosY = Math.cos(ay), sinY = Math.sin(ay);
    const cx = leftEdge + stageW * (layout === "wide" ? 0.54 : 0.5);
    const cy = rect.top + rect.height / 2;

    // Rotate (x then y) and project to viewport css px; keep rotated coordinates for normals.
    const count = sheet.vertexCount;
    const rot = new Float32Array(count * 3);
    const scr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
      const y1 = y * cosX - z * sinX;
      const z1 = y * sinX + z * cosX;
      const x2 = x * cosY + z1 * sinY;
      const z2 = -x * sinY + z1 * cosY;
      rot[i * 3] = x2; rot[i * 3 + 1] = y1; rot[i * 3 + 2] = z2;
      const k = PERSPECTIVE / (PERSPECTIVE - z2);
      scr[i * 3] = cx + x2 * k;
      scr[i * 3 + 1] = cy + y1 * k;
      scr[i * 3 + 2] = -z2 / 2000;
    }

    const L = lightVector();
    const mode = tokens.mode;
    const out = hero.sheetData;
    let o = 0;
    sheet.facets.forEach((fc, fi) => {
      const p0 = fc[0] * 3, p1 = fc[1] * 3, p3 = fc[3] * 3;
      const ux = rot[p1] - rot[p0], uy = rot[p1 + 1] - rot[p0 + 1], uz = rot[p1 + 2] - rot[p0 + 2];
      const vx = rot[p3] - rot[p0], vy = rot[p3 + 1] - rot[p0 + 1], vz = rot[p3 + 2] - rot[p0 + 2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl; ny /= nl; nz /= nl;
      if (nz < 0) { nx = -nx; ny = -ny; nz = -nz; } // paper is two-sided
      const delta = nx * L[0] + ny * L[1] + nz * L[2] - L[2];
      const alpha = 1 - nz < 1e-3 ? 0 : shadeAlpha(delta, mode, "hero");
      const valleys = sheet.facetValleys[fi];
      const v0 = valleys[0], v1 = valleys[1];
      const seg = (e) => (e ? [scr[e[0] * 3], scr[e[0] * 3 + 1], scr[e[1] * 3], scr[e[1] * 3 + 1]] : [0, 0, 0, 0]);
      const s0 = seg(v0), s1 = seg(v1);
      for (const vi of [fc[0], fc[1], fc[2], fc[0], fc[2], fc[3]]) {
        out[o++] = scr[vi * 3]; out[o++] = scr[vi * 3 + 1]; out[o++] = scr[vi * 3 + 2];
        out[o++] = alpha;
        out[o++] = s0[0]; out[o++] = s0[1]; out[o++] = s0[2]; out[o++] = s0[3];
        out[o++] = s1[0]; out[o++] = s1[1]; out[o++] = s1[2]; out[o++] = s1[3];
        out[o++] = v0 ? 1 : 0; out[o++] = v1 ? 1 : 0;
      }
    });

    const lines = hero.lineData;
    let lo = 0;
    const lift = 0.75 / 2000; // draw creases a hair in front of their facets
    sheet.edges.forEach((e) => {
      const a = e.u * 3, b = e.v * 3;
      lo = pushSegment(lines, lo, scr[a], scr[a + 1], scr[a + 2] - lift, scr[b], scr[b + 1], scr[b + 2] - lift, e.type);
    });

    // Clip to leftEdge..viewport right on desktop so the left fade is one straight vertical feather
    // with zero notches; skip heroCopyEl from excludeRects on wide since x <= copy.right + 16 is already 0.
    const clip = [leftEdge, rect.top, layout === "wide" ? vw + 1000 : rect.right, rect.bottom];
    const feather = layout === "wide" ? 48 : 24;
    if (!scissorTo(clip)) return;
    const rects = excludeRects(clip, heroCopyEl);

    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);

    gl.useProgram(sheetProg.program);
    const su = sheetProg.uniforms;
    gl.uniform2f(su.uViewport, vw, vh);
    const color = mode === "dark" ? tokens.weak : tokens.primary;
    gl.uniform3f(su.uColor, color[0], color[1], color[2]);
    gl.uniform1f(su.uAO, mode === "dark" ? 0 : 0.55 * CAPS.hero.light * smoothstep(10, 60, theta));
    setMaskUniforms(sheetProg, clip, feather, rects);
    gl.bindVertexArray(sheetVao.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, sheetVao.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, out.subarray(0, o), gl.DYNAMIC_DRAW);
    gl.drawArrays(gl.TRIANGLES, 0, o / sheetVao.floats);

    // Three-tier architectural drafting creases: paper edge (1.4px primary), mountain dash-dot (1.25px secondary), valley dashed (1px weak).
    gl.depthMask(false);
    gl.useProgram(lineProg.program);
    const lu = lineProg.uniforms;
    const k = smoothstep(4, 40, theta);
    const strong = media.contrast.matches;
    gl.uniform2f(lu.uViewport, vw, vh);
    gl.uniform4f(lu.uTypeHalfWidth, 0.7, 0.5, 0.625, 0.5);
    gl.uniform3f(lu.uColor0, tokens.primary[0], tokens.primary[1], tokens.primary[2]);
    gl.uniform3f(lu.uColor1, tokens.weak[0], tokens.weak[1], tokens.weak[2]);
    gl.uniform3f(lu.uColor2, tokens.secondary[0], tokens.secondary[1], tokens.secondary[2]);
    gl.uniform3f(lu.uColor3, tokens.primary[0], tokens.primary[1], tokens.primary[2]);
    gl.uniform4f(lu.uTypeAlpha, (strong ? 0.85 : 0.62) * k, (strong ? 0.95 : 0.84) * k, (strong ? 0.98 : 0.9) * k, 1);
    gl.uniform1i(lu.uUseMask, 1);
    setMaskUniforms(lineProg, clip, feather, rects);
    gl.bindVertexArray(lineVao.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, lineVao.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, lines.subarray(0, lo), gl.DYNAMIC_DRAW);
    gl.drawArrays(gl.TRIANGLES, 0, lo / lineVao.floats);
    gl.disable(gl.DEPTH_TEST);
    hero.drawn = true;
  }

  // ------------------------------------------------------------------ footer seal state
  const sealSvg = sealEl?.querySelector("svg");
  const seal = {
    polylines: sealEl ? buildSeal(sealPaths.contours) : null,
    state: "svg", // svg | waiting | forming | hover
    start: 0,
    yaw: 0,
    pitch: 0,
    target: { yaw: 0, pitch: 0 },
    data: null,
  };

  const sealEnabled = () => Boolean(sealEl) && !media.reduced.matches && !media.narrow.matches;
  const setSvgVisible = (visible) => {
    if (sealSvg) sealSvg.style.visibility = visible ? "" : "hidden";
  };
  function sealFraction() {
    const r = sealEl.getBoundingClientRect();
    if (r.height === 0) return 0;
    return clamp((Math.min(r.bottom, vh) - Math.max(r.top, 0)) / r.height, 0, 1);
  }

  function updateSeal(now, dt) {
    if (!sealEl) return false;
    if (!sealEnabled()) {
      if (seal.state !== "svg") {
        seal.state = "svg";
        setSvgVisible(true);
      }
      return false;
    }
    if (seal.state === "waiting" && sealFraction() >= 0.6) {
      seal.state = "forming";
      seal.start = now;
    }
    if (seal.state === "forming") {
      const u = clamp((now - seal.start) / SEAL_FORM_MS, 0, 1);
      const e = easeOutCubic(u);
      seal.yaw = SEAL_START.yaw * (1 - e);
      seal.pitch = SEAL_START.pitch * (1 - e);
      if (u >= 1) {
        seal.state = "svg";
        seal.yaw = seal.pitch = 0;
        setSvgVisible(true);
        return false;
      }
      return true;
    }
    if (seal.state === "hover") {
      seal.yaw = approach(seal.yaw, seal.target.yaw, dt, 0.35);
      seal.pitch = approach(seal.pitch, seal.target.pitch, dt, 0.35);
      const resting = seal.target.yaw === 0 && seal.target.pitch === 0;
      if (resting && Math.abs(seal.yaw) < 0.02 && Math.abs(seal.pitch) < 0.02) {
        seal.state = "svg";
        seal.yaw = seal.pitch = 0;
        setSvgVisible(true);
        return false;
      }
      return true;
    }
    return false;
  }

  function drawSeal() {
    if (!sealEl || (seal.state !== "forming" && seal.state !== "hover")) return;
    const rect = sealEl.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > vh) return;
    const segs = projectSeal(seal.polylines, rect, seal.yaw, seal.pitch);
    const n = segs.length / 4;
    if (!seal.data || seal.data.length < n * 6 * sealVao.floats) seal.data = new Float32Array(n * 6 * sealVao.floats);
    let o = 0;
    for (let i = 0; i < segs.length; i += 4) o = pushSegment(seal.data, o, segs[i], segs[i + 1], 0, segs[i + 2], segs[i + 3], 0, 3);
    const pad = 48; // dispersed lines may leave the box a little
    const clip = [rect.left - pad, rect.top - pad, rect.right + pad, rect.bottom + pad];
    if (!scissorTo(clip)) return;
    gl.useProgram(lineProg.program);
    const lu = lineProg.uniforms;
    gl.uniform2f(lu.uViewport, vw, vh);
    gl.uniform4f(lu.uTypeHalfWidth, 0.7, 0.5, 0.625, 0.5);
    gl.uniform3f(lu.uColor3, tokens.primary[0], tokens.primary[1], tokens.primary[2]);
    gl.uniform4f(lu.uTypeAlpha, 0, 0, 0, 1);
    gl.uniform1i(lu.uUseMask, 0);
    setMaskUniforms(lineProg, clip, 1, []);
    gl.bindVertexArray(sealVao.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, sealVao.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, seal.data.subarray(0, o), gl.DYNAMIC_DRAW);
    gl.drawArrays(gl.TRIANGLES, 0, o / sealVao.floats);
  }

  // ------------------------------------------------------------------ frame loop
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    vw = window.innerWidth;
    vh = window.innerHeight;
    const w = Math.round(vw * dpr);
    const h = Math.round(vh * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  }

  function render() {
    if (lost) return;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.SCISSOR_TEST);
    gl.clearColor(0, 0, 0, 0);
    gl.clearDepth(1);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.enable(gl.SCISSOR_TEST);
    drawHero();
    drawSeal();
    gl.disable(gl.SCISSOR_TEST);
    gl.bindVertexArray(null);
    if (!shown) {
      shown = true;
      requestAnimationFrame(() => (canvas.style.opacity = "1"));
    }
  }

  function frame(now) {
    rafId = 0;
    const dt = last ? clamp((now - last) / 1000, 1 / 240, 1 / 20) : 1 / 60;
    last = now;
    const heroBusy = updateHero(dt);
    const sealBusy = updateSeal(now, dt);
    render();
    if (heroBusy || sealBusy) request();
    else last = 0;
  }

  function request() {
    if (!rafId && !lost) rafId = requestAnimationFrame(frame);
  }

  // Would a frame change anything right now? Keeps scrolling through the body at 0 GPU frames.
  function wanted() {
    if (heroEl) {
      const rect = heroEl.getBoundingClientRect();
      if (heroVisible(rect)) {
        if (media.reduced.matches || hero.drawn || heroTarget() > 0.05 || hero.theta.x > 0.05) return true;
      } else if (hero.drawn) return true;
    }
    if (sealEl && sealEnabled()) {
      if (seal.state === "forming" || seal.state === "hover") return true;
      if (seal.state === "waiting" && sealFraction() >= 0.6) return true;
    }
    return false;
  }

  const onScroll = () => {
    if (wanted()) request();
  };
  const onResize = () => {
    resize();
    request();
  };

  // Hero: full-viewport pointer movement bends the light (±22° / ±14°) and sways the angle (±4° / ±3°)
  // whenever the hero is visible and folded; once flattened for reading, pointer moves cost 0 frames.
  const onHeroMove = (event) => {
    if (!heroEl || event.pointerType === "touch" || !media.fine.matches || media.reduced.matches) return;
    if (!heroVisible(heroEl.getBoundingClientRect()) || (hero.theta.x <= 0.05 && heroTarget() <= 0.05)) return;
    const u = clamp(event.clientX / Math.max(vw, 1), 0, 1);
    const v = clamp(event.clientY / Math.max(vh, 1), 0, 1);
    hero.leaving = false;
    hero.lightTarget.az = (u - 0.5) * 2 * 22;
    hero.lightTarget.el = (0.5 - v) * 2 * 14;
    hero.viewTarget.yaw = (u - 0.5) * 2 * 4;
    hero.viewTarget.pitch = (0.5 - v) * 2 * 3;
    request();
  };
  const onHeroLeave = () => {
    hero.leaving = true;
    hero.lightTarget.az = 0;
    hero.lightTarget.el = 0;
    hero.viewTarget.yaw = 0;
    hero.viewTarget.pitch = 0;
    if (heroEl && heroVisible(heroEl.getBoundingClientRect()) && hero.theta.x > 0.05) request();
  };
  const onHeroClick = () => {
    if (media.reduced.matches) return;
    hero.imp.v += IMPULSE;
    request();
  };

  // Seal: a slight camera offset reveals that the outline lives in depth.
  const onSealMove = (event) => {
    if (!sealEnabled() || !media.fine.matches || seal.state === "waiting" || seal.state === "forming") return;
    const r = sealEl.getBoundingClientRect();
    const u = clamp((event.clientX - r.left) / r.width, 0, 1);
    const v = clamp((event.clientY - r.top) / r.height, 0, 1);
    seal.target.yaw = (u - 0.5) * 2 * 3;
    seal.target.pitch = (v - 0.5) * 2 * 3;
    if (seal.state === "svg") {
      seal.state = "hover";
      setSvgVisible(false);
    }
    request();
  };
  const onSealLeave = () => {
    seal.target.yaw = 0;
    seal.target.pitch = 0;
    if (seal.state === "hover") request();
  };

  const onLostContext = (event) => {
    event.preventDefault();
    lost = true;
    cancelAnimationFrame(rafId);
    rafId = 0;
    canvas.style.opacity = "0";
    setSvgVisible(true);
    onLost?.();
  };

  resize();
  // Start where the reader already is: no fold-in animation on load.
  if (heroEl) hero.theta.x = media.reduced.matches ? THETA[heroLayout()] : heroTarget();
  if (sealEl && sealEnabled() && sealFraction() < 0.6) {
    seal.state = "waiting";
    setSvgVisible(false);
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onResize);
  window.addEventListener("pointermove", onHeroMove, { passive: true });
  document.documentElement.addEventListener("pointerleave", onHeroLeave);
  window.addEventListener("blur", onHeroLeave);
  heroEl?.addEventListener("click", onHeroClick);
  sealEl?.addEventListener("pointermove", onSealMove);
  sealEl?.addEventListener("pointerleave", onSealLeave);
  canvas.addEventListener("webglcontextlost", onLostContext);
  Object.values(media).forEach((m) => m.addEventListener("change", onResize));
  request();

  return {
    canvas,
    /** Recolour from the current CSS tokens (call after data-theme changes). */
    setTokens(next) {
      tokens = next;
    },
    /** Draw synchronously, e.g. inside a View Transition update callback. */
    renderNow() {
      render();
      gl.flush();
    },
    /** Snapshot of the internal state, for debugging and QA. */
    inspect() {
      return {
        theta: hero.theta.x + hero.imp.x,
        target: heroEl ? heroTarget() : 0,
        heroDrawn: hero.drawn,
        seal: seal.state,
        animating: Boolean(rafId),
        mode: tokens.mode,
      };
    },
    dispose() {
      cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onHeroMove);
      document.documentElement.removeEventListener("pointerleave", onHeroLeave);
      window.removeEventListener("blur", onHeroLeave);
      heroEl?.removeEventListener("click", onHeroClick);
      sealEl?.removeEventListener("pointermove", onSealMove);
      sealEl?.removeEventListener("pointerleave", onSealLeave);
      canvas.removeEventListener("webglcontextlost", onLostContext);
      Object.values(media).forEach((m) => m.removeEventListener("change", onResize));
      setSvgVisible(true);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      canvas.remove();
    },
  };
}
