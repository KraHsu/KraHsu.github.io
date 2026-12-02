<script setup>
import { nextTick } from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import { LOCALES } from "../i18n";

const { t, locale } = useI18n();
const router = useRouter();

// Cross-fade the page while the copy swaps (theme changes use the circle reveal instead).
function switchTo(option) {
  if (option.code === locale.value) return;
  const navigate = () => router.push(option.path);
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!document.startViewTransition || reducedMotion) {
    navigate();
    return;
  }
  document.startViewTransition(async () => {
    await navigate();
    await nextTick();
  });
}
</script>

<template>
  <div class="lang-switch" role="group" :aria-label="t('a11y.language')">
    <template v-for="(option, index) in LOCALES" :key="option.code">
      <span v-if="index > 0" class="sep" aria-hidden="true">|</span>
      <a
        :href="option.path"
        :lang="option.code"
        :hreflang="option.code"
        :aria-current="locale === option.code ? 'true' : undefined"
        class="lang"
        :class="{ 'is-active': locale === option.code }"
        @click.prevent="switchTo(option)"
      >{{ option.code === "zh-CN" ? "中" : option.label }}</a>
    </template>
  </div>
</template>

<style scoped>
.lang-switch { display: inline-flex; align-items: center; gap: .125rem; font: .8125rem/1 var(--font-mono); }
.sep { color: var(--weak-color); }
.lang { padding: .25rem .375rem; transition: color var(--ease), background-color var(--ease); }
.lang:hover, .lang.is-active { color: var(--background-color); background: var(--primary-color); }
</style>
