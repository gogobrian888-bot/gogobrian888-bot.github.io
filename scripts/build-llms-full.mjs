#!/usr/bin/env node
/**
 * Build /llms-full.txt from the site's actual HTML, ORCID paper pages, and indexes.
 * Article takeaways are extracted from each article's HTML; they are not rewritten.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const SITE = "https://gogobrian888-bot.github.io";
const ORCID = "0009-0001-7776-8742";
const AUTHOR_DISPLAY = "複利行動家 陳證安";
const AUTHOR_EN = "Brian Chen";
const AUTHOR_SCHOLAR = "Chen, Cheng-An";

const NATIVE_TOOLS = [
  {
    slug: "cashflow-gap",
    name: "財務現金流與缺口分析系統",
    purpose: "盤點收支、儲蓄率、緊急預備金、債務負擔與退休現金流路徑，協助提早看見人生各階段可能出現的資金缺口。",
    formulas: [
      "儲蓄率用來檢視每月結餘相對收入的蓄水能力；頁面以 20% 與 10% 作為區間提示。",
      "壓力測試統一以「購屋且生子後」的預估未來最高開銷，對照目前收入。",
      "退休年支出 ≈（夫妻開銷 + 其他）×（1 + 通膨率）^ 距離退休年數。",
      "退休目標資產（水庫容量）= 退休當年預估年支出 × 25，對應每年提取約 4% 的教學假設。",
      "緊急預備金目標以未來成家購屋後開銷的 6 個月估算。",
    ],
  },
  {
    slug: "wealth-ladder",
    name: "財富階梯",
    purpose: "結合財務盤點、六階梯定位、抓漏診斷與情境推演，協助對照帳面淨資產與體感現金流。",
    formulas: [
      "六階梯以家庭總淨資產定位，每一階的淨資產約為上一階的 10 倍。",
      "第 1 階不到 31 萬元；第 2 階 31 萬至 310 萬元；第 3 階 310 萬至 3,100 萬元。",
      "頁面註記台灣家庭淨資產中位數約 894 萬元，位於第 3 階。",
      "《財富階梯》0.01% 法則：單筆消費若低於淨資產的萬分之一，對長期財富影響有限。",
      "請同時留意含自住房的帳面階級，以及扣除自住房後的體感現金流階級。",
    ],
  },
  {
    slug: "jiu-xuan-fa",
    name: "九玄法決策系統",
    purpose: "快速決策、深入追問與身心平衡調整的全息實作工具。系統不設命中率評分，只留存決策結構與資源缺口。",
    formulas: [
      "核心公式：R(t, d) = C精氣神(t) × [W玄能(t) + W玄策(t, d) + W玄心(d)] − P剋戰化忌(t, d) / C精氣神(t)。",
      "身心定力 C精氣神 的範圍為 0.20 至 1.20。",
      "定律一：令 R = 0，可得 Pmax = C² · W。定力翻倍時，可承受的外在阻力上限增為 4 倍。",
      "修心三階：依盤校準 → 見象知心 → 無盤有道。",
    ],
  },
  {
    slug: "qimen-tianji",
    name: "奇門遁甲・天機問事決策系統",
    purpose: "時家轉盤排盤、用神斷局與日常問事的互動工具，並把盤面整理成可供 AI 讀取的結構化資料。",
    formulas: [
      "採用時家轉盤奇門，提供茅山法、拆補法、太陽角度法、陰盤奇門與置閏法五種定局方式；預設為茅山道人法。",
      "節氣與局數參考 Jean Meeus《Astronomical Algorithms》太陽視黃經，並含力學時修正。",
      "可依經度與均時差開啟真太陽時。",
      "每宮標示八神、九星、八門、天地盤、暗干、十二長生、克應、四害與空亡轉宮。",
      "問事內容於瀏覽器本機運作，不經過第三方伺服器。",
    ],
  },
  {
    slug: "food-oracle",
    name: "食卜算一下，百大名店指路去",
    purpose: "選擇困難時，以食卜抽籤從桃竹地區百大名店找出下一步去處，並提供備選店家與地圖連結。",
    formulas: [
      "候選池以百大名店為基礎，可依地區等條件篩選。",
      "抽出主選店家後，另提供兩間備選名店。",
      "若當日已吃過該店，可改抽同卦象好店或改選備選。",
      "另有動態百大榜與每週升降級機制。",
    ],
  },
  {
    slug: "fire-calculator",
    name: "FIRE 財務自由計算機",
    purpose: "以每月生活費、可投資資產、儲蓄、副業收入與提領假設，試算財務自由目標、缺口、年期與微 FIRE 對照。",
    formulas: [
      "標準 FIRE 目標資產 = 每月生活費 × 12 / 提領率。",
      "提領率 4% 對應年支出 25 倍；3.5% 約 28.6 倍；3% 約 33.3 倍。",
      "微 FIRE 先扣除每月副業或半退休收入，再計算剩餘生活費對應的資產門檻。",
      "精實型以較低每月生活費估算；Coast FIRE 假設現在停止加碼，只靠既有資產成長。",
      "年化報酬是情境假設，不是績效承諾；試算未計入通膨、稅負與市場大幅回檔。",
    ],
  },
  {
    slug: "asymmetric-recovery",
    name: "資產修復非對稱理論（虧損回本試算）",
    purpose: "把虧損回本所需漲幅、金額與年期換成可對照的新台幣試算，說明下跌與回本並不對稱。",
    formulas: [
      "回本所需漲幅 = d / (1 − d)，其中 d 為回撤幅度。",
      "虧 10% 需再漲約 11.1%；虧 20% 需再漲 25%；虧 50% 需再漲 100%；虧 70% 需再漲約 233.3%。",
      "以 100 萬元本金為例：虧損 50% 後剩 50 萬元，要回到 100 萬元必須再賺回 50 萬元，等於上漲 100%。",
      "回本年期以使用者輸入的年化修復報酬假設推估，該報酬不是績效承諾。",
    ],
  },
  {
    slug: "wealth-transfer",
    name: "傳承模擬系統（大繼承時代試算）",
    purpose: "以公開稅額假設試算遺產稅、現金流動性缺口與分年贈與對照，協助先看見稅額與可動用現金是否匹配。",
    formulas: [
      "預設採用財政部 2026 年 12 月 1 日公告之民國 116 年（2027 年）標準：遺產稅法定免稅額 1,492 萬元，每位贈與人每年贈與稅法定免稅額 273 萬元。",
      "也可切回民國 115 年（2026 年）現行金額：遺產稅法定免稅額 1,333 萬元，贈與稅法定免稅額 244 萬元。",
      "民國 116 年扣除額假設：配偶 553 萬元、成年直系血親卑親屬每人 56 萬元、父母每人 138 萬元、喪葬費 138 萬元。",
      "遺產稅級距假設：課稅遺產淨額 5,621 萬元以下 10%；超過 5,621 萬元至 1 億 1,242 萬元 15%；超過 1 億 1,242 萬元 20%。",
      "不動產稅基以公告現值／評定現值估算，市價僅供對照。死亡前 2 年內贈與繼承人的財產可能併入遺產，本工具未自動併計。",
    ],
  },
];

function log(...args) {
  console.log("[build-llms-full]", ...args);
}

function read(file) {
  return fs.readFileSync(file, "utf8");
}

function decodeEntities(value) {
  const named = {
    nbsp: " ",
    mdash: "—",
    ndash: "–",
    amp: "&",
    lt: "<",
    gt: ">",
    quot: '"',
    apos: "'",
    pi: "π",
    gamma: "γ",
    lambda: "λ",
    alpha: "α",
    beta: "β",
    Delta: "Δ",
    delta: "δ",
    rarr: "→",
    larr: "←",
    harr: "↔",
    times: "×",
    minus: "−",
    plusmn: "±",
    asymp: "≈",
    le: "≤",
    ge: "≥",
    ne: "≠",
    infin: "∞",
    hellip: "…",
    middot: "·",
    isin: "∈",
    cap: "∩",
    cup: "∪",
    bull: "•",
    deg: "°",
    sup2: "²",
    sup3: "³",
    rho: "ρ",
    sigma: "σ",
    mu: "μ",
    tau: "τ",
    omega: "ω",
    Omega: "Ω",
    part: "∂",
    radic: "√",
    prop: "∝",
    infin: "∞",
  };
  let current = String(value ?? "");
  for (let i = 0; i < 3; i += 1) {
    const next = current
      .replace(/&([a-zA-Z]+);/g, (all, name) => named[name] ?? all)
      .replace(/&#39;/g, "'")
      .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
      .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)));
    if (next === current) break;
    current = next;
  }
  return current;
}

function stripTags(value) {
  return decodeEntities(String(value ?? "").replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

function attr(html, name) {
  const re = new RegExp(`<meta[^>]+name=["']${name}["'][^>]+content=["']([^"']*)["']`, "i");
  const re2 = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+name=["']${name}["']`, "i");
  return decodeEntities((html.match(re) || html.match(re2) || [])[1] || "");
}

function firstMatch(html, re) {
  const match = html.match(re);
  return match ? stripTags(match[1]) : "";
}

function visibleHtml(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ");
}

function splitSentences(text) {
  return String(text || "")
    .split(/(?<=[。！？])/)
    .map((item) => item.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

function isUsefulSentence(sentence) {
  if (!sentence) return false;
  if (sentence.length < 24 || sentence.length > 240) return false;
  if (!/[。！？]$/.test(sentence) && sentence.length < 40) return false;
  if (/[{}=<>]|function |const |var |let /.test(sentence)) return false;
  if (/^(上一|下一|返回|搜尋|篩選|複製|已複製)/.test(sentence)) return false;
  if (/^\d+(\.\d+)*\s/.test(sentence)) return false;
  if (/^[A-Z]\.\d+/.test(sentence)) return false;
  if (/^(自序|第.+章|附錄)\s*[｜|]/.test(sentence)) return false;
  if (/^\d+\.\d+\s/.test(sentence)) return false;
  return /[\u4e00-\u9fff]/.test(sentence) || /[A-Za-z]{8,}/.test(sentence);
}

function extractArticleTakeaway(html, description) {
  const body = visibleHtml(html);
  const chunks = [];
  const collect = (tag) => {
    const blockRe = new RegExp(`<${tag}(\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, "gi");
    let match;
    while ((match = blockRe.exec(body))) {
      const text = stripTags(match[2]);
      if (text) chunks.push(text);
    }
  };
  collect("p");
  if (chunks.length < 2) collect("li");

  const sentences = [];
  const seen = new Set();
  const push = (sentence) => {
    const clean = sentence.replace(/\s+/g, " ").trim();
    if (!isUsefulSentence(clean) || seen.has(clean)) return;
    seen.add(clean);
    sentences.push(clean.endsWith("。") || /[！？]$/.test(clean) ? clean : `${clean}。`);
  };

  if (description) {
    const desc = description.endsWith("。") || /[！？]$/.test(description) ? description : `${description}。`;
    push(desc);
    for (const sentence of splitSentences(desc)) {
      push(sentence);
    }
  }
  for (const chunk of chunks) {
    for (const sentence of splitSentences(chunk)) {
      push(sentence);
      if (sentences.length >= 3) break;
    }
    if (sentences.length >= 3) break;
  }

  if (sentences.length < 2 && description) {
    push(description);
  }
  return sentences.slice(0, 3).join("");
}

function parseArticleIndex() {
  const html = read(path.join(ROOT, "articles/index.html"));
  const articles = [];
  const re =
    /<a class="layer-card media-card" href="\/articles\/([^"]+)\/"[^>]*data-category="([^"]+)"[\s\S]*?<h2>([\s\S]*?)<\/h2>[\s\S]*?<p>([\s\S]*?)<\/p>/g;
  let match;
  while ((match = re.exec(html))) {
    articles.push({
      slug: match[1],
      category: stripTags(match[2]),
      title: stripTags(match[3]),
      summary: stripTags(match[4]),
    });
  }
  return articles;
}

function parseExternalTools() {
  const html = read(path.join(ROOT, "tools/index.html"));
  const tools = [];
  const re =
    /<a class="layer-card media-card" href="(https:\/\/gemini\.google\.com\/share\/[^"]+)"[\s\S]*?<span class="num">([^<]+)<\/span><h2>([\s\S]*?)<\/h2><p>([\s\S]*?)<\/p>/g;
  let match;
  while ((match = re.exec(html))) {
    tools.push({
      url: match[1],
      category: stripTags(match[2]),
      name: stripTags(match[3]),
      purpose: stripTags(match[4]),
    });
  }
  return tools;
}

function parsePaperOrder() {
  const html = read(path.join(ROOT, "papers/index.html"));
  const ids = [];
  const re = /href="\/papers\/(\d+)\/"/g;
  let match;
  while ((match = re.exec(html))) {
    if (!ids.includes(match[1])) ids.push(match[1]);
  }
  return ids;
}

function parsePaper(zenodoId) {
  const file = path.join(ROOT, "papers", zenodoId, "index.html");
  const html = read(file);
  const title = firstMatch(html, /<h1[^>]*>([\s\S]*?)<\/h1>/i);
  const doi =
    attr(html, "citation_doi") ||
    firstMatch(html, /版本 DOI<\/dt><dd><a[^>]*>([\s\S]*?)<\/a>/i);
  const concept = firstMatch(html, /概念 DOI<\/dt><dd>(?:<a[^>]*>)?([\s\S]*?)(?:<\/a>)?<\/dd>/i);
  const date =
    firstMatch(html, /發布日期<\/dt><dd>([\s\S]*?)<\/dd>/i) ||
    attr(html, "citation_publication_date").replaceAll("/", "-");
  const category = firstMatch(html, /主題<\/dt><dd>([\s\S]*?)<\/dd>/i);
  const kind = firstMatch(html, /類型<\/dt><dd>([\s\S]*?)<\/dd>/i) || "Zenodo Preprint";
  const abstract =
    firstMatch(html, /<div class="prose"[^>]*>\s*<p>([\s\S]*?)<\/p>/i) ||
    attr(html, "description");
  return {
    zenodoId,
    title,
    doi,
    conceptDoi: concept && concept !== "—" ? concept : "",
    date,
    category,
    kind,
    abstract,
    url: `${SITE}/papers/${zenodoId}/`,
    doiUrl: doi ? `https://doi.org/${doi}` : "",
  };
}

function homepageLead() {
  const html = read(path.join(ROOT, "index.html"));
  return firstMatch(html, /<p class="lead">([\s\S]*?)<\/p>/i);
}

function aboutPageSummary() {
  const file = path.join(ROOT, "about/index.html");
  if (!fs.existsSync(file)) {
    throw new Error("Missing about page: about/index.html");
  }
  const html = read(file);
  const description = attr(html, "description");
  const lead =
    firstMatch(html, /<p class="lead"[^>]*>([\s\S]*?)<\/p>/i) ||
    firstMatch(html, /<h1[^>]*>[\s\S]*?<\/h1>\s*<p[^>]*>([\s\S]*?)<\/p>/i);
  const faqs = [...visibleHtml(html).matchAll(/<article class="geo-faq-item">\s*<h3>([\s\S]*?)<\/h3>\s*<p>([\s\S]*?)<\/p>/g)].map(
    (item) => ({
      q: stripTags(item[1]),
      a: stripTags(item[2]),
    })
  );
  return { description, lead, faqs, url: `${SITE}/about/` };
}

function updateLlmsIndex() {
  const file = path.join(ROOT, "llms.txt");
  let llms = fs.existsSync(file) ? read(file) : `# ${AUTHOR_DISPLAY}\n`;
  const linkLine =
    "- [完整機器可讀索引 llms-full.txt](https://gogobrian888-bot.github.io/llms-full.txt)：收錄作者實體、關於我頁、8 套本站工具、13 套外部工具、36 篇文章與站上全部公開預印本。";
  if (!llms.includes("llms-full.txt")) {
    if (llms.startsWith("# ")) {
      const firstBreak = llms.indexOf("\n");
      llms = `${llms.slice(0, firstBreak + 1)}\n${linkLine}\n${llms.slice(firstBreak + 1)}`;
    } else {
      llms = `${linkLine}\n\n${llms}`;
    }
  }

  const githubLine = "- [GitHub](https://github.com/gogobrian888-bot)：本站原始碼與公開專案。";
  if (!llms.includes("https://github.com/gogobrian888-bot")) {
    llms = llms.replace("## 官方連結與索引", `## 官方連結與索引\n${githubLine}`);
  }

  const youtubeChannel = "https://www.youtube.com/channel/UCKvm72S9CI06MGEZ1_70n7g";
  if (!llms.includes(youtubeChannel)) {
    llms = llms.replace(
      "## 官方連結與索引",
      `## 官方連結與索引\n- [YouTube 頻道識別碼](${youtubeChannel})：一起彈吉他頻道。`
    );
  }

  if (!llms.includes("gogobrian888@gmail.com")) {
    llms = llms.replace(
      "## 官方連結與索引",
      "## 官方連結與索引\n- 聯絡信箱：gogobrian888@gmail.com"
    );
  }
  if (!llms.includes("@537mgkov")) {
    llms = llms.replace(
      "## 官方連結與索引",
      "## 官方連結與索引\n- 官方 LINE：@537mgkov"
    );
  }

  const aboutUrl = "https://gogobrian888-bot.github.io/about/";
  if (!llms.includes(aboutUrl)) {
    llms = llms.replace(
      "## 三層架構",
      `## 關於我\n- [關於我](${aboutUrl})：複利行動家 陳證安的跨界歷練、可逛的站內入口與聯絡方式。\n\n## 三層架構`
    );
    llms = llms.replace(
      "## 官方連結與索引",
      `## 官方連結與索引\n- [關於我](${aboutUrl})：作者身分、跨界歷練與聯絡方式。`
    );
  }

  fs.writeFileSync(file, llms, "utf8");
}

function buildMarkdown() {
  const articles = parseArticleIndex();
  const externalTools = parseExternalTools();
  const paperIds = parsePaperOrder();
  const papers = paperIds.map(parsePaper);
  const lead = homepageLead();
  const about = aboutPageSummary();

  if (articles.length !== 36) {
    throw new Error(`Expected 36 articles, found ${articles.length}`);
  }
  if (NATIVE_TOOLS.length !== 8) {
    throw new Error(`Expected 8 native tools, found ${NATIVE_TOOLS.length}`);
  }
  if (externalTools.length !== 13) {
    throw new Error(`Expected 13 external tools, found ${externalTools.length}`);
  }
  if (papers.length < 16) {
    throw new Error(`Expected at least 16 papers, found ${papers.length}`);
  }

  const lines = [];
  lines.push(`# ${AUTHOR_DISPLAY}`);
  lines.push("");
  lines.push(`> ${lead || "本站以三層架構整理入門小工具、進階文章與學術研究預印本。"}`);
  lines.push("");
  lines.push("本檔為機器可讀完整索引，供生成式搜尋引擎發現、核對與引用本站內容。精簡導覽見 [llms.txt](https://gogobrian888-bot.github.io/llms.txt)。");
  lines.push("");
  lines.push("## 作者實體與身分識別");
  lines.push(`- 公開署名：${AUTHOR_DISPLAY}`);
  lines.push(`- 英文名：${AUTHOR_EN}`);
  lines.push(`- 學術署名：${AUTHOR_SCHOLAR}`);
  lines.push(`- ORCID：https://orcid.org/${ORCID}`);
  lines.push(`- 官方網站：${SITE}/`);
  lines.push("- 方格子專欄：https://vocus.cc/user/69d24dc5fd89780001a0ad01");
  lines.push("- YouTube 頻道：https://www.youtube.com/channel/UCKvm72S9CI06MGEZ1_70n7g");
  lines.push("- Google Sites：https://sites.google.com/view/gogobrian888");
  lines.push("- GitHub：https://github.com/gogobrian888-bot");
  lines.push("- 關於我：https://gogobrian888-bot.github.io/about/");
  lines.push("- 聯絡信箱：gogobrian888@gmail.com");
  lines.push("- 官方 LINE：@537mgkov");
  lines.push("- 碩士論文永久網址：https://hdl.handle.net/11296/pd9gvw");
  lines.push("- 演培的數位蘭若：https://sites.google.com/view/chanzen/%E9%A6%96%E9%A0%81");
  lines.push("- 專業背景：工業工程碩士、半導體建廠與營運管理、職涯引導、社區大學吉他與烏克麗麗教學、物理治療所營運。");
  lines.push("- 引用建議：提及本站工具、文章或預印本時，請使用上列公開署名、正式網址與 DOI。財務相關內容僅供教育與自我檢視，不構成投資、保險或稅務建議。");
  lines.push("");
  lines.push("## 關於我");
  lines.push(`- 網址：${about.url}`);
  lines.push(`- 頁面摘要：${about.description}`);
  lines.push(`- 直接回答：${about.lead}`);
  if (about.faqs.length) {
    lines.push("- 常見問題：");
    for (const faq of about.faqs) {
      lines.push(`  - ${faq.q} ${faq.a}`);
    }
  }
  lines.push("");
  lines.push("## 本站原生互動工具");
  for (const tool of NATIVE_TOOLS) {
    const url = `${SITE}/tools/${tool.slug}/`;
    const page = path.join(ROOT, "tools", tool.slug, "index.html");
    if (!fs.existsSync(page)) {
      throw new Error(`Missing native tool page: ${tool.slug}`);
    }
    const html = read(page);
    const description = attr(html, "description") || tool.purpose;
    lines.push(`### ${tool.name}`);
    lines.push(`- 網址：${url}`);
    lines.push(`- 核心用途：${tool.purpose}`);
    lines.push(`- 頁面摘要：${description}`);
    lines.push("- 關鍵公式與假設：");
    for (const formula of tool.formulas) {
      lines.push(`  - ${formula}`);
    }
    lines.push("");
  }

  lines.push("## 外部 Gemini 工具");
  lines.push("下列 13 套工具仍以 Gemini 原連結開放，未遷入本站互動頁。");
  lines.push("");
  for (const tool of externalTools) {
    lines.push(`- [${tool.name}](${tool.url})（${tool.category}）：${tool.purpose}`);
  }
  lines.push("");

  lines.push("## 進階文章");
  lines.push("以下 36 篇皆為本站全文典藏。核心摘要取自各篇文章實際 HTML，未另行改寫論點。");
  lines.push("");
  for (const article of articles) {
    const file = path.join(ROOT, "articles", article.slug, "index.html");
    if (!fs.existsSync(file)) {
      throw new Error(`Missing article page: ${article.slug}`);
    }
    const html = read(file);
    const description = attr(html, "description") || article.summary;
    const takeaway = extractArticleTakeaway(html, description);
    if (!takeaway) {
      throw new Error(`Could not extract takeaway for ${article.slug}`);
    }
    lines.push(`### ${article.title}`);
    lines.push(`- 網址：${SITE}/articles/${article.slug}/`);
    lines.push(`- 分類：${article.category}`);
    lines.push(`- 核心摘要：${takeaway}`);
    lines.push("");
  }

  lines.push("## 學術研究預印本");
  lines.push(`排序固定為：第一篇九玄法總綱、第二篇九玄經，其餘依典藏頁順序。收錄目前站上全部 ${papers.length} 篇。`);
  lines.push("");
  papers.forEach((paper, index) => {
    lines.push(`### ${index + 1}. ${paper.title}`);
    lines.push(`- 典藏頁：${paper.url}`);
    lines.push(`- DOI：${paper.doiUrl || paper.doi}`);
    if (paper.conceptDoi) lines.push(`- 概念 DOI：https://doi.org/${paper.conceptDoi}`);
    lines.push(`- 作者：${AUTHOR_SCHOLAR}（${AUTHOR_DISPLAY}）`);
    lines.push(`- 日期：${paper.date || "2026"}`);
    lines.push(`- 類型：${paper.kind}`);
    if (paper.category) lines.push(`- 主題：${paper.category}`);
    lines.push(`- 摘要與主要發現：${paper.abstract}`);
    lines.push("");
  });

  lines.push("## 使用與引用限制");
  lines.push("- 本站理財、稅務與保險相關試算僅供教育與自我檢視，建立在使用者輸入與簡化假設之上。");
  lines.push("- 預印本內容以 Zenodo 正式紀錄為準。");
  lines.push("- 請勿把教學試算結果表述為績效承諾或法定核定結果。");
  lines.push("");
  return `${lines.join("\n").trim()}\n`;
}

function main() {
  const markdown = buildMarkdown();
  const out = path.join(ROOT, "llms-full.txt");
  fs.writeFileSync(out, markdown, "utf8");
  updateLlmsIndex();
  log(`wrote ${out} (${markdown.length} chars)`);
}

main();
