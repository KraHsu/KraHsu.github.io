<script setup>
import { useContent } from "../content";

defineProps({ footnote: { type: Object, required: true } });
const { l } = useContent();
</script>

<template>
  <a class="footnote" :href="footnote.href" target="_blank" rel="noreferrer">
    <span class="footnote-label mono-label">{{ l(footnote.label) }}</span>
    <span class="footnote-text ext">{{ l(footnote.text) }}</span>
  </a>
</template>

<style scoped>
/* Whole row turns into an inverse block on hover (blog footnote / tag behaviour). */
.footnote { display: flex; justify-content: space-between; align-items: baseline; gap: 1.25rem; padding: .5rem .5rem; border-bottom: 1px solid var(--weak-color); transition: color var(--ease), background-color var(--ease); }
.footnote:first-child { border-top: 1px solid var(--weak-color); }
.footnote:hover { color: var(--background-color); background: var(--primary-color); }
.footnote:hover .footnote-label { color: inherit; }
.footnote-label { flex: none; }
@media (max-width: 640px) {
  .footnote { flex-direction: column; gap: 0; }
}
</style>
