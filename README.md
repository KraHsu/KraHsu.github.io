# Charles Hsu — personal homepage

An English-first personal homepage for Charles Hsu, a Physical AI PhD researcher, interface maker, and open-source builder.

Published at [www.krahsu.top](https://www.krahsu.top/). Pushes to `main` run the GitHub Pages workflow, which installs dependencies with `npm ci`, builds both language routes, and deploys `dist/`. The workflow can also be run manually from GitHub Actions. The repository's Pages publishing source must be set to **GitHub Actions**.

## Stack

Vue 3 + Vite, prerendered with [vite-ssg](https://github.com/antfu-collective/vite-ssg). [vue-i18n](https://vue-i18n.intlify.dev/) serves English at `/` (default) and Simplified Chinese at `/zh/`.

```sh
npm install
npm run dev      # local dev server
npm run build    # prerendered static output in dist/ (index.html + zh/index.html)
npm run preview  # serve the built site
```

## Editing content

All content lives in `content/`. You shouldn't need to touch components to add things.

- `content/site.js`: the whole page (profile, hero, sections, papers, projects, contact)
- `content/images/`: artwork referenced by file name from `site.js`
- `content/types.d.ts`: every available field; editors autocomplete `site.js` from it

Conventions:

- Translatable fields are `{ en: "…", zh: "…" }`; a plain string is used for every language.
- Titles accept `*emphasis*` (accent colour) and `\n` (line break).
- Sections render in the order listed. Section numbers, card numbers, navigation, and anchors are generated from that order.
- `npm run dev` warns in the console about any `{ en }` missing its `zh`. A misspelled image name fails the build.

**Add a paper**: append to the `items` of the `type: "papers"` section:

```js
{
  title: "MyPaper",
  href: "https://github.com/me/my-paper",   // title + artwork link
  repo: "me/my-paper",                      // optional: live GitHub stars
  image: { src: "my-paper.webp", width: 1600, height: 900 },  // optional, file in content/images/
  description: { en: "…", zh: "…" },
  authors: [{ name: "Chenhao Zhang", marks: "*", self: true }, { name: "…" }],
  authorNotes: { en: "* equal contribution", zh: "* 同等贡献" },
  meta: [
    { label: "venue", text: "CoRL 2026" },
    { label: "date", text: "2026", link: { text: "arXiv", href: "https://arxiv.org/abs/…" } },
  ],
}
```

**Add a project**: append `{ name, repo, image, description }` to the `type: "projects"` section (`href` defaults to the GitHub repo).

**Add a section**: add an entry to `sections` with one of the types `about`, `papers`, `projects`, `quote`. It appears in the navigation automatically (`nav: false` hides it).

## Code layout

- `src/content/index.js`: loads `content/site.js`, resolves images, numbers sections and cards, and provides `useContent()`
- `src/pages/HomePage.vue`: page shell, `<head>` tags, section dividers, and the concept canvas
- `src/components/sections/`: one component per section type
- `src/components/RichText.js`: `*em*`, `**inverse**`, `[label](https://…)` and line breaks in config text
- `src/composables/`: theme singleton with the blog's circle reveal (`useTheme`), scroll spy (`useActiveSection`), and GitHub star counts (`useRepoStars`)
- `src/locales/{en,zh-CN}.json`: interface strings only (labels, accessibility text)
- `src/styles.css`: design tokens shared with the ThoughtLite blog (light and dark), base styles, and section scaffolding
- `public/`: favicon, touch icon, and `og.png` share image

## Paper and seal (`src/concept/`)

One native WebGL2 canvas (no three.js), mounted on the client by `ConceptStage.vue`:

- **Hero paper**: the page's own paper rises as a Miura-ori fold (`miura.js`, one fold angle drives every vertex) and flattens before the first paragraph is read. Shading is pure alpha relative to the page (`light.js`), so flat paper is pixel-identical to the background; creases use origami-diagram lines.
- **Section ridges**: `ConceptDivider.vue` draws a single folded crease with CSS from the same light model, so reading the body costs no canvas frames.
- **Footer seal**: the double outline of `枢` (Noto Serif SC 700) lifted into space; it resolves at one viewpoint and equals the inline SVG (`SealMark.vue`), which is also the fallback.

Rendering is on demand (0 fps when idle). `?no3d` disables the canvas. Without WebGL2 or with reduced motion the page keeps flat paper, dashed dividers, and the SVG seal.

To change the seal glyph, set `contact.seal.glyph` and regenerate the outline (dependency-free, reads a local Noto Serif CJK font):

```sh
python3 scripts/build-seal.py --char 枢 --font /usr/share/fonts/noto-cjk/NotoSerifCJK-Bold.ttc
```
