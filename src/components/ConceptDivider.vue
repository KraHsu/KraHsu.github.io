<script setup>
import { onBeforeUnmount, onMounted, ref } from "vue";
import { ridgeShading } from "../concept/light.js";

// The ridge's settled look is computed from the same light and normals as the WebGL paper, then drawn
// with CSS so it scrolls natively: reading the body never costs a canvas frame.
const RIDGE = ridgeShading(15);
const style = {
  "--ridge-light-upper": RIDGE.light.upper,
  "--ridge-light-lower": RIDGE.light.lower,
  "--ridge-dark-upper": RIDGE.dark.upper,
  "--ridge-dark-lower": RIDGE.dark.lower,
};

const root = ref(null);
const folded = ref(false);
let observer;

onMounted(() => {
  // Folds once (400ms) when it is fully in view, then stays still.
  observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      folded.value = true;
      observer.disconnect();
    },
    { threshold: 1 },
  );
  observer.observe(root.value);
});
onBeforeUnmount(() => observer?.disconnect());
</script>

<template>
  <div ref="root" class="concept-divider" :class="{ 'is-folded': folded }" :style="style" aria-hidden="true">
    <span class="ridge-half ridge-upper"></span>
    <span class="ridge-half ridge-lower"></span>
    <span class="ridge-crease"></span>
  </div>
</template>

<style scoped>
.concept-divider { position: relative; }
.ridge-half, .ridge-crease { position: absolute; inset-inline: var(--gutter); opacity: 0; }
/* Ends taper so the crease fades into the flat paper instead of stopping at a hard edge. */
.ridge-half, .ridge-crease { mask-image: linear-gradient(90deg, transparent, #000 15%, #000 85%, transparent); }
.ridge-upper { top: 0; height: 50%; }
.ridge-lower { top: 50%; height: 50%; }
:global([data-theme="light"]) .ridge-upper { background: color-mix(in srgb, var(--primary-color) calc(var(--ridge-light-upper) * 100%), transparent); }
:global([data-theme="light"]) .ridge-lower { background: color-mix(in srgb, var(--primary-color) calc(var(--ridge-light-lower) * 100%), transparent); }
:global([data-theme="dark"]) .ridge-upper { background: color-mix(in srgb, var(--weak-color) calc(var(--ridge-dark-upper) * 100%), transparent); }
:global([data-theme="dark"]) .ridge-lower { background: color-mix(in srgb, var(--weak-color) calc(var(--ridge-dark-lower) * 100%), transparent); }
/* Mountain fold, origami-diagram dash-dot: dash 6, gap 2, dot 1, gap 2 (1px, --weak-color, alpha .5). */
.ridge-crease {
  top: calc(50% - .5px);
  height: 1px;
  background: repeating-linear-gradient(90deg, var(--weak-color) 0 6px, transparent 6px 8px, var(--weak-color) 8px 9px, transparent 9px 11px);
}
.is-folded .ridge-half { opacity: 1; transition: opacity 400ms ease-out; }
.is-folded .ridge-crease { opacity: .5; transition: opacity 400ms ease-out; }
@media (prefers-contrast: more) {
  .is-folded .ridge-crease { opacity: .85; }
}

/* Without the concept (no WebGL2, or before it starts) the divider is the blog's dashed hairline. */
:global(html:not(.concept-ready)) .concept-divider::before {
  position: absolute;
  top: 50%;
  inset-inline: var(--gutter);
  border-top: 1px dashed var(--weak-color);
  content: "";
}
:global(html:not(.concept-ready)) .ridge-half,
:global(html:not(.concept-ready)) .ridge-crease { display: none; }
</style>
