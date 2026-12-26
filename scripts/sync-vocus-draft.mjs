#!/usr/bin/env node
/**
 * Detect newly published Vocus articles by Brian Chen (userId: 69d24dc5fd89780001a0ad01),
 * generate draft preview/digest pages under /articles/vocus-<shortId>/,
 * update /articles/index.html, sitemap.xml, data/vocus-synced.json, and llms-full.txt,
 * and write /tmp/vocus_new_articles.json for the GitHub Actions Draft PR workflow.
 *
 * Strictly paywall-safe: uses only public title, abstract excerpt, tags, thumbnail,
 * and canonical link back to https://vocus.cc/article/<id>.
 */

import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const SITE = "https://gogobrian888.github.io";
const STATE_PATH = path.join(ROOT, "data/vocus-synced.json");
const SUMMARY_OUT = process.env.VOCUS_SUMMARY_OUT || "/tmp/vocus_new_articles.json";
const MAX_PER_RUN = 3;

function escapeHtml(str) {
  return String(str || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function classifyCategory(title, abstract, tags) {
  const blob = `${title} ${abstract} ${tags.join(" ")}`.toLowerCase();
  if (/(理財|現金流|etf|投資|房貸|帳單|財務|fire|退休|資產|傳承|稅|儲蓄|金錢|資本市場)/.test(blob)) {
    return "理財與現金流";
  }
  if (/(九玄|道|風水|茅山|鍾馗|星宮|身心|修心|美學|吉他|音樂|冥想|經典)/.test(blob)) {
    return "經典與身心美學";
  }
  if (/(ai|職涯|履歷|ceo|彼得原理|工作|生產力|自動化|數位|演算法|系統|經營|工具)/.test(blob)) {
    return "AI 與職涯系統";
  }
  return "心理覺察與決策";
}

function cleanExcerpt(abstract) {
  const cleaned = String(abstract || "")
    .replace(/\r\n/g, "\n")
    .replace(/\n{2,}/g, "\n\n")
    .trim();
  return cleaned;
}

function shortDesc(abstract, title) {
  const flat = String(abstract || "").replace(/\s+/g, " ").trim();
  if (!flat) return `方格子《AI 複利進行曲》新文導讀：${title}`;
  return flat.length > 92 ? `${flat.slice(0, 91)}…` : flat;
}

function buildArticleHtml({ slug, id, title, abstract, desc, category, tags, date, vocusUrl, thumbUrl, isPay, readingTime }) {
  const canonical = `${SITE}/articles/${slug}/`;
  const ogImage = thumbUrl || `${SITE}/assets/og-cover.jpg`;
  const paras = cleanExcerpt(abstract)
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `        <p>${escapeHtml(p).replace(/\n/g, "<br />")}</p>`)
    .join("\n");

  const tagPills = tags
    .slice(0, 6)
    .map((t) => `<span class="tag">#${escapeHtml(t)}</span>`)
    .join(" ");

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: title,
    name: title,
    description: desc,
    datePublished: date,
    inLanguage: "zh-Hant",
    url: canonical,
    sameAs: vocusUrl,
    image: ogImage,
    author: {
      "@type": "Person",
      "@id": `${SITE}/#person`,
      name: "複利行動家 陳證安",
      alternateName: ["陳證安", "Cheng-An Chen", "Brian Chen"],
      identifier: {
        "@type": "PropertyValue",
        propertyID: "ORCID",
        value: "0009-0001-7776-8742",
      },
      url: "https://orcid.org/0009-0001-7776-8742",
    },
    isPartOf: {
      "@type": "WebSite",
      name: "複利行動家 陳證安",
      url: `${SITE}/`,
    },
    ...(tags.length ? { keywords: tags.join(", ") } : {}),
  };

  return `<!DOCTYPE html>
<html lang="zh-Hant">
<head>
<!-- Google tag (gtag.js) -->
<script async src="https://www.googletagmanager.com/gtag/js?id=G-6TL5PXCXC7"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
  gtag('config', 'G-6TL5PXCXC7');
</script>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}｜專欄文章｜複利行動家 陳證安</title>
  <meta name="description" content="${escapeHtml(desc)}" />
  <link rel="canonical" href="${canonical}" />
  <meta name="author" content="複利行動家 陳證安" />
  <meta property="og:type" content="article" />
  <meta property="og:title" content="${escapeHtml(title)}" />
  <meta property="og:description" content="${escapeHtml(desc)}" />
  <meta property="og:url" content="${canonical}" />
  <meta property="og:locale" content="zh_TW" />
  <meta property="og:image" content="${escapeHtml(ogImage)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:image" content="${escapeHtml(ogImage)}" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@400;500;700&family=Noto+Serif+TC:wght@600;700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="/assets/site.css" />
  <script type="application/ld+json">
${JSON.stringify(jsonLd, null, 2)}
  </script>
</head>
<body>
  <a class="skip" href="#main">跳到主要內容</a>
  <header class="site-header">
    <div class="site-header-inner">
      <a class="brand" href="/">
        <strong>複利行動家 陳證安</strong>
      </a>
      <nav class="site-nav" aria-label="主導覽">
        <a href="/">首頁</a>
        <a href="/tools/">AI 工具</a>
        <a href="/articles/" aria-current="page">專欄文章</a>
        <a href="/papers/">研究典藏</a>
        <a href="/about/">關於我</a>
      </nav>
    </div>
  </header>

  <main id="main" class="wrap measure">
    <nav class="breadcrumb">
      <a href="/">首頁</a><span>／</span><a href="/articles/">專欄文章</a><span>／</span><span>${escapeHtml(category)}</span>
    </nav>

    <article class="card" style="padding: 32px 28px;">
      <span class="kicker">方格子《AI 複利進行曲》新文導讀 ・ ${escapeHtml(date)}</span>
      <h1 style="margin-top: 10px;">${escapeHtml(title)}</h1>
      <p style="color: var(--muted); font-size: 0.92rem; margin-bottom: 18px;">
        分類：${escapeHtml(category)} ・ ${isPay ? "方格子會員／付費專欄" : "方格子公開專欄"}${readingTime ? ` ・ 預計閱讀約 ${readingTime} 分鐘` : ""}
      </p>
      ${thumbUrl ? `<figure style="margin: 0 0 22px;"><img src="${escapeHtml(thumbUrl)}" alt="${escapeHtml(title)}" style="width: 100%; border-radius: 12px; border: 1px solid var(--border);" loading="lazy" /></figure>` : ""}
      <div class="prose">
${paras || `        <p>${escapeHtml(desc)}</p>`}
      </div>
      ${tagPills ? `<div style="margin-top: 20px; display: flex; flex-wrap: wrap; gap: 8px;">${tagPills}</div>` : ""}
      <div style="margin-top: 28px; padding-top: 20px; border-top: 1px solid var(--border); display: flex; flex-wrap: wrap; gap: 12px; align-items: center;">
        <a class="btn btn-primary" href="${escapeHtml(vocusUrl)}" target="_blank" rel="noopener">前往方格子閱讀全文 →</a>
        <a class="btn btn-secondary" href="/articles/">← 返回專欄文章列表</a>
      </div>
    </article>
  </main>

  <footer class="site-footer">
    <div class="site-footer-inner">
      <div>© 2026 複利行動家 陳證安 ｜ <a href="/about/">關於我</a></div>
      <div>原文首發於方格子 Vocus《AI 複利進行曲》</div>
      <div>聯絡信箱：<a href="mailto:gogobrian888@gmail.com">gogobrian888@gmail.com</a></div>
    </div>
  </footer>
  <script src="/assets/site.js"></script>
</body>
</html>
`;
}

