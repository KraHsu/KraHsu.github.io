<script setup>
import { useContent } from "../../content";
import SectionHead from "../SectionHead.vue";
import RichText from "../RichText.js";

defineProps({ section: { type: Object, required: true } });
const { l } = useContent();
</script>

<template>
  <section :id="section.id" v-reveal class="section about-section reveal" data-concept-exclude>
    <SectionHead :section="section" />
    <div class="about-body">
      <!-- Paragraphs accept `[label](https://…)` links (e.g. advisors) plus the usual emphasis. -->
      <RichText v-for="(paragraph, index) in section.paragraphs" :key="index" tag="p" :text="l(paragraph)" />
    </div>
    <p v-if="section.interests?.length" class="interest-list mono-label">
      <template v-for="(interest, index) in section.interests" :key="index"><span v-if="index > 0" class="dot"> · </span>{{ l(interest) }}</template>
    </p>
  </section>
</template>

<style scoped>
.about-body { display: flex; flex-direction: column; gap: .8em; max-width: 42rem; }
.interest-list { margin-top: 2rem; }
.interest-list .dot { color: var(--weak-color); }
:lang(zh-CN) .about-body { text-align: justify; }
</style>
