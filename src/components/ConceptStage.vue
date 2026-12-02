<script setup>
import { onBeforeUnmount, onMounted } from "vue";
import { onThemeApply } from "../composables/useTheme";

// Mounts the single WebGL2 concept canvas (src/concept) on the client only, so prerendering never touches WebGL.
// Without WebGL2 (or with ?no3d) the page keeps its static fallbacks.
let concept = null;
let stopTheme = null;
let observer = null;
let disposed = false;

onMounted(async () => {
  if (new URLSearchParams(window.location.search).has("no3d")) return;
  const { mountConcept, readTokens } = await import("../concept/index.js");
  if (disposed) return;
  const root = document.documentElement;
  concept = mountConcept({ onLost: () => root.classList.remove("concept-ready") });
  if (!concept) return;
  root.classList.add("concept-ready");

  const recolor = () => {
    concept.setTokens(readTokens());
    concept.renderNow();
  };
  // Runs inside the theme View Transition update, so the new snapshot already has the new ink.
  stopTheme = onThemeApply(recolor);
  // Fallback for theme changes that bypass useTheme (e.g. the system preference with no stored choice).
  observer = new MutationObserver(recolor);
  observer.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
});

onBeforeUnmount(() => {
  disposed = true;
  stopTheme?.();
  observer?.disconnect();
  concept?.dispose();
  document.documentElement.classList.remove("concept-ready");
});
</script>

<template>
  <span hidden></span>
</template>
