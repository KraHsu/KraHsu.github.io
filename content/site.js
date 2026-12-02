// Everything shown on the homepage lives here.
//
// - Translatable fields take `{ en, zh }`; a plain string is used for every language.
// - Titles and rich paragraphs accept `*emphasis*` (italic / wavy underline), `**highlight**` (inverse block), `[label](https://...)` (external link), and `\n` (line break).
// - Images are file names in content/images/ (or absolute URLs).
// - Sections render in order; section numbers, card numbers, and navigation follow automatically.
//
// See content/types.d.ts for every available field.

/** @type {import("./types").SiteConfig} */
export default {
  url: "https://www.krahsu.top",
  name: "Charles Hsu",
  avatar: "https://github.com/KraHsu.png?size=96",
  github: "KraHsu",

  meta: {
    title: {
      en: "Charles Hsu — Physical AI, interfaces & open source",
      zh: "Charles Hsu · Physical AI、界面与开源",
    },
    description: {
      en: "Charles Hsu — Physical AI researcher, interface maker, and open-source builder.",
      zh: "Charles Hsu，研究 Physical AI，也做界面与开源工具。",
    },
  },

  hero: {
    eyebrow: { en: "PhD Researcher · Physical AI", zh: "博士研究生 · Physical AI" },
    title: {
      en: "Think in **structure**,\nact in the *loop*",
      zh: "以**结构**思考，\n在*闭环*中行动",
    },
    lede: {
      en: "Generalization comes neither from brute-force scale nor hand-crafted rules, but from designing what passes between slow thought and fast control—which shortcuts to cut, and when to close the loop. I also build quiet interfaces and open-source tools with the same restraint.",
      zh: "泛化既不靠参数多多益善，也不是对着规则吹毛求疵，而在于设计慢思考与快控制之间什么该通、什么该断、何时闭环。研究之外，我也以同样的克制打磨界面与开源工具。",
    },
    tags: [
      { en: "robotics", zh: "机器人" },
      { en: "wam", zh: "WAM" },
      { en: "vla", zh: "VLA" },
      { en: "web", zh: "Web" },
      { en: "open source", zh: "开源" },
      { en: "former robomaster", zh: "前 RoboMaster 队员" },
    ],
  },

  sections: [
    {
      id: "about",
      type: "about",
      label: { en: "About", zh: "自述" },
      title: {
        en: "Between *mind* and *hand*",
        zh: "知行合一",
      },
      paragraphs: [
        {
          en: "I am a PhD student at Beijing Institute of Technology, advised by [Prof. Yi Yang](https://pure.bit.edu.cn/zh/persons/yi-yang/), working on Physical AI—systems that perceive, reason, and act in the physical world. Since December 2026, I have also been interning at Awomo with [Prof. Tong Zhang](https://sites.google.com/view/tong-zhang) of UCAS. My work sits between robotics, learning, simulation, and the quiet engineering it takes to make an idea actually work.",
          zh: "我在北京理工大学攻读博士学位，师从[杨毅教授](https://pure.bit.edu.cn/zh/persons/yi-yang/)，研究方向是 Physical AI——让智能系统在真实世界中感知、推理与行动。自 2026 年 12 月起，我也在 Awomo 实习，跟随中国科学院大学[张同教授](https://sites.google.com/view/tong-zhang)开展研究。日常工作横跨机器人、机器学习与物理仿真，当然还有那些能让想法变成现实的工程细节。",
        },
        {
          en: "Outside the lab, I design interfaces and maintain open-source tools, drawn to the small decisions that make software feel calm, clear, and quietly rewarding to use.",
          zh: "实验室之外，我设计界面、维护开源项目。我偏爱克制而清晰的软件，在意那些不起眼、却让使用过程变得顺手安心的细节。",
        },
      ],
      interests: [
        { en: "#embodied-intelligence", zh: "#具身智能" },
        { en: "#interface-craft", zh: "#界面手艺" },
        { en: "#open-source", zh: "#开源" },
      ],
    },

    {
      id: "research",
      type: "papers",
      label: { en: "Research", zh: "研究" },
      kicker: { en: "Selected Papers", zh: "论文与代码" },
      title: { en: "Learning to act\n*in the physical world*", zh: "在真实世界里，\n*学会行动*" },
      aside: {
        en: "How models perceive, predict, and act in the real world—papers, preprints, and code.",
        zh: "关于模型如何感知、预测并作用于物理世界——收录相关论文、预印本与开源实现。",
      },
      itemLabel: { en: "Paper", zh: "论文" },
      items: [
        {
          title: "OpenWAM",
          href: "https://github.com/OpenWAM-Official/OpenWAM",
          repo: "OpenWAM-Official/OpenWAM",
          image: { src: "openwam-title.webp", width: 2172, height: 425 },
          description: {
            en: "An open, modular research stack for World–Action Model pretraining—covering infrastructure, controlled studies, and open pretrained weights.",
            zh: "开源、模块化的世界–动作模型（WAM）预训练框架，包含训练基础设施、对照实验与公开的预训练权重。",
          },
          authors: [
            { name: "Yuran Wang", marks: "*‡" },
            { name: "Siqiao Huang", marks: "*‡" },
            { name: "Mingleyang Li", marks: "*" },
            { name: "Chenhao Zhang", marks: "*", self: true },
            { name: "Jiaqi Liang", marks: "*" },
            { name: "Weiyang Jin" },
            { name: "Yue Chen" },
            { name: "Xuemin Chi" },
            { name: "Donghao Zhou" },
            { name: "Qize Yu" },
            { name: "Yu-Kai Wang" },
            { name: "Yuhan Rui" },
            { name: "Shenzhe Yao" },
            { name: "Zhen Yuan" },
            { name: "Zhenhao Shen" },
            { name: "Kefei Zhu" },
            { name: "Zijie Zhu" },
            { name: "Ning Gao" },
            { name: "Xiaowei Chi" },
            { name: "Guanqi He" },
            { name: "Shanghang Zhang" },
            { name: "Hao Dong" },
            { name: "Lin Shao", marks: "†" },
            { name: "Hang Zhao", marks: "†" },
          ],
          authorNotes: {
            en: "* equal contribution · ‡ project lead · † equal advising",
            zh: "* 同等贡献 · ‡ 项目负责人 · † 共同指导",
          },
          meta: [
            {
              label: "context",
              link: { text: { en: "WUJI Tech internship", zh: "WUJI Tech 实习" }, href: "https://wuji.tech/zh/" },
            },
            {
              label: "date",
              text: { en: "2026 · arXiv preprint", zh: "2026 · arXiv 预印本" },
              link: { text: "2609.07398", href: "https://arxiv.org/abs/2609.07398" },
            },
          ],
        },
      ],
    },

    {
      id: "engineering",
      type: "projects",
      label: { en: "Engineering", zh: "工程" },
      kicker: { en: "Tools & Systems", zh: "工具与系统" },
      title: { en: "Different problems,\n*same curiosity*", zh: "问题各异，\n*好奇如一*" },
      aside: {
        en: "Tools built alongside research, and open-source projects I help maintain.",
        zh: "为研究顺手造的轮子，以及长期参与打磨的开源项目。",
      },
      itemLabel: { en: "Engineering", zh: "工程" },
      items: [
        {
          name: "GeneLab",
          repo: "KraHsu/GeneLab",
          image: { src: "genelab-promo.svg", width: 1200, height: 720 },
          description: {
            en: "An Isaac Lab–style API for RL and robotics research, powered by Genesis.",
            zh: "基于 Genesis 的强化学习与机器人接口，沿用 Isaac Lab 风格。",
          },
        },
        {
          name: "Parley",
          repo: "KraHsu/parley",
          image: { src: "parley-hero-light.svg", dark: "parley-hero-dark.svg", width: 1600, height: 520 },
          description: {
            en: "An open-source workspace for language practice—conversation, explanations, vocabulary, and review in one place.",
            zh: "开源语言练习工作台，把对话、讲解、生词与复习放进同一处安静空间。",
          },
        },
        {
          name: "ThoughtLite",
          repo: "tuyuritio/astro-theme-thought-lite",
          image: { src: "thoughtlite-preview-light.webp", dark: "thoughtlite-preview-dark.webp", width: 1400, height: 788 },
          description: {
            en: "A quiet, content-first Astro blog theme I contribute to—and the foundation of my own blog and this site's typography.",
            zh: "专注写作本身的现代 Astro 博客主题。我参与了它的维护，个人博客运行其上，本页的视觉气质也源于此。",
          },
        },
      ],
      footnotes: [
        {
          label: { en: "Archived", zh: "归档" },
          text: {
            en: "An earlier Astro blog theme, now archived",
            zh: "早期写过的一款 Astro 博客主题，现已归档",
          },
          href: "https://github.com/KraHsu/HsuBlog",
        },
        {
          label: { en: "More on GitHub", zh: "更多仓库" },
          text: { en: "Everything else lives on GitHub", zh: "其余实验与代码都在 GitHub" },
          href: "https://github.com/KraHsu?tab=repositories",
        },
      ],
    },

    {
      id: "writing",
      type: "quote",
      label: { en: "Writing", zh: "文字" },
      quote: {
        en: "“The best tools disappear just enough for the idea to come through.”",
        zh: "「最好的工具，恰如其分地隐去自身，让想法自然显现。」",
      },
      caption: {
        en: "I write on my blog about frontend systems, research tooling, and the moments where engineering turns into a design question.",
        zh: "博客里主要写前端系统、科研工具，以及工程走到深处变成设计问题的那些时刻。",
      },
      link: { text: { en: "Read the blog", zh: "前往博客" }, href: "https://blog.krahsu.top" },
    },
  ],

  contact: {
    kicker: { en: "Contact", zh: "联系" },
    status: { en: "Beijing · UTC+8", zh: "北京 · UTC+8" },
    title: { en: "Say hello,\n*anytime*", zh: "有事或闲聊，\n*随时来信*" },
    email: "charles040318@gmail.com",
    links: [
      { text: "blog.krahsu.top", href: "https://blog.krahsu.top" },
      { text: "GitHub", href: "https://github.com/KraHsu" },
      { text: { en: "Bilibili", zh: "哔哩哔哩" }, href: "https://space.bilibili.com/86698256" },
    ],
    signature: { en: "made between the lab and the browser", zh: "写于实验室与浏览器之间" },
    seal: {
      glyph: "枢",
      credit: "Chenhao Zhang",
    },
  },
};
