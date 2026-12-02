import { onBeforeUnmount, onMounted, ref } from "vue";

const STORAGE_KEY = "theme";
// Must match --background-color in styles.css so the browser chrome matches the page.
const THEME_COLORS = { light: "#eff1f5", dark: "#1e1e2e" };

// Module-level singleton: every caller shares one theme state and one set of listeners.
const theme = ref(null); // null until mounted, so the prerendered markup never depends on the reader's theme
const listeners = new Set();
let systemDark;
let users = 0;
let transitionSeq = 0;

function readStored() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored === "light" || stored === "dark" ? stored : null;
  } catch {
    return null;
  }
}

function writeStored(value) {
  try {
    if (value) localStorage.setItem(STORAGE_KEY, value);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // The choice just won't persist.
  }
}

// Order matters for the View Transition snapshot: attribute first, then listeners
// (the concept canvas recolours and redraws synchronously), then the browser chrome.
function apply(value) {
  document.documentElement.dataset.theme = value;
  listeners.forEach((listener) => listener(value));
  document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => meta.setAttribute("content", THEME_COLORS[value]));
  theme.value = value;
}

function onSystemChange(event) {
  if (!readStored()) apply(event.matches ? "dark" : "light");
}

/** Subscribe to theme changes; the callback runs inside the View Transition update. */
export function onThemeApply(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Toggle with the blog's expanding circle (ThemeSwitcher.astro): it grows from the button
 * into dark mode and shrinks back into it for light mode.
 * Landing back on the system preference clears the stored choice, so there is no separate "auto" state.
 */
function toggle(originEl) {
  const next = theme.value === "dark" ? "light" : "dark";
  const system = systemDark?.matches ? "dark" : "light";
  writeStored(next === system ? null : next);

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!document.startViewTransition || reducedMotion) {
    apply(next);
    return;
  }

  const root = document.documentElement;
  const seq = ++transitionSeq;
  root.classList.add("is-theme-transition");
  const transition = document.startViewTransition(() => apply(next));
  const rect = originEl?.getBoundingClientRect();
  const x = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
  const y = rect ? rect.top + rect.height / 2 : 0;
  transition.ready
    .then(() => {
      const path = [`circle(0% at ${x}px ${y}px)`, `circle(130% at ${x}px ${y}px)`];
      // Mirrors ThemeSwitcher.astro: into dark the old (light) snapshot sits on top and shrinks away;
      // into light the new snapshot grows out of the button. z-order is set in styles.css.
      root.animate(
        { clipPath: next === "dark" ? [...path].reverse() : path },
        {
          duration: 400,
          easing: "ease-in",
          fill: "forwards",
          pseudoElement: next === "dark" ? "::view-transition-old(root)" : "::view-transition-new(root)",
        },
      );
    })
    .catch(() => {});
  transition.finished.finally(() => {
    if (seq === transitionSeq) root.classList.remove("is-theme-transition");
  });
}

// The initial theme is resolved by the inline script in index.html; this keeps it in sync afterwards.
export function useTheme() {
  onMounted(() => {
    if (users++ === 0) {
      systemDark = window.matchMedia("(prefers-color-scheme: dark)");
      systemDark.addEventListener("change", onSystemChange);
    }
    if (theme.value === null) theme.value = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
  });
  onBeforeUnmount(() => {
    if (--users === 0) systemDark?.removeEventListener("change", onSystemChange);
  });

  return { theme, toggle };
}
