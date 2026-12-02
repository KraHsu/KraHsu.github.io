import { h } from "vue";

// Renders config text without v-html:
//   `**word**`          → <mark class="inverse"> (the page's single inverse block),
//   `*word*`            → <em> (italic in Latin, wavy underline in CJK),
//   `[label](https://…)`→ external link with the blog's underline and Nerd Font suffix (https only),
//   `\n`                → <br>.
const LINK = /\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/;
const EMPHASIS = /(\*\*[^*]+\*\*|\*[^*]+\*)/;

function emphasis(text, children) {
  text.split(EMPHASIS).forEach((part) => {
    if (!part) return;
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) children.push(h("mark", { class: "inverse" }, part.slice(2, -2)));
    else if (part.startsWith("*") && part.endsWith("*") && part.length > 2) children.push(h("em", part.slice(1, -1)));
    else children.push(part);
  });
}

function inline(line, children) {
  let rest = line;
  let match;
  while ((match = LINK.exec(rest))) {
    emphasis(rest.slice(0, match.index), children);
    children.push(h("a", { class: "link ext", href: match[2], target: "_blank", rel: "noopener noreferrer" }, match[1]));
    rest = rest.slice(match.index + match[0].length);
  }
  emphasis(rest, children);
}

export default function RichText({ text = "", tag = "span" }) {
  const children = [];
  String(text).split("\n").forEach((line, lineIndex) => {
    if (lineIndex > 0) children.push(h("br"));
    inline(line, children);
  });
  return h(tag, children);
}

RichText.props = { text: String, tag: String };
