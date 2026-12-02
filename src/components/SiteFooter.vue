<script setup>
import { useContent } from "../content";
import RichText from "./RichText.js";
import SealMark from "./SealMark.vue";

const { site, l } = useContent();
const contact = site.contact;
const year = new Date().getFullYear();
</script>

<template>
  <footer id="contact" class="footer section">
    <div class="footer-top" data-concept-exclude>
      <span class="section-index mono-label">{{ site.contactNumber }} · {{ l(contact.kicker).toLowerCase() }}</span>
      <span class="footer-status mono-label"><span class="live-dot" aria-hidden="true"></span>{{ l(contact.status) }}</span>
    </div>
    <div class="footer-main">
      <div class="footer-copy" data-concept-exclude>
        <RichText tag="h2" class="display-title" :text="l(contact.title)" />
        <ul class="footer-links">
          <li><a class="link mail" :href="`mailto:${contact.email}`">{{ contact.email }}</a></li>
          <li v-for="link in contact.links" :key="link.href"><a class="link ext" :href="link.href" target="_blank" rel="noreferrer">{{ l(link.text) }}</a></li>
        </ul>
      </div>
      <!-- Footer seal: double-outline 枢 that resolves from an anamorphic line in space (src/concept/seal.js).
           Decorative: the © line already names the author. The SVG is the formed state and the fallback. -->
      <div v-if="contact.seal" class="seal-block">
        <span v-if="contact.seal.credit" class="seal-credit mono-label">{{ l(contact.seal.credit) }}</span>
        <div class="seal concept-anchor" data-concept="seal" aria-hidden="true">
          <SealMark />
        </div>
      </div>
    </div>
    <p class="footer-bottom mono-label">© {{ year }} {{ site.name }} <span class="sep">|</span> {{ l(contact.signature) }}</p>
  </footer>
</template>

<style scoped>
.footer { margin-top: 2rem; }
.footer-top { display: flex; justify-content: space-between; align-items: baseline; gap: 1rem; }
.live-dot { display: inline-block; width: 6px; height: 6px; margin-right: .5rem; vertical-align: middle; border-radius: 50%; background: var(--accent-color); }
.footer-main { display: flex; justify-content: space-between; align-items: flex-end; gap: 2.5rem; margin-top: 1rem; }
.footer-copy { display: flex; flex-direction: column; gap: 1.5rem; }
.footer-links { display: flex; flex-direction: column; gap: .25rem; margin: 0; padding: 0; list-style: none; }
.seal-block { display: flex; align-items: flex-end; gap: .75rem; flex: none; }
.seal-credit { white-space: nowrap; }
.seal { width: 128px; height: 128px; color: var(--primary-color); }
.footer-bottom { margin-top: 2rem; margin-bottom: 1.25rem; padding-top: .5rem; border-top: 1px solid var(--weak-color); }
.sep { color: var(--weak-color); }

@media (max-width: 640px) {
  .footer-main { flex-direction: column; align-items: flex-start; }
  .seal-block { align-self: flex-end; }
}
</style>
