<script setup>
import { useContent } from "../content";
import RichText from "./RichText.js";

const { site, l } = useContent();
const hero = site.hero;
</script>

<template>
  <section id="top" class="hero section">
    <div class="hero-copy" data-concept-exclude>
      <p class="eyebrow mono-label">{{ l(hero.eyebrow) }}</p>
      <RichText tag="h1" :text="l(hero.title)" />
      <p class="lede">{{ l(hero.lede) }}</p>
      <p class="subline mono-label">
        <template v-for="(tag, index) in hero.tags" :key="index"><span v-if="index > 0" class="dot"> · </span>{{ l(tag) }}</template>
      </p>
    </div>
    <!-- Blind-emboss paper (src/concept): the page's own paper folds here. No caption, no frame. -->
    <div class="hero-paper concept-anchor" data-concept="hero" aria-hidden="true"></div>
  </section>
</template>

<style scoped>
.hero { position: relative; min-height: 29rem; padding-top: 2.5rem; padding-bottom: 3.5rem; }
.hero-copy { position: relative; z-index: 1; max-width: 33rem; }
.eyebrow { margin-bottom: 1.25rem; }
/* 3.15rem keeps "Machines that move," on one line inside the 33rem copy block (Noto Serif 700), leaving clear room for the folded paper. */
h1 { margin-bottom: 1.5rem; font-size: clamp(2.4rem, 4.8vw, 3.15rem); line-height: 1.15; letter-spacing: 0; }
.lede { max-width: 32rem; margin-bottom: 1.25rem; }
.subline .dot { color: var(--weak-color); }
:lang(zh-CN) .lede { text-align: justify; }

/* Desktop: starts cleanly to the right of .hero-copy (33rem + gutter) and extends into the right margin. */
.hero-paper { position: absolute; top: 0; bottom: 0; left: 56%; right: calc(50% - 50vw); }

@media (max-width: 640px) {
  .hero { min-height: 0; padding-top: 1rem; padding-bottom: 1rem; }
  h1 { font-size: clamp(2.25rem, 10vw, 2.75rem); }
  /* Mobile: below the copy, never behind it. */
  .hero-paper { position: relative; left: auto; right: auto; width: 100%; aspect-ratio: 16 / 9; margin-top: 1.5rem; }
}
</style>
