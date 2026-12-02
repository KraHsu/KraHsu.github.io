<script setup>
import { useContent } from "../../content";
import { useRepoStars } from "../../composables/useRepoStars";
import SectionHead from "../SectionHead.vue";
import SectionFootnote from "../SectionFootnote.vue";
import PaperCard from "./PaperCard.vue";

const props = defineProps({ section: { type: Object, required: true } });
const { l } = useContent();
const stars = useRepoStars(props.section.items.map((paper) => paper.repo).filter(Boolean));
</script>

<template>
  <section :id="section.id" v-reveal class="section papers-section reveal" data-concept-exclude>
    <SectionHead :section="section" />
    <div class="paper-list">
      <PaperCard v-for="paper in section.items" :key="paper.number" :paper="paper" :item-label="l(section.itemLabel)" :stars="stars[paper.repo]" />
    </div>
    <div v-if="section.footnotes?.length" class="footnotes">
      <SectionFootnote v-for="footnote in section.footnotes" :key="footnote.href" :footnote="footnote" />
    </div>
  </section>
</template>

<style scoped>
/* Cards are separated by space only; each card's three-line table carries the only heavy rules. */
.paper-list { display: flex; flex-direction: column; gap: 3rem; }
.footnotes { margin-top: 2rem; }
</style>
