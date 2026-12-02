// Reads the four ink/paper tokens for WebGL. Values are sRGB-encoded hex/255 on purpose:
// the default framebuffer is composited by the browser in sRGB, so linearising would make
// #5d5d5a render as roughly #1c1c1c and break the ΔL* calibration in light.js.

function parseColor(value) {
  const s = value.trim();
  if (s.startsWith("#")) {
    let hex = s.slice(1);
    if (hex.length === 3 || hex.length === 4) hex = [...hex].map((c) => c + c).join("");
    const n = Number.parseInt(hex.slice(0, 6), 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }
  const m = s.match(/rgba?\(([^)]+)\)/);
  if (m) {
    const [r, g, b] = m[1].split(/[\s,/]+/).filter(Boolean).map(Number.parseFloat);
    return [r / 255, g / 255, b / 255];
  }
  return [0, 0, 0];
}

export function readTokens() {
  const root = document.documentElement;
  const style = getComputedStyle(root);
  const get = (name) => parseColor(style.getPropertyValue(name));
  const theme = root.dataset.theme;
  const dark = theme ? theme === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
  return {
    mode: dark ? "dark" : "light",
    primary: get("--primary-color"),
    secondary: get("--secondary-color"),
    weak: get("--weak-color"),
    background: get("--background-color"),
  };
}
