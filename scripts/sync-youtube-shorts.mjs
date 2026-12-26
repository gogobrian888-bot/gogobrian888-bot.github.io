#!/usr/bin/env node
/**
 * Daily YouTube Shorts sync for 《一起彈吉他》 (Option B: direct YouTube redirect).
 * - Fetches official public YouTube Atom RSS feed (zero API key required)
 * - Filters /shorts/ entries, strips trailing #hashtags from display titles,
 *   retains hashtags as VideoObject JSON-LD keywords
 * - Probes native vertical 720x1280 oardefault.jpg thumbnails (fallback: hqdefault.jpg)
 * - Injects 9:16 vertical Shorts shelf into index.html & about/index.html
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const CHANNEL_ID = "UCKvm72S9CI06MGEZ1_70n7g";
const CHANNEL_URL = `https://www.youtube.com/channel/${CHANNEL_ID}`;
const FEED_URL = `https://www.youtube.com/feeds/videos.xml?channel_id=${CHANNEL_ID}`;
const MAX_CARDS = 4;

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function decodeXml(str) {
  return String(str)
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'");
}

function parseTitle(rawTitle) {
  const decoded = decodeXml(rawTitle).trim();
  const tags = [...decoded.matchAll(/#([^\s#]+)/g)].map((m) => m[1]);
  const hashIdx = decoded.indexOf("#");
  let clean = (hashIdx >= 0 ? decoded.slice(0, hashIdx) : decoded).trim();
  clean = clean.replace(/[\s\-–—|｜:：]+$/, "").trim();
  if (!clean) clean = decoded.replace(/#[^\s#]+/g, "").trim() || decoded;
  return { cleanTitle: clean, keywords: [...new Set(tags)] };
}

function parseFeed(xml) {
  const entries = [];
  const entryRe = /<entry>([\s\S]*?)<\/entry>/g;
  let m;
  while ((m = entryRe.exec(xml))) {
    const block = m[1];
    const id = block.match(/<yt:videoId>([^<]+)<\/yt:videoId>/)?.[1]?.trim();
    const rawTitle = block.match(/<title>([\s\S]*?)<\/title>/)?.[1]?.trim() || "";
    const link = block.match(/<link[^>]+href="([^"]+)"/)?.[1]?.trim() || "";
    const published = block.match(/<published>([^<]+)<\/published>/)?.[1]?.trim() || "";
    if (!id || !link) continue;
    const isShort = link.includes("/shorts/");
    const { cleanTitle, keywords } = parseTitle(rawTitle);
    entries.push({
      id,
      rawTitle: decodeXml(rawTitle),
      title: cleanTitle,
      keywords,
      url: isShort ? `https://www.youtube.com/shorts/${id}` : link,
      isShort,
      published,
      date: published.slice(0, 10),
    });
  }
  return entries;
}

async function resolveThumb(videoId, isShort) {
  const candidates = isShort
    ? [
        `https://i.ytimg.com/vi/${videoId}/oardefault.jpg`,
        `https://i.ytimg.com/vi/${videoId}/oar2.jpg`,
        `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      ]
    : [
        `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`,
        `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      ];
  for (const url of candidates) {
    try {
      const res = await fetch(url, { method: "HEAD" });
      if (res.ok) return url;
    } catch {}
  }
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

function renderSection(items) {
  const playSvg =
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';

  const cards = items
    .map(
      (item) => `        <a class="short-card" href="${escapeHtml(item.url)}" target="_blank" rel="noopener" aria-label="前往 YouTube 觀看《${escapeHtml(item.title)}》">
          <img src="${escapeHtml(item.thumb)}" alt="${escapeHtml(item.title)} — 一起彈吉他 YouTube Shorts" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='https://i.ytimg.com/vi/${escapeHtml(item.id)}/hqdefault.jpg'" />
          <span class="short-play">${playSvg}</span>
          <div class="short-meta">
            <h3 class="short-title">${escapeHtml(item.title)}</h3>
            <div class="short-subrow">
              <span class="short-date">${escapeHtml(item.date)}</span>
              <span class="short-badge">${item.isShort ? "Shorts" : "YouTube"}</span>
            </div>
          </div>
        </a>`
    )
    .join("\n");

  return `    <!-- YT-SHORTS:START -->
    <section class="section" id="guitar-shorts">
      <div class="section-head">
        <div>
          <span class="kicker">音樂與吉他</span>
          <h2>《一起彈吉他》最新 Shorts</h2>
        </div>
        <a class="btn btn-secondary" href="${CHANNEL_URL}" target="_blank" rel="noopener">前往 YouTube 訂閱 →</a>
      </div>
      <div class="shorts-grid">
${cards}
      </div>
      <p class="shorts-sub-note">每日自動同步自 YouTube《一起彈吉他》頻道；點擊卡片將直接前往 YouTube 觀看完整演奏與彈唱。</p>
    </section>
    <!-- YT-SHORTS:END -->`;
}

function renderJsonLd(items) {
  const ld = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "《一起彈吉他》最新 YouTube Shorts",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      item: {
        "@type": "VideoObject",
        name: item.title,
        description: `陳證安（複利行動家）於 YouTube《一起彈吉他》頻道分享之吉他彈唱與演奏短影音：${item.title}。`,
        thumbnailUrl: item.thumb,
        uploadDate: item.published,
        contentUrl: item.url,
        embedUrl: `https://www.youtube.com/embed/${item.id}`,
        author: {
          "@type": "Person",
          "@id": "https://gogobrian888.github.io/#person",
          name: "陳證安",
        },
        ...(item.keywords.length ? { keywords: item.keywords.join(", ") } : {}),
      },
    })),
  };
  return `  <!-- YT-SHORTS-JSONLD:START -->\n  <script type="application/ld+json">\n${JSON.stringify(ld, null, 2)}\n  </script>\n  <!-- YT-SHORTS-JSONLD:END -->`;
}

function replaceBlock(html, startMarker, endMarker, replacement) {
  const re = new RegExp(`[ \\t]*${startMarker}[\\s\\S]*?${endMarker}`);
  if (!re.test(html)) {
    throw new Error(`Missing markers ${startMarker} .. ${endMarker}`);
  }
  return html.replace(re, replacement);
}

async function main() {
  let xml;
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const res = await fetch(FEED_URL, {
        headers: { "User-Agent": "Mozilla/5.0 (compatible; gogobrian888-yt-sync/1.0)" },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      xml = await res.text();
      break;
    } catch (err) {
      if (attempt < 4) {
        console.warn(`[sync-youtube] Attempt ${attempt} failed (${err.message}), retrying...`);
        await new Promise((r) => setTimeout(r, attempt * 2000));
      } else {
        console.warn(`[sync-youtube] Skipping update after 4 attempts: ${err.message}`);
        process.exit(0);
      }
    }
  }

  const all = parseFeed(xml);
  const shorts = all.filter((e) => e.isShort);
  const chosen = (shorts.length >= MAX_CARDS ? shorts : all).slice(0, MAX_CARDS);
  if (!chosen.length) {
    console.warn("[sync-youtube] No entries found in RSS; skipping.");
    process.exit(0);
  }

  for (const item of chosen) {
    item.thumb = await resolveThumb(item.id, item.isShort);
  }

  const sectionHtml = renderSection(chosen);
  const jsonLdHtml = renderJsonLd(chosen);

  // Update index.html
  const idxPath = path.join(ROOT, "index.html");
  let idx = fs.readFileSync(idxPath, "utf8");
  idx = replaceBlock(idx, "<!-- YT-SHORTS:START -->", "<!-- YT-SHORTS:END -->", sectionHtml);
  idx = replaceBlock(idx, "<!-- YT-SHORTS-JSONLD:START -->", "<!-- YT-SHORTS-JSONLD:END -->", jsonLdHtml);
  fs.writeFileSync(idxPath, idx, "utf8");

  // Update about/index.html
  const abtPath = path.join(ROOT, "about/index.html");
  let abt = fs.readFileSync(abtPath, "utf8");
  abt = replaceBlock(abt, "<!-- YT-SHORTS:START -->", "<!-- YT-SHORTS:END -->", sectionHtml);
  fs.writeFileSync(abtPath, abt, "utf8");

  console.log(`[sync-youtube] Synced ${chosen.length} Shorts into index.html & about/index.html:`);
  for (const it of chosen) {
    console.log(`  - [${it.date}] ${it.title} (${it.id}) -> ${it.thumb}`);
  }
}

main().catch((err) => {
  console.error("[sync-youtube] ERROR:", err);
  process.exit(1);
});