function buildIndexCard({ slug, title, desc, category, thumbUrl, isPay }) {
  const img = thumbUrl || "/assets/og-cover.jpg";
  const pill = isPay ? "方格子專欄" : "方格子新文";
  const searchAttr = `${title} ${desc} ${category}`;
  return `      <a class="layer-card media-card" href="/articles/${slug}/" data-article-card data-category="${escapeHtml(category)}" data-search="${escapeHtml(searchAttr)}">
        <span class="media-thumb">
          <img src="${escapeHtml(img)}" alt="${escapeHtml(title)}文章封面" width="1280" height="800" loading="lazy" />
          <span class="media-pill">${pill}</span>
        </span>
        <span class="media-body">
          <span class="num">${escapeHtml(category)}</span>
          <h2>${escapeHtml(title)}</h2>
          <p>${escapeHtml(desc)}</p>
        </span>
      </a>`;
}

async function fetchVocusArticles(userId) {
  const url = `https://api.sosreader.com/api/articles?userId=${encodeURIComponent(userId)}&num=10&status=2`;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, {
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; gogobrian888-vocus-sync/1.0)",
          Accept: "application/json",
        },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      return Array.isArray(json.articles) ? json.articles : [];
    } catch (err) {
      if (attempt < 3) {
        await new Promise((r) => setTimeout(r, attempt * 2000));
      } else {
        console.warn(`[sync-vocus] Fetch failed after 3 attempts: ${err.message}`);
        return [];
      }
    }
  }
  return [];
}

