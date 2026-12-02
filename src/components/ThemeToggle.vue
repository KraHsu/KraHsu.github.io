<script setup>
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { useTheme } from "../composables/useTheme";
import { Icon } from "./icons.js";

const { t } = useI18n();
const { theme, toggle } = useTheme();
const button = ref(null);
// Both icons are rendered and CSS shows the current one (as on the blog), so prerendered HTML doesn't depend on the theme.
</script>

<template>
  <button
    ref="button"
    type="button"
    class="tool theme-toggle"
    :aria-label="t('a11y.darkTheme')"
    :aria-pressed="theme === null ? undefined : theme === 'dark'"
    :data-tip="t('a11y.darkTheme')"
    @click="toggle(button)"
  >
    <span class="icon-sun"><Icon name="sun" /></span>
    <span class="icon-moon"><Icon name="moon" /></span>
  </button>
</template>

<style scoped>
.theme-toggle { padding: 0; border: 0; background: none; cursor: pointer; }
.icon-sun, .icon-moon { display: contents; }
.icon-moon { display: none; }
:global([data-theme="dark"]) .icon-sun { display: none; }
:global([data-theme="dark"]) .icon-moon { display: contents; }
@media (prefers-color-scheme: dark) {
  :global(:root:not([data-theme])) .icon-sun { display: none; }
  :global(:root:not([data-theme])) .icon-moon { display: contents; }
}
</style>
