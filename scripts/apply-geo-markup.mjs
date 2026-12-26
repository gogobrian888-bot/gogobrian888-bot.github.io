#!/usr/bin/env node
/**
 * Apply GEO markup: entity JSON-LD, tool WebApplication + FAQ, canonicals.
 * Safe to re-run. Does not change tool interactivity or article body copy.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const SITE = "https://gogobrian888.github.io";
const PERSON_ID = `${SITE}/#person`;
const WEBSITE_ID = `${SITE}/#website`;

const SAME_AS = [
  "https://orcid.org/0009-0001-7776-8742",
  "https://vocus.cc/user/69d24dc5fd89780001a0ad01",
  "https://www.youtube.com/channel/UCKvm72S9CI06MGEZ1_70n7g",
  "https://sites.google.com/view/gogobrian888",
  "https://github.com/gogobrian888",
];

const TOOLS = {
  "cashflow-gap": {
    name: "財務現金流與缺口分析系統",
    headline: "財務現金流與缺口分析系統｜入門小工具",
    description: "盤點收支、缺口與長期現金流路徑的互動工具。",
    faqs: [
      {
        q: "這個工具在算什麼？",
        a: "財務現金流與缺口分析系統用來盤點收支、儲蓄率、緊急預備金、債務負擔與退休現金流路徑，協助提早看見人生各階段可能出現的資金缺口。",
      },
      {
        q: "退休目標資產怎麼估？",
        a: "工具先以夫妻開銷與其他支出，依通膨假設推估退休當年年支出，再乘以 25 倍，對應每年提取約 4% 的水庫容量。此為教學假設，不是績效承諾。",
      },
      {
        q: "為什麼壓力測試要用購屋生子後的開銷？",
        a: "頁面說明壓力測試統一以購屋且生子後的預估未來最高開銷，對照目前收入，用來檢視儲蓄率、預備金與還款負擔是否留下缺口。",
      },
      {
        q: "試算結果可以當成投資建議嗎？",
        a: "不可以。本頁僅供教育與自我檢視，結果建立在使用者輸入與簡化假設之上，不構成投資、保險或稅務建議。",
      },
    ],
  },
  "wealth-ladder": {
    name: "財富階梯",
    headline: "財富階梯｜入門小工具",
    description: "財務盤點、階梯定位、抓漏診斷與情境推演的全景系統。",
    faqs: [
      {
        q: "財富六階梯怎麼分？",
        a: "工具依家庭總淨資產定位六個階梯，每一階的淨資產約為上一階的 10 倍，並同時提醒帳面階級與扣除自住房後的體感現金流階級可能不同。",
      },
      {
        q: "0.01% 法則是什麼？",
        a: "頁面引用《財富階梯》黃金法則：若單筆消費低於淨資產的 0.01%（萬分之一，即 1 萬元資產對應 1 元新台幣），對長期財富影響有限。",
      },
      {
        q: "台灣家庭淨資產中位數落在哪一階？",
        a: "工具註記台灣家庭淨資產中位數約 894 萬元，位於第 3 階（約 310 萬至 3,100 萬元）。",
      },
      {
        q: "這個工具會給出投資標的嗎？",
        a: "不會。它用於財務盤點、階梯定位、抓漏診斷與情境推演，僅供教育參考，不構成投資建議。",
      },
    ],
  },
  "jiu-xuan-fa": {
    name: "九玄法決策系統",
    headline: "九玄法決策系統｜入門小工具",
    description: "九玄法全息決策與身心平衡系統。",
    faqs: [
      {
        q: "九玄法決策系統在做什麼？",
        a: "這是快速決策、深入追問與身心平衡調整的全息實作工具。系統刻意不設命中率評分，只留存決策結構與資源缺口，把思考主權留在使用者手上。",
      },
      {
        q: "核心公式是什麼？",
        a: "頁面寫出非對稱公式 R(t, d) = C精氣神(t) × [W玄能(t) + W玄策(t, d) + W玄心(d)] − P剋戰化忌(t, d) / C精氣神(t)。身心定力 C 的範圍為 0.20 至 1.20。",
      },
      {
        q: "為什麼說定力翻倍，抗壓上限會增加更多？",
        a: "頁面以定律一說明：令 R = 0 可得到 Pmax = C² · W。定力 C 翻倍時，能承受的外在阻力上限會變成 4 倍。",
      },
      {
        q: "排盤結果可以取代專業判斷嗎？",
        a: "不可以。本工具用於結構化自我檢視與決策整理，重大決定仍應結合現實資訊與專業意見。",
      },
    ],
  },
  "qimen-tianji": {
    name: "奇門遁甲・天機問事決策系統",
    headline: "奇門遁甲・天機問事決策系統｜入門小工具",
    description: "時家轉盤拆補排盤、用神斷局與日常問事的互動決策工具。",
    faqs: [
      {
        q: "這個系統採用哪一種奇門？",
        a: "系統採用時家轉盤奇門，並提供拆補法、太陽角度法、茅山法、陰盤奇門與置閏法五種定局方式。預設為茅山道人法。",
      },
      {
        q: "節氣與真太陽時如何計算？",
        a: "頁面說明採用 Jean Meeus《Astronomical Algorithms》太陽視黃經，並含力學時修正，用來精算 24 節氣、72 元分界與立春換年時刻，也可依經度與均時差開啟真太陽時。",
      },
      {
        q: "盤面資料會上傳到伺服器嗎？",
        a: "頁面說明本系統於瀏覽器本機運作，問事內容與平面圖不經過第三方伺服器。跨裝置可透過全站設定包或分享網址手動移轉。",
      },
      {
        q: "問事結果可以當成最終決策嗎？",
        a: "不可以。奇門遁甲與 AI 工具都是輔助思考的結構化框架，重大決策仍應結合現實資訊與專業意見。",
      },
    ],
  },
  "food-oracle": {
    name: "食卜算一下，百大名店指路去",
    headline: "食卜算一下，百大名店指路去｜入門小工具",
    description: "選擇困難時，以食卜抽籤從百大名店找出下一步去處。",
    faqs: [
      {
        q: "食卜算一下在做什麼？",
        a: "當你選擇困難時，這個工具以食卜抽籤，從桃竹地區百大名店中找出下一步去處，並提供備選店家。",
      },
      {
        q: "抽出的店家可以更換嗎？",
        a: "可以。頁面說明若抽出的店家今天剛好吃過，可改抽同卦象好店，或改選下方兩間備選名店，並連往地圖導航。",
      },
      {
        q: "百大名單是固定的嗎？",
        a: "工具提供動態百大榜與每週升降級機制，候選池會依篩選條件顯示符合的名店數量。",
      },
      {
        q: "抽籤結果代表餐廳評價已被核定嗎？",
        a: "不代表。這是協助做選擇的互動工具，實際營業狀況、口味與交通仍請以現場與店家公開資訊為準。",
      },
    ],
  },
  "fire-calculator": {
    name: "FIRE 財務自由計算機",
    headline: "FIRE 財務自由計算機｜入門小工具",
    description: "以每月生活費、可投資資產、儲蓄與提領假設，試算財務自由目標、缺口與年期。",
    faqs: [
      {
        q: "標準 FIRE 目標資產怎麼算？",
        a: "標準 FIRE 目標資產等於每月生活費乘以 12，再除以所選提領率。提領率 4% 對應年支出 25 倍；3.5% 約 28.6 倍；3% 約 33.3 倍。",
      },
      {
        q: "微 FIRE 和標準 FIRE 差在哪裡？",
        a: "標準 FIRE 以目前每月生活費計算完整門檻。微 FIRE 會先扣除每月副業或半退休收入，再計算剩餘生活費對應的資產門檻，因此目標通常較低，屬於過渡路徑。",
      },
      {
        q: "年化報酬假設是績效承諾嗎？",
        a: "不是。頁面寫明年化報酬只是情境假設，市場有波動，過去經驗不代表未來結果。試算也未計入通膨、稅負與市場大幅回檔。",
      },
      {
        q: "達標後每月可支領多少？",
        a: "工具把達標後每月可支領金額對應為你輸入的每月生活費，方便用新台幣絕對金額理解門檻。實際可支領金額仍取決於資產波動與提領紀律。",
      },
    ],
  },
  "asymmetric-recovery": {
    name: "資產修復非對稱理論（虧損回本試算）",
    headline: "資產修復非對稱理論｜虧損回本試算",
    description: "以本金、回撤幅度與修復報酬假設，試算虧損後回到原水位所需漲幅、金額與年期。",
    faqs: [
      {
        q: "為什麼虧 50% 需要再漲 100% 才能回本？",
        a: "下跌與回本並不對稱。若本金 100 萬元虧損 50%，會剩下 50 萬元；要回到原本 100 萬元，必須再賺回 50 萬元，等於從剩餘本金上漲 100%。",
      },
      {
        q: "回本所需漲幅怎麼算？",
        a: "若回撤幅度為 d，回本所需漲幅為 d / (1 − d)。例如虧 10% 需再漲約 11.1%，虧 20% 需再漲 25%，虧 50% 需再漲 100%。",
      },
      {
        q: "回本年期如何推估？",
        a: "工具以使用者輸入的年化修復報酬假設，用複利年期公式推估回到原水位所需時間。此報酬是情境假設，不是績效承諾。",
      },
      {
        q: "為什麼要對照較淺的回撤？",
        a: "同一筆本金在較深與較淺回撤下，剩餘資產、需賺回金額與回本年期差距很大。少虧一點，往往比事後追求更高漲幅更靠近回本。",
      },
    ],
  },
  "wealth-transfer": {
    name: "傳承模擬系統（大繼承時代試算）",
    headline: "傳承模擬系統｜大繼承時代試算",
    description: "以民國 116 年公開稅額為預設，試算遺產稅、現金流動性缺口與分年贈與對照。",
    faqs: [
      {
        q: "2027 年（民國 116 年）遺產稅與贈與稅法定免稅額是多少？",
        a: "本工具預設採用財政部 2026 年 12 月 1 日公告之民國 116 年標準：遺產稅法定免稅額 1,492 萬元，每位贈與人每年贈與稅法定免稅額 273 萬元。實際核定以主管機關為準。",
      },
      {
        q: "為什麼要把公告現值與市價分開填？",
        a: "遺產稅土地房屋通常以公告土地現值與房屋評定標準價格計算，未必等於市價。市價欄只用來對照資產規模，不直接作為稅基。",
      },
      {
        q: "現金流動性缺口是什麼？",
        a: "即使帳面資產很高，若可立即動用現金少於預估遺產稅，就會出現現金流動性缺口。工具把這個缺口換成新台幣金額，方便先討論變現順序。",
      },
      {
        q: "分年贈與試算可以取代正式申報嗎？",
        a: "不可以。工具只對照分年贈與後的剩餘遺產稅與累計贈與稅，且未自動併計死亡前 2 年內贈與繼承人的財產。正式申報仍以國稅局核定為準。",
      },
    ],
  },
};

function log(...args) {
  console.log("[apply-geo-markup]", ...args);
}

function walkHtml(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === ".git" || entry.name === "node_modules") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkHtml(full, files);
    else if (entry.name.endsWith(".html")) files.push(full);
  }
  return files;
}

function liveUrlFor(file) {
  const rel = path.relative(ROOT, file).replaceAll("\\", "/");
  if (rel === "index.html") return `${SITE}/`;
  if (rel.endsWith("/index.html")) return `${SITE}/${rel.slice(0, -"index.html".length)}`;
  return `${SITE}/${rel}`;
}

function entityGraph() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Person",
        "@id": PERSON_ID,
        name: "陳證安",
        alternateName: ["複利行動家 陳證安", "複利行動家 Brian", "Cheng-An Chen", "Brian Chen", "Chen, Cheng-An", "Chen, C.-A."],
        jobTitle: "複利行動家 / 跨界系統架構師",
        url: `${SITE}/`,
        email: "mailto:gogobrian888@gmail.com",
        identifier: {
          "@type": "PropertyValue",
          propertyID: "ORCID",
          value: "0009-0001-7776-8742",
        },
        sameAs: SAME_AS,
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
        "@id": WEBSITE_ID,
        url: `${SITE}/`,
        name: "複利行動家 陳證安",
        inLanguage: "zh-Hant",
        publisher: { "@id": PERSON_ID },
        author: { "@id": PERSON_ID },
        description: "以三層架構整理入門小工具、進階文章與 Zenodo 學術預印本。",
      },
    ],
  };
}

function jsonLdScript(data) {
  return `<script type="application/ld+json">\n${JSON.stringify(data, null, 2)}\n  </script>`;
}

function faqHtml(faqs) {
  const items = faqs
    .map(
      (item) => `      <details class="geo-faq-item">
        <summary>${item.q}</summary>
        <p>${item.a}</p>
      </details>`
    )
    .join("\n");
  return `<!-- GEO-FAQ:START -->
    <section class="geo-faq wrap" id="faq">
      <h2>常見問題</h2>
${items}
    </section>
    <!-- GEO-FAQ:END -->`;
}

function faqJsonLd(url, faqs) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    url,
    mainEntity: faqs.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.a,
      },
    })),
  };
}

function webAppJsonLd(slug, tool) {
  const url = `${SITE}/tools/${slug}/`;
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    "@id": `${url}#app`,
    name: tool.name,
    headline: tool.headline,
    description: tool.description,
    url,
    inLanguage: "zh-Hant",
    applicationCategory: "EducationalApplication",
    operatingSystem: "Web",
    author: { "@id": PERSON_ID },
    creator: { "@id": PERSON_ID },
    publisher: { "@id": PERSON_ID },
    isPartOf: { "@id": WEBSITE_ID },
  };
}

function ensureCanonical(html, canonical) {
  const tag = `<link rel="canonical" href="${canonical}" />`;
  if (/<link[^>]+rel=["']canonical["'][^>]*>/i.test(html)) {
    return html.replace(/<link[^>]+rel=["']canonical["'][^>]*>/i, tag);
  }
  if (/<head[^>]*>/i.test(html)) {
    return html.replace(/<head[^>]*>/i, (open) => `${open}\n  ${tag}`);
  }
  return html;
}

function upsertMarkedBlock(html, start, end, block) {
  if (html.includes(start) && html.includes(end)) {
    return html.replace(new RegExp(`${start}[\\s\\S]*?${end}`), block);
  }
  return null;
}

function insertBeforeHeadClose(html, block) {
  if (html.includes("</head>")) return html.replace("</head>", `${block}\n</head>`);
  return html;
}

function applyHubJsonLd(html) {
  const block = `<!-- GEO-JSONLD:START -->
  ${jsonLdScript(entityGraph())}
  <!-- GEO-JSONLD:END -->`;
  const replaced = upsertMarkedBlock(html, "<!-- GEO-JSONLD:START -->", "<!-- GEO-JSONLD:END -->", block);
  if (replaced) return replaced;
  return insertBeforeHeadClose(html, `  ${block}`);
}

function applyHomepageJsonLd(html) {
  const graph = entityGraph();
  const existing = html.match(/<!-- ORCID-JSONLD:START -->([\s\S]*?)<!-- ORCID-JSONLD:END -->/);
  if (existing) {
    try {
      const raw = existing[1].replace(/<script[^>]*>/, "").replace(/<\/script>/, "").trim();
      const parsed = JSON.parse(raw);
      const papers = parsed.subjectOf || parsed["@graph"]?.find((node) => node["@type"] === "Person")?.subjectOf;
      if (papers) graph["@graph"][0].subjectOf = papers;
    } catch {
      // Keep the entity graph even if the previous block cannot be parsed.
    }
  }
  const block = `<!-- ORCID-JSONLD:START -->
  ${jsonLdScript(graph)}
  <!-- ORCID-JSONLD:END -->`;
  const replaced = upsertMarkedBlock(html, "<!-- ORCID-JSONLD:START -->", "<!-- ORCID-JSONLD:END -->", block);
  if (replaced) return replaced;
  return insertBeforeHeadClose(html, `  ${block}`);
}

function replaceFirstJsonLd(html, replacement) {
  if (/<script[^>]*type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/i.test(html)) {
    return html.replace(/<script[^>]*type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/i, replacement);
  }
  return insertBeforeHeadClose(html, `  ${replacement}`);
}

function applyToolPage(html, slug) {
  const tool = TOOLS[slug];
  const url = `${SITE}/tools/${slug}/`;
  const markup = `<!-- GEO-TOOL-JSONLD:START -->
  ${jsonLdScript(webAppJsonLd(slug, tool))}
  ${jsonLdScript(faqJsonLd(url, tool.faqs))}
  <!-- GEO-TOOL-JSONLD:END -->`;

  let next = html;
  const replaced = upsertMarkedBlock(next, "<!-- GEO-TOOL-JSONLD:START -->", "<!-- GEO-TOOL-JSONLD:END -->", markup);
  next = replaced || replaceFirstJsonLd(next, markup);

  const faq = faqHtml(tool.faqs);
  const faqReplaced = upsertMarkedBlock(next, "<!-- GEO-FAQ:START -->", "<!-- GEO-FAQ:END -->", faq);
  if (faqReplaced) {
    next = faqReplaced;
  } else if (next.includes('<p class="disclaimer">')) {
    next = next.replace('<p class="disclaimer">', `${faq}\n      <p class="disclaimer">`);
  } else if (next.includes('<footer class="site-footer">')) {
    next = next.replace('<footer class="site-footer">', `${faq}\n  <footer class="site-footer">`);
  } else {
    next = next.replace("</body>", `${faq}\n</body>`);
  }
  return next;
}

function ensureFooterLlms(html) {
  if (html.includes("/llms-full.txt") || !html.includes("/llms.txt")) return html;
  return html.replaceAll(
    '<a href="/llms.txt">llms.txt</a>',
    '<a href="/llms.txt">llms.txt</a> ｜ <a href="/llms-full.txt">llms-full.txt</a>'
  );
}

function main() {
  const htmlFiles = walkHtml(ROOT);
  for (const file of htmlFiles) {
    const rel = path.relative(ROOT, file).replaceAll("\\", "/");
    let html = fs.readFileSync(file, "utf8");
    html = ensureCanonical(html, liveUrlFor(file));

    if (rel === "index.html") html = applyHomepageJsonLd(html);
    if (rel === "tools/index.html" || rel === "articles/index.html" || rel === "papers/index.html") {
      html = applyHubJsonLd(html);
    }

    const toolMatch = rel.match(/^tools\/([^/]+)\/index\.html$/);
    if (toolMatch && TOOLS[toolMatch[1]]) {
      html = applyToolPage(html, toolMatch[1]);
    }

    html = ensureFooterLlms(html);
    fs.writeFileSync(file, html, "utf8");
  }
  log(`updated ${htmlFiles.length} HTML files`);
}

main();
