// GLSL ES 3.00 programs for the concept canvas. Geometry arrives already projected to viewport CSS px
// (the CPU does the tiny amount of projection work), so the shaders only rasterise, mask and shade.
// Output is premultiplied: vec4(C·a, a). Paper colour never appears here; it is always the CSS background.

const MASK = /* glsl */ `
uniform float uDpr;
uniform float uCanvasH;
uniform vec4 uClip;        // CSS px: x0, y0, x1, y1
uniform float uClipFeather;
uniform vec4 uEx[8];       // exclusion rects (text) in CSS px
uniform int uExN;
uniform float uExPad;

vec2 cssCoord() { return vec2(gl_FragCoord.x, uCanvasH - gl_FragCoord.y) / uDpr; }

// 0 inside any text rect, smoothly ramping to 1 over uExPad outside it; also feathers the anchor edges.
float concealMask(vec2 p) {
  vec4 d = vec4(p.x - uClip.x, p.y - uClip.y, uClip.z - p.x, uClip.w - p.y);
  float m = smoothstep(0.0, uClipFeather, min(min(d.x, d.y), min(d.z, d.w)));
  for (int i = 0; i < 8; i++) {
    if (i >= uExN) break;
    vec2 q = max(max(uEx[i].xy - p, p - uEx[i].zw), 0.0);
    m *= smoothstep(0.0, uExPad, length(q));
  }
  return m;
}
`;

export const SHEET_VS = /* glsl */ `#version 300 es
in vec3 aPos;      // css px x, y, ndc depth
in float aAlpha;   // per-facet relative shading alpha
in vec4 aV0;       // valley crease 0 (css px endpoints)
in vec4 aV1;       // valley crease 1
in vec2 aVMask;
uniform vec2 uViewport;
flat out float vAlpha;
flat out vec4 vV0;
flat out vec4 vV1;
flat out vec2 vVMask;
void main() {
  gl_Position = vec4(aPos.x / uViewport.x * 2.0 - 1.0, 1.0 - aPos.y / uViewport.y * 2.0, aPos.z, 1.0);
  vAlpha = aAlpha;
  vV0 = aV0;
  vV1 = aV1;
  vVMask = aVMask;
}`;

export const SHEET_FS = /* glsl */ `#version 300 es
precision highp float;
flat in float vAlpha;
flat in vec4 vV0;
flat in vec4 vV1;
flat in vec2 vVMask;
uniform vec3 uColor;
uniform float uAO;   // max alpha of the narrow valley occlusion (0 in dark mode or when nearly flat)
${MASK}
out vec4 outColor;
float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h);
}
void main() {
  vec2 p = cssCoord();
  float a = vAlpha;
  if (uAO > 0.0) {
    float d = 1e6;
    if (vVMask.x > 0.5) d = min(d, segDist(p, vV0.xy, vV0.zw));
    if (vVMask.y > 0.5) d = min(d, segDist(p, vV1.xy, vV1.zw));
    a += uAO * (1.0 - smoothstep(0.0, 3.5, d));
  }
  a *= concealMask(p);
  outColor = vec4(uColor * a, a);
}`;

const PICK_HALF_WIDTH = /* glsl */ `
float pickHalfWidth(int t, vec4 hw) {
  if (t == 0) return hw.x;
  if (t == 1) return hw.y;
  if (t == 2) return hw.z;
  return hw.w;
}
`;

export const LINE_VS = /* glsl */ `#version 300 es
in vec3 aA;        // segment start: css px x, y, ndc depth
in vec3 aB;        // segment end
in float aSide;    // -1 / +1
in float aEnd;     // 0 at A, 1 at B
in float aType;    // 0 paper edge, 1 valley, 2 mountain, 3 seal
uniform vec2 uViewport;
uniform float uDpr;
uniform vec4 uTypeHalfWidth; // half-width in css px per type
out float vAcross;
out float vAlong;
flat out float vLen;
flat out float vType;
${PICK_HALF_WIDTH}
void main() {
  vec2 d = aB.xy - aA.xy;
  float len = length(d);
  vec2 dir = len > 1e-4 ? d / len : vec2(1.0, 0.0);
  vec2 nrm = vec2(-dir.y, dir.x);
  float hw = pickHalfWidth(int(aType + 0.5), uTypeHalfWidth);
  float w = hw + 1.0 / uDpr;
  vec2 p = mix(aA.xy, aB.xy, aEnd) + nrm * aSide * w;
  gl_Position = vec4(p.x / uViewport.x * 2.0 - 1.0, 1.0 - p.y / uViewport.y * 2.0, mix(aA.z, aB.z, aEnd), 1.0);
  vAcross = aSide * w;
  vAlong = aEnd * len;
  vLen = len;
  vType = aType;
}`;

export const LINE_FS = /* glsl */ `#version 300 es
precision highp float;
in float vAcross;
in float vAlong;
flat in float vLen;
flat in float vType;
uniform vec3 uColor0;     // type 0: paper edge (--primary-color)
uniform vec3 uColor1;     // type 1: valley (--weak-color)
uniform vec3 uColor2;     // type 2: mountain (--secondary-color)
uniform vec3 uColor3;     // type 3: seal (--primary-color)
uniform vec4 uTypeAlpha;  // alpha per type
uniform vec4 uTypeHalfWidth;
uniform bool uUseMask;
${MASK}
${PICK_HALF_WIDTH}
vec3 pickColor(int t) {
  if (t == 0) return uColor0;
  if (t == 1) return uColor1;
  if (t == 2) return uColor2;
  return uColor3;
}
out vec4 outColor;
void main() {
  int t = int(vType + 0.5);
  float hw = pickHalfWidth(t, uTypeHalfWidth);
  float d = abs(vAcross) * uDpr;
  float cov = clamp(hw * uDpr + 0.5 - d, 0.0, 1.0);
  float on = 1.0;
  if (t == 1) {
    // Valley: dashed, dash 4 / gap 3 (css px), centred on the segment.
    float s = mod(vAlong - vLen * 0.5 + 2.0, 7.0);
    on = step(s, 4.0);
  } else if (t == 2) {
    // Mountain: dash-dot, dash 6 / gap 2 / dot 1 / gap 2.
    float s = mod(vAlong - vLen * 0.5 + 3.0, 11.0);
    on = (s < 6.0 || (s >= 8.0 && s < 9.0)) ? 1.0 : 0.0;
  }
  float a = uTypeAlpha[t] * cov * on;
  if (uUseMask) a *= concealMask(cssCoord());
  vec3 col = pickColor(t);
  outColor = vec4(col * a, a);
}`;
