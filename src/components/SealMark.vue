<script setup>
import sealPaths from "../concept/seal-paths.json";

// The same contours drive the WebGL anamorphic seal (src/concept/seal.js); at its final viewpoint the
// projection equals this SVG (glyph ±1 → ±0.8 of the box, hence the ±1.25 viewBox).
const d = sealPaths.contours
  .map((c) => {
    let s = `M${c[0]} ${c[1]}`;
    for (let i = 2; i < c.length; i += 2) s += `L${c[i]} ${c[i + 1]}`;
    return `${s}Z`;
  })
  .join("");
</script>

<template>
  <svg class="seal-svg" viewBox="-1.25 -1.25 2.5 2.5" width="128" height="128" aria-hidden="true" focusable="false">
    <path :d="d" fill="none" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke" stroke-linejoin="round" />
  </svg>
</template>

<style scoped>
.seal-svg { display: block; width: 100%; height: 100%; overflow: visible; }
</style>
