#!/usr/bin/env node
/**
 * Daily ORCID preprint sync for 複利行動家 陳證安
 * ORCID: 0009-0001-7776-8742
 *
 * Generates:
 * - /papers/index.html
 * - /papers/<zenodo-id>/index.html
 * - llms.txt ORCID block
 * - sitemap.xml
 * - homepage Person JSON-LD
 *
 * Only ORCID/Zenodo preprints are published, plus the named 九玄經 pin if needed.
 * Sort order is fixed: #1 九玄法 flagship, #2 九玄經, then remaining preprints.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const ORCID = "0009-0001-7776-8742";
const SITE = "https://gogobrian888-bot.github.io";
const AUTHOR_DISPLAY = "複利行動家 陳證安";
const AUTHOR_SCHOLAR = "Chen, Cheng-An";
const FLAGSHIP_CONCEPT_DOI = "10.5281/zenodo.25188906";
const FLAGSHIP_VERSION_DOI = "10.5281/zenodo.25188907";
const USER_AGENT = "gogobrian888-orcid-sync/1.0 (https://gogobrian888-bot.github.io/)";

const CATEGORIES = [
  "投資理財與資產配置",
  "九玄法與決策模型",
  "經典文化與身心",
  "AI 系統與隱私",
];

function log(...args) {
  console.log("[sync-orcid]", ...args);
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function decodeEntities(value) {
  return String(value ?? "")
    .replace(/&nbsp;/g, " ")
    .replace(/&mdash;/g, "—")
    .replace(/&ndash;/g, "–")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}

function stripHtml(value) {
  return decodeEntities(String(value ?? "").replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchJson(url, accept = "application/json") {
  const res = await fetch(url, {
    headers: {
      Accept: accept,
      "User-Agent": USER_AGENT,
    },
  });
  if (!res.ok) {
    throw new Error(`${url} -> ${res.status}`);
  }
  return res.json();
}

async function fetchJsonSafe(url, accept) {
  try {
    return await fetchJson(url, accept);
  } catch (err) {
    log("fallback:", err.message);
    return null;
  }
}

function doiList(externalIds) {
  return (externalIds?.["external-id"] || []).filter((item) => item["external-id-type"] === "doi");
}

function zenodoIdFromDoi(doi) {
  const match = String(doi || "").match(/zenodo\.(\d+)/i);
  return match ? match[1] : null;
}

function isGenericOrcidType(type) {
  if (!type) return true;
  return ["other", "undefined", "work", "publication"].includes(String(type).toLowerCase());
}

function isZenodoPreprint(resourceType) {
  if (!resourceType) return false;
  const subtype = String(resourceType.subtype || "").toLowerCase();
  const title = String(resourceType.title || "").toLowerCase();
  const type = String(resourceType.type || "").toLowerCase();
  return subtype === "preprint" || title === "preprint" || (type === "publication" && title.includes("preprint"));
}

function isPreprintRecord({ orcidType, zenodoType }) {
  const normalized = String(orcidType || "").toLowerCase();
  if (normalized === "preprint") return true;
  if (normalized && !isGenericOrcidType(normalized)) return false;
  return isZenodoPreprint(zenodoType);
}

function categorize(title, description) {
  const text = `${title} ${description}`.toLowerCase();
  if (/zero-trust|de-identification|privacy|隱私|去識別/.test(text)) {
    return "AI 系統與隱私";
  }
  if (/九玄|jiu-xuan|jxf-|關注點分離/.test(text)) {
    return "九玄法與決策模型";
  }
  if (/etf|0050|portfolio|dollar-cost|take-profit|定期定額|再平衡|出場|資產|投資|報酬|decumulation|現金流|lucky day/.test(text)) {
    return "投資理財與資產配置";
  }
  return "經典文化與身心";
}

function isFlagship(paper) {
  return (
    paper.conceptDoi === FLAGSHIP_CONCEPT_DOI ||
    paper.doi === FLAGSHIP_VERSION_DOI ||
    paper.doi === FLAGSHIP_CONCEPT_DOI ||
    /Formalizing the Jiu-Xuan-Fa Framework/i.test(paper.title)
  );
}

function isJiuxuanjing(paper) {
  return /九玄經/.test(paper.title || "");
}

function pinRank(paper) {
  if (isFlagship(paper)) return 0;
  if (isJiuxuanjing(paper)) return 1;
  return 2;
}

function formatDate(paper) {
  if (paper.publicationDate) return paper.publicationDate;
  const year = paper.year || "2026";
  const month = String(paper.month || "01").padStart(2, "0");
  const day = String(paper.day || "01").padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function scholarDate(iso) {
  return String(iso || "").replaceAll("-", "/");
}

function apaCitation(paper) {
  const year = (paper.publicationDate || paper.year || "2026").slice(0, 4);
  return `${AUTHOR_SCHOLAR} (${year}). ${paper.title}. Zenodo. https://doi.org/${paper.doi}`;
}

function bibtexCitation(paper) {
  const year = (paper.publicationDate || paper.year || "2026").slice(0, 4);
  const key = `chen${year}zenodo${paper.zenodoId}`;
  const title = paper.title.replaceAll("{", "\\{").replaceAll("}", "\\}");
  return `@article{${key},
  title={${title}},
  author={${AUTHOR_SCHOLAR}},
  year={${year}},
  publisher={Zenodo},
  doi={${paper.doi}},
  url={https://doi.org/${paper.doi}}
}`;
}

function chrome(current) {
  const item = (href, label, key) =>
    `<a href="${href}"${current === key ? ' aria-current="page"' : ""}>${label}</a>`;
  return `
  <a class="skip" href="#main">跳至主要內容</a>
  <header class="site-header">
    <div class="site-header-inner">
      <a class="brand" href="/">
        <strong>複利行動家 陳證安</strong>
        <span>Brian Chen ・ ORCID ${ORCID}</span>
      </a>
      <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="site-nav">目錄</button>
      <nav class="site-nav" id="site-nav">
        ${item("/", "首頁", "home")}
        ${item("/tools/", "入門小工具", "tools")}
        ${item("/articles/", "進階文章", "articles")}
        ${item("/papers/", "學術研究", "papers")}
        ${item("/about/", "關於我", "about")}
      </nav>
    </div>
  </header>`;
}

function footer() {
  return `
  <footer class="site-footer">
    <div class="site-footer-inner">
      <div>© 2026 ${AUTHOR_DISPLAY} ｜ <a href="/about/">關於我</a> ｜ <a href="/sitemap.xml">sitemap.xml</a> ｜ <a href="/llms.txt">llms.txt</a> ｜ <a href="/llms-full.txt">llms-full.txt</a></div>
      <div>學術預印本每日自 ORCID 同步，僅收錄 preprint 並保留正式 DOI。</div>
    </div>
  </footer>
  <script src="/assets/site.js"></script>`;
}

function headCommon({ title, description, canonical, extra = "" }) {
  return `<!DOCTYPE html>
<html lang="zh-Hant">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}" />
  <link rel="canonical" href="${escapeHtml(canonical)}" />
  <meta property="og:title" content="${escapeHtml(title)}" />
  <meta property="og:description" content="${escapeHtml(description)}" />
  <meta property="og:url" content="${escapeHtml(canonical)}" />
  <meta property="og:locale" content="zh_TW" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@400;500;700&family=Noto+Serif+TC:wght@600;700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="/assets/site.css" />
  ${extra}
</head>`;
}

async function resolveZenodo(dois) {
  const ids = [...new Set(dois.map(zenodoIdFromDoi).filter(Boolean))].sort(
    (a, b) => Number(b) - Number(a)
  );
  const records = [];
  for (const id of ids) {
    const rec = await fetchJsonSafe(`https://zenodo.org/api/records/${id}`);
    if (rec) {
      records.push(rec);
      // Highest id is usually the version record; one successful fetch is enough.
      break;
    }
  }
  if (!records.length) return null;
  return records[0];
}

async function collectWorks() {
  const data = await fetchJson(`https://pub.orcid.org/v3.0/${ORCID}/works`);
  const groups = data.group || [];
  const included = [];
  const excluded = [];

  for (const group of groups) {
    const summaries = group["work-summary"] || [];
    const primary = summaries[0];
    if (!primary) continue;

    const title = primary.title?.title?.value || "Untitled Work";
    const orcidType = primary.type || summaries.find((s) => s.type)?.type || "";
    const putCode = primary["put-code"];
    const year = primary["publication-date"]?.year?.value || "";
    const month = primary["publication-date"]?.month?.value || "";
    const day = primary["publication-date"]?.day?.value || "";

    const dois = new Set();
    for (const summary of summaries) {
      for (const item of doiList(summary["external-ids"])) {
        if (item["external-id-value"]) dois.add(item["external-id-value"]);
      }
    }
    for (const item of doiList(group["external-ids"])) {
      if (item["external-id-value"]) dois.add(item["external-id-value"]);
    }

    const zenodo = await resolveZenodo([...dois]);
    const zenodoType = zenodo?.metadata?.resource_type || null;
    const preprint = isPreprintRecord({ orcidType, zenodoType });
    // 九玄經 is pinned at #2 by editorial request. Include it even if ORCID/Zenodo
    // currently classify JXF-10 as a presentation, and report that mismatch.
    const keep = preprint || isJiuxuanjing({ title });

    const detail =
      putCode && !zenodo?.metadata?.description
        ? await fetchJsonSafe(`https://pub.orcid.org/v3.0/${ORCID}/work/${putCode}`)
        : null;

    const versionDoi = zenodo?.doi || [...dois].sort().at(-1) || "";
    const conceptDoi = zenodo?.conceptdoi || "";
    const zenodoId = String(zenodo?.id || zenodoIdFromDoi(versionDoi) || "");
    const description = stripHtml(
      zenodo?.metadata?.description || detail?.["short-description"] || ""
    );
    const publicationDate =
      zenodo?.metadata?.publication_date ||
      [year, month && String(month).padStart(2, "0"), day && String(day).padStart(2, "0")]
        .filter(Boolean)
        .join("-");

    const record = {
      title: zenodo?.metadata?.title || detail?.title?.title?.value || title,
      orcidType,
      zenodoType: zenodoType?.title || zenodoType?.subtype || "",
      putCode,
      doi: versionDoi,
      conceptDoi,
      zenodoId,
      year: year || (publicationDate || "").slice(0, 4),
      month,
      day,
      publicationDate,
      description,
      category: "",
      landing: zenodoId ? `${SITE}/papers/${zenodoId}/` : `${SITE}/papers/`,
    };
    record.category = categorize(record.title, record.description);

    if (!keep || !record.zenodoId || !record.doi) {
      excluded.push(record);
      log(`exclude [${orcidType || "unknown"}/${record.zenodoType || "n/a"}] ${record.title}`);
      continue;
    }

    included.push(record);
    const note = preprint ? "" : " [pinned 九玄經; ORCID/Zenodo type is not preprint]";
    log(`include [${record.category}] ${record.zenodoId} ${record.title}${note}`);
  }

  included.sort((a, b) => {
    const rank = pinRank(a) - pinRank(b);
    if (rank !== 0) return rank;
    return String(b.publicationDate).localeCompare(String(a.publicationDate)) || Number(b.zenodoId) - Number(a.zenodoId);
  });

  return { included, excluded, totalGroups: groups.length };
}

function renderPapersIndex(papers) {
  const cards = papers
    .map((paper, index) => {
      const summary = paper.description
        ? paper.description.slice(0, 180) + (paper.description.length > 180 ? "……" : "")
        : "此預印本已於 Zenodo 發布，歡迎進入典藏頁閱讀摘要與引用格式。";
      const pin = isFlagship(paper)
        ? `<span class="badge gold">九玄法旗艦・置頂</span>`
        : isJiuxuanjing(paper)
          ? `<span class="badge gold">九玄經・置頂</span>`
          : "";
      const search = [paper.title, paper.doi, paper.conceptDoi, paper.category, paper.description, paper.year].join(" ");
      return `
      <article class="paper-card" data-paper-card data-category="${escapeHtml(paper.category)}" data-search="${escapeHtml(search)}">
        <div class="badges">
          ${pin}
          <span class="badge teal">${escapeHtml(paper.category)}</span>
          <span class="badge">${escapeHtml((paper.publicationDate || paper.year || "").slice(0, 4))}</span>
          <span class="badge gold">DOI ${escapeHtml(paper.doi)}</span>
        </div>
        <h2><a href="/papers/${escapeHtml(paper.zenodoId)}/">${escapeHtml(paper.title)}</a></h2>
        <p>${escapeHtml(summary)}</p>
        <div class="badges">
          <span class="badge">#${index + 1}</span>
          <a class="btn" href="/papers/${escapeHtml(paper.zenodoId)}/">閱讀典藏頁</a>
          <a class="btn gold" href="https://doi.org/${escapeHtml(paper.doi)}" target="_blank" rel="noopener">Zenodo DOI</a>
        </div>
      </article>`;
    })
    .join("\n");

  const tabs = [`<button class="tab" type="button" data-paper-filter="all" aria-pressed="true">全部預印本</button>`]
    .concat(
      CATEGORIES.map(
        (cat) =>
          `<button class="tab" type="button" data-paper-filter="${escapeHtml(cat)}" aria-pressed="false">${escapeHtml(cat)}</button>`
      )
    )
    .join("\n");

  return `${headCommon({
    title: "學術研究典藏｜複利行動家 陳證安",
    description: "複利行動家 陳證安的 Zenodo 預印本典藏。可依主題篩選、搜尋，並複製 APA 與 BibTeX 引用。",
    canonical: `${SITE}/papers/`,
    extra: `<meta property="og:type" content="website" />
  <!-- GEO-JSONLD:START -->
  <script type="application/ld+json">
  ${JSON.stringify({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Person",
        "@id": `${SITE}/#person`,
        name: "陳證安",
        alternateName: ["複利行動家 陳證安", "Brian Chen", "Chen, Cheng-An", "Chen, C.-A."],
        url: `${SITE}/`,
        identifier: { "@type": "PropertyValue", propertyID: "ORCID", value: ORCID },
        sameAs: [
          `https://orcid.org/${ORCID}`,
          "https://vocus.cc/user/69d24dc5fd89780001a0ad01",
          "https://www.youtube.com/channel/UCKvm72S9CI06MGEZ1_70n7g",
          "https://sites.google.com/view/gogobrian888",
          "https://github.com/gogobrian888-bot",
        ],
      },
      {
        "@type": "WebSite",
        "@id": `${SITE}/#website`,
        url: `${SITE}/`,
        name: AUTHOR_DISPLAY,
        inLanguage: "zh-Hant",
        publisher: { "@id": `${SITE}/#person` },
        author: { "@id": `${SITE}/#person` },
      },
    ],
  }, null, 2)}
  </script>
  <!-- GEO-JSONLD:END -->`,
  })}
<body>
  ${chrome("papers")}
  <main id="main" class="wrap">
    <nav class="breadcrumb"><a href="/">首頁</a><span>／</span><span>學術研究</span></nav>
    <section class="hero">
      <span class="kicker">第三層 ・ 學術研究</span>
      <h1>預印本典藏</h1>
      <p class="lead">此處收錄 ORCID 與 Zenodo 預印本。排序固定為：第一篇九玄法總綱、第二篇九玄經，其餘依發布日期排列。每篇皆有獨立典藏頁、Google Scholar 詮釋資料與引用格式。</p>
    </section>
    <div class="toolbar">
      <input class="search" data-paper-search type="search" placeholder="搜尋題名、DOI、摘要或主題…" />
      <div class="tabs">${tabs}</div>
    </div>
    <p class="lead" data-paper-count>目前收錄 ${papers.length} 篇，其中 ORCID／Zenodo 預印本 ${papers.filter((paper) => String(paper.orcidType).toLowerCase() === "preprint").length} 篇。</p>
    <section class="paper-list">
      ${cards}
    </section>
    <p class="empty" data-paper-empty hidden>沒有符合條件的預印本，請改用其他關鍵字或主題。</p>
  </main>
  ${footer()}
</body>
</html>
`;
}

function renderPaperPage(paper) {
  const canonical = `${SITE}/papers/${paper.zenodoId}/`;
  const description = paper.description || `${paper.title}。${AUTHOR_DISPLAY} 發表於 Zenodo 的學術預印本。`;
  const apa = apaCitation(paper);
  const bib = bibtexCitation(paper);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ScholarlyArticle",
    headline: paper.title,
    name: paper.title,
    author: {
      "@type": "Person",
      name: "陳證安",
      alternateName: AUTHOR_SCHOLAR,
      identifier: ORCID,
      url: `${SITE}/`,
    },
    datePublished: paper.publicationDate,
    publisher: { "@type": "Organization", name: "Zenodo" },
    identifier: `https://doi.org/${paper.doi}`,
    sameAs: [`https://doi.org/${paper.doi}`, paper.conceptDoi ? `https://doi.org/${paper.conceptDoi}` : null].filter(Boolean),
    url: canonical,
    description,
    inLanguage: /[A-Za-z]{4,}/.test(paper.title) && !/[\u4e00-\u9fff]/.test(paper.title) ? "en" : "zh-Hant",
  };

  const scholar = `
  <meta name="citation_title" content="${escapeHtml(paper.title)}" />
  <meta name="citation_author" content="${escapeHtml(AUTHOR_SCHOLAR)}" />
  <meta name="citation_publication_date" content="${escapeHtml(scholarDate(paper.publicationDate))}" />
  <meta name="citation_online_date" content="${escapeHtml(scholarDate(paper.publicationDate))}" />
  <meta name="citation_doi" content="${escapeHtml(paper.doi)}" />
  <meta name="citation_abstract_html_url" content="${escapeHtml(canonical)}" />
  <meta name="citation_technical_report_institution" content="Zenodo" />
  <meta property="og:type" content="article" />
  <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>`;

  return `${headCommon({
    title: `${paper.title}｜學術研究典藏`,
    description: description.slice(0, 150),
    canonical,
    extra: scholar,
  })}
<body>
  ${chrome("papers")}
  <main id="main" class="wrap">
    <nav class="breadcrumb">
      <a href="/">首頁</a><span>／</span>
      <a href="/papers/">學術研究</a><span>／</span>
      <span>${escapeHtml(paper.zenodoId)}</span>
    </nav>
    <article class="paper-hero">
      <div class="badges">
        ${isFlagship(paper) ? '<span class="badge gold">九玄法旗艦</span>' : ""}
        ${isJiuxuanjing(paper) ? '<span class="badge gold">九玄經</span>' : ""}
        <span class="badge teal">${escapeHtml(paper.category)}</span>
        <span class="badge">${escapeHtml(paper.publicationDate || paper.year)}</span>
        <span class="badge gold">Preprint</span>
      </div>
      <h1>${escapeHtml(paper.title)}</h1>
      <p class="lead">${AUTHOR_DISPLAY} ・ ${AUTHOR_SCHOLAR} ・ ORCID ${ORCID}</p>
      <div class="actions">
        <a class="btn primary" href="https://doi.org/${escapeHtml(paper.doi)}" target="_blank" rel="noopener">開啟 Zenodo DOI</a>
        ${paper.conceptDoi ? `<a class="btn" href="https://doi.org/${escapeHtml(paper.conceptDoi)}" target="_blank" rel="noopener">概念 DOI</a>` : ""}
        <button class="btn gold" type="button" data-copy="#apa-citation">複製 APA</button>
        <button class="btn" type="button" data-copy="#bib-citation">複製 BibTeX</button>
        <a class="btn" href="/papers/">返回典藏目錄</a>
      </div>
    </article>

    <section class="meta-card">
      <h2>摘要與書目資料</h2>
      <dl class="meta-grid">
        <dt>作者</dt><dd>${AUTHOR_DISPLAY}（${AUTHOR_SCHOLAR}）</dd>
        <dt>ORCID</dt><dd><a href="https://orcid.org/${ORCID}">${ORCID}</a></dd>
        <dt>發布日期</dt><dd>${escapeHtml(paper.publicationDate || paper.year)}</dd>
        <dt>版本 DOI</dt><dd><a href="https://doi.org/${escapeHtml(paper.doi)}">${escapeHtml(paper.doi)}</a></dd>
        <dt>概念 DOI</dt><dd>${paper.conceptDoi ? `<a href="https://doi.org/${escapeHtml(paper.conceptDoi)}">${escapeHtml(paper.conceptDoi)}</a>` : "—"}</dd>
        <dt>主題</dt><dd>${escapeHtml(paper.category)}</dd>
        <dt>類型</dt><dd>Zenodo Preprint</dd>
      </dl>
      <div class="prose" style="margin-top:18px">
        <p>${escapeHtml(description)}</p>
      </div>
    </section>

    <section class="meta-card">
      <h2>引用格式</h2>
      <p class="tag">APA</p>
      <pre id="apa-citation" class="prose">${escapeHtml(apa)}</pre>
      <p class="tag">BibTeX</p>
      <pre id="bib-citation" class="prose">${escapeHtml(bib)}</pre>
    </section>
    <p class="disclaimer">本頁為預印本典藏與引用輔助，內容以 Zenodo 正式紀錄為準。若主題涉及財務或決策，僅供研究與教育參考，不構成投資、保險或稅務建議。</p>
  </main>
  ${footer()}
</body>
</html>
`;
}

function writePapers(papers) {
  const papersDir = path.join(ROOT, "papers");
  fs.mkdirSync(papersDir, { recursive: true });
  const keep = new Set(papers.map((paper) => paper.zenodoId));

  for (const entry of fs.readdirSync(papersDir, { withFileTypes: true })) {
    if (entry.isDirectory() && !keep.has(entry.name)) {
      fs.rmSync(path.join(papersDir, entry.name), { recursive: true, force: true });
    }
  }

  fs.writeFileSync(path.join(papersDir, "index.html"), renderPapersIndex(papers), "utf8");
  for (const paper of papers) {
    const dir = path.join(papersDir, paper.zenodoId);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "index.html"), renderPaperPage(paper), "utf8");
  }
}

function updateLlms(papers) {
  const file = path.join(ROOT, "llms.txt");
  let llms = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : `# ${AUTHOR_DISPLAY}\n`;
  const start = "<!-- ORCID-AUTO-SYNC:START -->";
  const end = "<!-- ORCID-AUTO-SYNC:END -->";
  const lines = papers.map((paper) => {
    const year = (paper.publicationDate || paper.year || "2026").slice(0, 4);
    const kind =
      String(paper.orcidType).toLowerCase() === "preprint"
        ? "Zenodo Preprint"
        : `Zenodo ${paper.zenodoType || paper.orcidType}`;
    return `- [${paper.title}](${paper.landing})：${AUTHOR_SCHOLAR} (${year}). ${kind}. DOI https://doi.org/${paper.doi}`;
  });
  const block = `${start}\n${lines.join("\n")}\n${end}`;
  if (llms.includes(start) && llms.includes(end)) {
    llms = llms.replace(new RegExp(`${start}[\\s\\S]*?${end}`), block);
  } else {
    llms += `\n\n## ORCID 自動同步預印本清單\n${block}\n`;
  }

  const extraLinks = [
    `- [入門小工具](${SITE}/tools/)：互動試算與實作工具。`,
    `- [進階文章](${SITE}/articles/)：深讀長文與框架。`,
    `- [學術研究](${SITE}/papers/)：Zenodo 預印本典藏。`,
    `- [關於我](${SITE}/about/)：作者身分、學經歷與官方平台驗證頁。`,
  ];
  for (const line of extraLinks) {
    if (!llms.includes(line)) {
      llms = llms.replace("## 官方連結與索引", `## 官方連結與索引\n${line}`);
    }
  }
  fs.writeFileSync(file, llms, "utf8");
}

function collectSiteUrls(papers) {
  const urls = [
    { loc: `${SITE}/`, priority: "1.0", changefreq: "weekly" },
    { loc: `${SITE}/about/`, priority: "0.9", changefreq: "monthly" },
    { loc: `${SITE}/tools/`, priority: "0.9", changefreq: "weekly" },
    { loc: `${SITE}/articles/`, priority: "0.9", changefreq: "weekly" },
    { loc: `${SITE}/papers/`, priority: "0.9", changefreq: "daily" },
  ];

  for (const folder of ["tools", "articles"]) {
    const dir = path.join(ROOT, folder);
    if (!fs.existsSync(dir)) continue;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory() && fs.existsSync(path.join(dir, entry.name, "index.html"))) {
        urls.push({ loc: `${SITE}/${folder}/${entry.name}/`, priority: "0.8", changefreq: "monthly" });
      }
    }
  }

  for (const paper of papers) {
    urls.push({ loc: `${SITE}/papers/${paper.zenodoId}/`, priority: "0.8", changefreq: "monthly" });
  }
  return urls;
}

function updateSitemap(papers) {
  const today = new Date().toISOString().slice(0, 10);
  const urls = collectSiteUrls(papers);
  const body = urls
    .map(
      (item) => `  <url>
    <loc>${item.loc}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${item.changefreq}</changefreq>
    <priority>${item.priority}</priority>
  </url>`
    )
    .join("\n");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${body}
</urlset>
`;
  fs.writeFileSync(path.join(ROOT, "sitemap.xml"), xml, "utf8");
}

function updateHomepageJsonLd(papers) {
  const file = path.join(ROOT, "index.html");
  if (!fs.existsSync(file)) return;
  let html = fs.readFileSync(file, "utf8");
  const start = "<!-- ORCID-JSONLD:START -->";
  const end = "<!-- ORCID-JSONLD:END -->";
  const flagship = papers.find(isFlagship) || papers[0];
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Person",
        "@id": `${SITE}/#person`,
        name: "陳證安",
        alternateName: ["複利行動家 陳證安", "Brian Chen", "Chen, Cheng-An", "Chen, C.-A."],
        jobTitle: "複利行動家 / 跨界系統架構師",
        url: `${SITE}/`,
        email: "mailto:gogobrian888@gmail.com",
        identifier: {
          "@type": "PropertyValue",
          propertyID: "ORCID",
          value: ORCID,
        },
        sameAs: [
          `https://orcid.org/${ORCID}`,
          "https://vocus.cc/user/69d24dc5fd89780001a0ad01",
          "https://www.youtube.com/channel/UCKvm72S9CI06MGEZ1_70n7g",
          "https://sites.google.com/view/gogobrian888",
          "https://github.com/gogobrian888-bot",
          flagship ? `https://doi.org/${flagship.conceptDoi || flagship.doi}` : null,
        ].filter(Boolean),
        subjectOf: papers.map((paper) => ({
          "@type": "ScholarlyArticle",
          name: paper.title,
          identifier: `https://doi.org/${paper.doi}`,
          url: paper.landing,
          datePublished: paper.publicationDate,
          publisher: { "@type": "Organization", name: "Zenodo" },
        })),
        knowsAbout: [
          "Jiu-Xuan-Fa Four-Dimensional Holographic Decision Architecture",
          "AI 自動化與隱私去識別化",
          "資產配置與量化複利系統",
          "工業工程與營運標準化",
          "物理治療所營運管理",
          "吉他與烏克麗麗教學",
          "人文藝術推廣",
        ],
      },
      {
        "@type": "WebSite",
        "@id": `${SITE}/#website`,
        url: `${SITE}/`,
        name: AUTHOR_DISPLAY,
        inLanguage: "zh-Hant",
        publisher: { "@id": `${SITE}/#person` },
        author: { "@id": `${SITE}/#person` },
        description: "以三層架構整理入門小工具、進階文章與 Zenodo 學術預印本。",
      },
    ],
  };
  const block = `${start}
  <script type="application/ld+json">
  ${JSON.stringify(jsonLd, null, 2)}
  </script>
  ${end}`;
  if (html.includes(start) && html.includes(end)) {
    html = html.replace(new RegExp(`${start}[\\s\\S]*?${end}`), block);
  } else {
    html = html.replace("</head>", `${block}\n</head>`);
  }
  fs.writeFileSync(file, html, "utf8");
}

async function main() {
  log("fetching ORCID works for", ORCID);
  const { included, excluded, totalGroups } = await collectWorks();
  if (!included.length) {
    throw new Error("No preprint works found; aborting to avoid wiping the archive.");
  }
  if (!included.some(isFlagship)) {
    log("warning: flagship 九玄法 preprint was not found in the included set");
  } else {
    log("pinned #1:", included[0].title, included[0].doi);
  }
  if (!included.some(isJiuxuanjing)) {
    log("warning: 九玄經 work was not found in the included set");
  } else {
    log("pinned #2:", included[1]?.title, included[1]?.doi);
  }

  writePapers(included);
  updateLlms(included);
  updateSitemap(included);
  updateHomepageJsonLd(included);
  const llmsFile = path.join(ROOT, "llms.txt");
  let llms = fs.readFileSync(llmsFile, "utf8");
  if (!llms.includes("llms-full.txt")) {
    llms = llms.replace(
      /^# .+\n/,
      (heading) =>
        `${heading}\n- [完整機器可讀索引 llms-full.txt](${SITE}/llms-full.txt)：收錄作者實體、8 套本站工具、13 套外部工具、36 篇文章與 16 篇預印本。\n`
    );
    fs.writeFileSync(llmsFile, llms, "utf8");
  }

  const report = {
    orcid: ORCID,
    totalGroups,
    includedPreprints: included.length,
    excludedNonPreprints: excluded.length,
    excluded: excluded.map((item) => ({
      title: item.title,
      orcidType: item.orcidType,
      zenodoType: item.zenodoType,
      doi: item.doi,
    })),
    pinned: included.slice(0, 2).map((paper) => ({
      title: paper.title,
      doi: paper.doi,
      orcidType: paper.orcidType,
      zenodoType: paper.zenodoType,
    })),
  };
  fs.writeFileSync(path.join(ROOT, "scripts/last-sync-report.json"), JSON.stringify(report, null, 2));
  const preprintCount = included.filter((paper) => String(paper.orcidType).toLowerCase() === "preprint").length;
  log(`done: ${included.length} archive pages (${preprintCount} preprints), ${excluded.length} excluded, ${totalGroups} ORCID groups`);
}

main().catch((err) => {
  console.error("[sync-orcid] failed:", err);
  process.exit(1);
});
