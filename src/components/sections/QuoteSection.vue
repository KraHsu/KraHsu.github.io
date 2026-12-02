<script setup>
import { useContent } from "../../content";

defineProps({ section: { type: Object, required: true } });
const { l } = useContent();
</script>

<template>
  <section :id="section.id" v-reveal class="section quote-section reveal" data-concept-exclude>
    <span class="section-index mono-label">{{ section.number }} · {{ l(section.label).toLowerCase() }}</span>
    <p v-if="section.kicker" class="section-kicker mono-label">{{ l(section.kicker) }}</p>
    <blockquote>{{ l(section.quote) }}</blockquote>
    <p v-if="section.caption" class="quote-caption">{{ l(section.caption) }}</p>
    <a v-if="section.link" class="quote-link link ext" :href="section.link.href" target="_blank" rel="noreferrer">{{ l(section.link.text) }}</a>
  </section>
</template>

<style scoped>
/* The blog's blockquote: a 4px rule in --shadow-color, upright in both languages. */
blockquote { max-width: 40rem; margin: .75rem 0 1rem; padding-inline-start: 1rem; border-inline-start: 4px solid var(--shadow-color); font-size: 1.375rem; line-height: 1.6; }
.quote-caption { max-width: 38rem; margin-bottom: .75rem; color: var(--secondary-color); }
.quote-link { display: inline-block; }
</style>
