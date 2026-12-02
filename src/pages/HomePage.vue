<script setup>
import { computed } from "vue";
import { useHead } from "@unhead/vue";
import { useI18n } from "vue-i18n";
import { LOCALES } from "../i18n";
import { useContent } from "../content";
import SiteHeader from "../components/SiteHeader.vue";
import HeroSection from "../components/HeroSection.vue";
import AboutSection from "../components/sections/AboutSection.vue";
import PapersSection from "../components/sections/PapersSection.vue";
import ProjectsSection from "../components/sections/ProjectsSection.vue";
import QuoteSection from "../components/sections/QuoteSection.vue";
import ConceptDivider from "../components/ConceptDivider.vue";
import ConceptStage from "../components/ConceptStage.vue";
import SiteFooter from "../components/SiteFooter.vue";

const SECTION_COMPONENTS = { about: AboutSection, papers: PapersSection, projects: ProjectsSection, quote: QuoteSection };
// Google Fonts slices CJK faces by unicode-range, so only glyphs on the page are fetched.
const CJK_FONTS = "https://fonts.googleapis.com/css2?family=Noto+Serif+SC:wght@400;700&display=swap";

const { t, locale } = useI18n();
const { site, l } = useContent();
const SITE_URL = site.url;
const current = computed(() => LOCALES.find((option) => option.code === locale.value));

useHead(computed(() => ({
  htmlAttrs: { lang: locale.value },
  title: l(site.meta.title),
  meta: [
    { name: "description", content: l(site.meta.description) },
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: site.name },
    { property: "og:title", content: l(site.meta.title) },
    { property: "og:description", content: l(site.meta.description) },
    { property: "og:url", content: SITE_URL + current.value.path },
    { property: "og:locale", content: current.value.ogLocale },
    { property: "og:image", content: `${SITE_URL}/og.png` },
    { property: "og:image:width", content: "1200" },
    { property: "og:image:height", content: "630" },
    { name: "twitter:card", content: "summary_large_image" },
  ],
  link: [
    { rel: "canonical", href: SITE_URL + current.value.path },
    ...LOCALES.map((option) => ({ rel: "alternate", hreflang: option.code, href: SITE_URL + option.path })),
    { rel: "alternate", hreflang: "x-default", href: `${SITE_URL}/` },
    ...(locale.value === "zh-CN" ? [{ rel: "stylesheet", href: CJK_FONTS }] : []),
  ],
})));
</script>

<template>
  <a class="skip-link" href="#main">{{ t("a11y.skip") }}</a>
  <SiteHeader />
  <main id="main">
    <HeroSection />
    <template v-for="(section, index) in site.sections" :key="section.id">
      <ConceptDivider v-if="index > 0" />
      <!-- The first section marks where the hero paper must already be flat (src/concept). -->
      <component :is="SECTION_COMPONENTS[section.type]" :section="section" :data-concept-flat="index === 0 ? '' : undefined" />
    </template>
    <ConceptDivider />
    <SiteFooter />
  </main>
  <ConceptStage />
</template>