async function main() {
  const state = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
  const cutoffTs = Date.parse(state.cutoffDate || "2026-12-25T00:00:00.000Z");
  const seen = new Set(state.seenIds || []);

  const articlesIdxPath = path.join(ROOT, "articles/index.html");
  let articlesIdx = fs.readFileSync(articlesIdxPath, "utf8");

  const fetched = await fetchVocusArticles(state.userId);
  const candidates = fetched
    .filter((a) => {
      if (!a || !a._id || !a.title) return false;
      if (seen.has(a._id)) return false;
      const pubTs = Date.parse(a.lastPublishAt || a.createdAt || a.updatedAt || "");
      if (!Number.isFinite(pubTs) || pubTs < cutoffTs) return false;
      // Skip if exact title already exists in articles/index.html
      if (articlesIdx.includes(`<h2>${escapeHtml(a.title.trim())}</h2>`)) return false;
      return true;
    })
    .slice(0, MAX_PER_RUN);

  if (!candidates.length) {
    console.log("[sync-vocus] No new Vocus articles detected.");
    fs.writeFileSync(SUMMARY_OUT, JSON.stringify([], null, 2));
    return;
  }

  const created = [];
  const cardsHtml = [];
  const sitemapPath = path.join(ROOT, "sitemap.xml");
  let sitemap = fs.readFileSync(sitemapPath, "utf8");

  for (const a of candidates) {
    const id = String(a._id);
    const slug = `vocus-${id.slice(0, 8)}`;
    const title = String(a.title).trim();
    const abstract = String(a.abstract || "");
    const desc = shortDesc(abstract, title);
    const tags = Array.isArray(a.tags)
      ? a.tags.map((t) => (typeof t === "string" ? t : t?.title)).filter(Boolean)
      : [];
    const category = classifyCategory(title, abstract, tags);
    const date = String(a.lastPublishAt || a.createdAt || new Date().toISOString()).slice(0, 10);
    const vocusUrl = `https://vocus.cc/article/${id}`;
    const thumbUrl = a.thumbnailUrl && String(a.thumbnailUrl).startsWith("http") ? String(a.thumbnailUrl) : "";
    const isPay = Boolean(a.isPay || (a.paywallType && a.paywallType !== "none"));
    const readingTime = Number(a.readingTime) || null;

    const dir = path.join(ROOT, "articles", slug);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(
      path.join(dir, "index.html"),
      buildArticleHtml({ slug, id, title, abstract, desc, category, tags, date, vocusUrl, thumbUrl, isPay, readingTime }),
      "utf8"
    );

    cardsHtml.push(buildIndexCard({ slug, title, desc, category, thumbUrl, isPay }));

    const loc = `${SITE}/articles/${slug}/`;
    if (!sitemap.includes(loc)) {
      const entry = `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${date}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.8</priority>\n  </url>\n</urlset>`;
      sitemap = sitemap.replace("</urlset>", entry);
    }

    seen.add(id);
    created.push({ id, slug, title, category, date, vocusUrl, siteUrl: loc, isPay });
  }

  // Insert cards right after marker
  articlesIdx = articlesIdx.replace(
    "<!-- VOCUS-NEW-CARDS -->",
    `<!-- VOCUS-NEW-CARDS -->\n${cardsHtml.join("\n")}`
  );

  // Update article count label dynamically
  const totalDirs = fs
    .readdirSync(path.join(ROOT, "articles"), { withFileTypes: true })
    .filter((d) => d.isDirectory()).length;
  articlesIdx = articlesIdx.replace(
    /<p class="lead" data-article-count>目前收錄 \d+ 篇。<\/p>/,
    `<p class="lead" data-article-count>目前收錄 ${totalDirs} 篇。</p>`
  );

  fs.writeFileSync(articlesIdxPath, articlesIdx, "utf8");
  fs.writeFileSync(sitemapPath, sitemap, "utf8");

  state.seenIds = [...seen];
  fs.writeFileSync(STATE_PATH, JSON.stringify(state, null, 2) + "\n", "utf8");

  // Rebuild llms-full.txt so GEO index stays 100% in sync
  execSync("node scripts/build-llms-full.mjs", { cwd: ROOT, stdio: "inherit" });

  fs.writeFileSync(SUMMARY_OUT, JSON.stringify(created, null, 2));
  const prTitle =
    created.length === 1
      ? `draft(vocus): ${created[0].title}`
      : `draft(vocus): 新增 ${created.length} 篇方格子專欄草稿`;
  const rows = created
    .map(
      (x) =>
        `- **${x.title}**（${x.date}｜${x.category}）\n  - 原文：${x.vocusUrl}\n  - 站內草稿頁：\`/articles/${x.slug}/index.html\``
    )
    .join("\n");
  const prBody = [
    "### 方格子《AI 複利進行曲》新文自動偵測草稿",
    "",
    rows,
    "",
    "---",
    "**審核與上線方式：**",
    "1. 本草稿僅擷取方格子公開標題、摘要與封面圖（**完全不外洩付費牆後全文**），並附「前往方格子閱讀全文」導流按鈕。",
    "2. 若要直接以「導讀＋引流卡」形式發布，點下方 **Ready for review → Merge** 即可自動上線並觸發 IndexNow 推播！",
    '3. 若想把全文典藏進官網，合併前直接編輯該篇 `index.html` 的 `<div class="prose">` 貼上全文即可。',
  ].join("\n");
  fs.writeFileSync("/tmp/vocus_pr_title.txt", prTitle, "utf8");
  fs.writeFileSync("/tmp/vocus_pr_body.md", prBody, "utf8");
  console.log(`[sync-vocus] Prepared ${created.length} new Vocus article draft(s):`);
  for (const c of created) {
    console.log(`  - [${c.date}] ${c.title} -> /articles/${c.slug}/ (${c.category})`);
  }
}

main().catch((err) => {
  console.error("[sync-vocus] ERROR:", err);
  process.exit(1);
});
