<script setup>
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { useContent } from "../content";
import { useActiveSection } from "../composables/useActiveSection";
import LanguageSwitcher from "./LanguageSwitcher.vue";
import ThemeToggle from "./ThemeToggle.vue";
import { Icon } from "./icons.js";

const { t } = useI18n();
const { site, l } = useContent();

// Icon-first navigation as on the blog (Navigator.svelte); icons follow the section type.
const TYPE_ICONS = { about: "at-sign", papers: "flask-conical", projects: "wrench", quote: "feather" };
const links = computed(() => [
  ...site.sections.filter((section) => section.nav !== false).map((section) => ({ id: section.id, label: l(section.label), icon: TYPE_ICONS[section.type] })),
  { id: "contact", label: l(site.contact.kicker), icon: "mail" },
]);
const active = useActiveSection([...site.sections.filter((section) => section.nav !== false).map((section) => section.id), "contact"]);
</script>

<template>
  <header class="site-header">
    <div class="header-inner">
      <a class="wordmark" href="#top" :aria-label="t('a11y.home', { name: site.name })">
        <img class="avatar" :src="site.avatar" alt="" width="28" height="28" />
        <span>{{ site.name }}</span>
      </a>
      <nav class="nav" :aria-label="t('a11y.mainNav')">
        <a
          v-for="link in links"
          :key="link.id"
          class="nav-item"
          :class="{ 'is-active': active === link.id }"
          :href="`#${link.id}`"
          :aria-current="active === link.id ? 'location' : undefined"
        >
          <span class="nav-icon"><Icon :name="link.icon" /></span>
          <span class="nav-label">{{ link.label }}</span>
        </a>
      </nav>
      <div class="tools">
        <LanguageSwitcher />
        <ThemeToggle />
        <a class="tool" :href="`https://github.com/${site.github}`" target="_blank" rel="noreferrer" :aria-label="t('nav.github')" :data-tip="t('nav.github')">
          <Icon name="github" />
        </a>
      </div>
    </div>
  </header>
</template>

<style scoped>
.site-header { margin-bottom: 3rem; }
.header-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.25rem;
  width: min(100%, var(--column));
  margin-inline: auto;
  padding: 1.25rem var(--gutter) 0;
}
.wordmark { display: inline-flex; align-items: center; gap: .625rem; font-size: 1.5rem; font-weight: bold; line-height: 1.2; white-space: nowrap; }
.avatar { width: 28px; height: 28px; border-radius: 50%; }

/* Desktop: icons only; the label wipes in as an inverse block on hover (clip-path), the active item is underlined. */
.nav { display: flex; align-items: center; gap: 1.25rem; margin-left: auto; }
.nav-item { position: relative; display: inline-flex; align-items: center; }
.nav-icon {
  position: absolute;
  inset: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-bottom: 2px solid transparent;
  transition: border-color var(--ease);
}
.nav-item.is-active .nav-icon { border-bottom-color: var(--secondary-color); }
.nav-label {
  position: relative;
  padding: .25rem .625rem;
  font-size: .9375rem;
  line-height: 1.6;
  white-space: nowrap;
  color: var(--background-color);
  background: var(--primary-color);
  clip-path: inset(0 0 0 100%);
  transition: clip-path var(--ease);
}
.nav-item:hover .nav-label, .nav-item:focus-visible .nav-label { clip-path: inset(0 0 0 0); }
.nav-icon :deep(.icon) { width: 20px; height: 20px; }

.tools { display: flex; align-items: center; gap: .5rem; }
.tool { position: relative; display: inline-flex; align-items: center; justify-content: center; width: 2rem; height: 2rem; transition: color var(--ease), background-color var(--ease); }
.tool:hover { color: var(--background-color); background: var(--primary-color); }
.tool :deep(.icon) { width: 18px; height: 18px; }
/* Tooltip in the blog's Icon.svelte style. */
.tool[data-tip]::after {
  position: absolute;
  top: calc(100% + .375rem);
  left: 50%;
  padding: .125rem .375rem;
  font: .75rem/1.5 var(--font-mono);
  white-space: nowrap;
  content: attr(data-tip);
  color: var(--background-color);
  background: var(--primary-color);
  border-radius: .125rem;
  opacity: 0;
  pointer-events: none;
  transform: translate(-50%, .25rem);
  transition: opacity var(--ease), transform var(--ease);
}
.tool[data-tip]:hover::after { opacity: 1; transform: translate(-50%, 0); }

/* Mobile: sticky, solid page colour, navigation drops to its own scrolling row with visible labels. */
@media (max-width: 640px) {
  .site-header { position: sticky; top: 0; z-index: 10; margin-bottom: 1rem; background: var(--background-color); }
  .header-inner { flex-wrap: wrap; row-gap: .5rem; padding-top: .75rem; padding-bottom: .5rem; }
  .wordmark { font-size: 1.125rem; }
  .nav { order: 3; width: 100%; margin-left: 0; gap: .25rem; overflow-x: auto; scrollbar-width: none; justify-content: space-between; }
  .nav-item { flex: none; gap: .25rem; padding: .125rem .25rem; border-bottom: 2px solid transparent; }
  .nav-icon { position: static; border-bottom: 0; }
  .nav-icon :deep(.icon) { width: 16px; height: 16px; }
  .nav-label { padding: 0; font-size: .875rem; color: inherit; background: none; clip-path: none; }
  .nav-item.is-active { font-weight: bold; border-bottom-color: var(--secondary-color); }
  .tool[data-tip]::after { display: none; }
}
</style>
