<script setup>
import { useI18n } from "vue-i18n";
import { useContent } from "../../content";
import { formatStars, useRepoStars } from "../../composables/useRepoStars";
import SectionHead from "../SectionHead.vue";
import SectionFootnote from "../SectionFootnote.vue";
import ContentImage from "../ContentImage.vue";

const props = defineProps({ section: { type: Object, required: true } });
const { t } = useI18n();
const { l } = useContent();
const stars = useRepoStars(props.section.items.map((project) => project.repo).filter(Boolean));
</script>

<template>
  <section :id="section.id" v-reveal class="section projects-section reveal" data-concept-exclude>
    <SectionHead :section="section" />
    <div class="project-grid">
      <a v-for="project in section.items" :key="project.number" class="project-item" :href="project.href" target="_blank" rel="noreferrer">
        <p class="project-meta mono-label">
          <span>{{ project.number }} · {{ l(section.itemLabel).toLowerCase() }}</span>
          <span v-if="stars[project.repo] !== undefined" class="stars" :title="t('a11y.stars')">★ {{ formatStars(stars[project.repo]) }}</span>
        </p>
        <ContentImage
          v-if="project.image"
          class="project-media"
          :class="{ 'media-decorative': project.image.decorative }"
          :image="project.image"
          :alt="l(project.image.alt) ?? t('a11y.image', { name: project.name })"
        />
        <h3><span class="project-name ext">{{ project.name }}</span></h3>
        <p class="project-description">{{ l(project.description) }}</p>
      </a>
    </div>
    <div v-if="section.footnotes?.length" class="footnotes">
      <SectionFootnote v-for="footnote in section.footnotes" :key="footnote.href" :footnote="footnote" />
    </div>
  </section>
</template>

<style scoped>
/* Jotting grid from the blog: no cards, one dashed rule under each entry. */
.project-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 1.25rem; align-items: start; }
.project-item { display: flex; flex-direction: column; padding-bottom: 1rem; border-bottom: 1px dashed var(--weak-color); }
.project-meta { display: flex; justify-content: space-between; gap: .75rem; }
.stars { white-space: nowrap; }
.project-media { margin: .5rem 0 .75rem; }
.project-item h3 { font-size: 1.25rem; }
.project-name { text-decoration: underline; text-decoration-color: transparent; text-decoration-thickness: .05em; text-underline-offset: .15em; transition: text-decoration-color var(--ease); }
.project-item:hover .project-name { text-decoration-color: currentColor; }
.project-description { margin-top: .25rem; font-size: .9375rem; color: var(--secondary-color); }
.footnotes { margin-top: 2rem; }
</style>
