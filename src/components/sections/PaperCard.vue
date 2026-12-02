<script setup>
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { useContent } from "../../content";
import { formatStars } from "../../composables/useRepoStars";
import ContentImage from "../ContentImage.vue";

const props = defineProps({
  paper: { type: Object, required: true },
  itemLabel: { type: String, required: true },
  stars: { type: Number, default: undefined },
});
const { t } = useI18n();
const { l } = useContent();

const BUILT_IN_LABELS = ["context", "date", "venue"];
const metaLabel = (label) => (BUILT_IN_LABELS.includes(label) ? t(`paper.${label}`) : l(label));

// Collapse long author lists, but never hide the site owner.
const authors = computed(() => props.paper.authors ?? []);
const visibleAuthors = computed(() => {
  const selfIndex = authors.value.findIndex((author) => author.self);
  return props.paper.visibleAuthors ?? Math.max(5, selfIndex + 1);
});
const hiddenCount = computed(() => Math.max(0, authors.value.length - visibleAuthors.value));
const showAllAuthors = ref(false);
const authorsId = computed(() => `authors-${props.paper.number}`);
</script>

<template>
  <article class="paper-card">
    <p class="paper-top mono-label">
      <span>{{ paper.number }} · {{ itemLabel.toLowerCase() }}</span>
      <span v-if="stars !== undefined" class="stars" :title="t('a11y.stars')">★ {{ formatStars(stars) }}</span>
    </p>
    <h3><a class="paper-title link ext" :href="paper.href" target="_blank" rel="noreferrer">{{ paper.title }}</a></h3>
    <!-- Evidence image: original colours, no backdrop or inner frame. -->
    <a v-if="paper.image" class="project-media paper-media" :href="paper.href" target="_blank" rel="noreferrer" :aria-label="t('a11y.repo', { name: paper.title })">
      <ContentImage :image="paper.image" :alt="l(paper.image.alt) ?? t('a11y.image', { name: paper.title })" />
    </a>
    <p class="paper-description">{{ l(paper.description) }}</p>
    <!-- Academic three-line table: 3px rules top and bottom, 2px under the first row, 1px between rows. -->
    <dl v-if="authors.length || paper.meta?.length" class="paper-meta">
      <div v-if="authors.length" class="paper-meta-row">
        <dt class="paper-meta-label">{{ t("paper.authors") }}</dt>
        <dd class="paper-meta-value author-list">
          <span :id="authorsId">
            <span v-for="(author, index) in authors" v-show="showAllAuthors || index < visibleAuthors" :key="author.name"><template v-if="index > 0"> · </template><component :is="author.self ? 'strong' : 'span'">{{ author.name }}<sup v-if="author.marks">{{ author.marks }}</sup></component></span>
          </span>
          <button v-if="hiddenCount" type="button" class="author-toggle" :aria-controls="authorsId" :aria-expanded="showAllAuthors" @click="showAllAuthors = !showAllAuthors">
            {{ showAllAuthors ? t("paper.fewerAuthors") : t("paper.moreAuthors", { n: hiddenCount }) }}
          </button>
          <span v-if="paper.authorNotes" class="author-key mono-label">{{ l(paper.authorNotes) }}</span>
        </dd>
      </div>
      <div v-for="(row, index) in paper.meta" :key="index" class="paper-meta-row">
        <dt class="paper-meta-label">{{ metaLabel(row.label) }}</dt>
        <dd class="paper-meta-value">
          {{ row.text ? `${l(row.text)} ` : "" }}
          <a v-if="row.link" class="link ext" :href="row.link.href" target="_blank" rel="noreferrer">{{ l(row.link.text) }}</a>
        </dd>
      </div>
    </dl>
  </article>
</template>

<style scoped>
.paper-card { display: flex; flex-direction: column; }
.paper-top { display: flex; justify-content: space-between; gap: .75rem; margin-bottom: .25rem; }
.stars { white-space: nowrap; }
.paper-card h3 { font-size: 1.5rem; }
.paper-media { margin: 1rem 0; }
.paper-media :deep(img) { max-height: 8rem; width: auto; max-width: 100%; }
.paper-description { max-width: 42rem; }

.paper-meta { --label-width: 6.5rem; margin: 1.5rem 0 0; border-top: 3px solid var(--primary-color); border-bottom: 3px solid var(--primary-color); }
.paper-meta-row { display: grid; grid-template-columns: var(--label-width) minmax(0, 1fr); align-items: baseline; gap: 1rem; padding: .5rem 0; border-bottom: 1px solid var(--weak-color); }
.paper-meta-row:first-child { border-bottom: 2px solid var(--primary-color); }
.paper-meta-row:last-child { border-bottom: 0; }
.paper-meta-label { font: .75rem/1.75 var(--font-mono); color: var(--secondary-color); }
.paper-meta-value { margin: 0; font-size: .9375rem; }
.author-list { display: block; }
.author-list strong { font-weight: bold; }
.author-list sup { color: var(--secondary-color); font: .625rem var(--font-mono); }
.author-toggle { margin-left: .5rem; padding: 0 .25rem; border: 0; font: .75rem var(--font-mono); background: none; cursor: pointer; transition: color var(--ease), background-color var(--ease); }
.author-toggle:hover { color: var(--background-color); background: var(--primary-color); }
.author-key { display: block; margin-top: .25rem; }

@media (max-width: 640px) {
  .paper-meta-row { grid-template-columns: minmax(0, 1fr); gap: 0; }
}
</style>
