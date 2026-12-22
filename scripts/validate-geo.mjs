#!/usr/bin/env node
/**
 * GEO validator:
 * 1. Every JSON-LD block parses as JSON
 * 2. Every HTML file has a canonical URL matching its live path
 * 3. llms-full.txt exists and covers 8 tools, 36 articles, 16 papers
 * 4. Internal links resolve to files in this repository
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const SITE = "https://gogobrian888-bot.github.io";

const NATIVE_TOOL_PATHS = [
  "/tools/cashflow-gap/",
  "/tools/wealth-ladder/",
  "/tools/jiu-xuan-fa/",
  "/tools/qimen-tianji/",
  "/tools/food-oracle/",
  "/tools/fire-calculator/",
  "/tools/asymmetric-recovery/",
  "/tools/wealth-transfer/",
];

function walk(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === ".git" || entry.name === "node_modules") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, files);
    else files.push(full);
  }
  return files;
}

function liveUrlFor(file) {
  const rel = path.relative(ROOT, file).replaceAll("\\", "/");
  if (rel === "index.html") return `${SITE}/`;
  if (rel.endsWith("/index.html")) return `${SITE}/${rel.slice(0, -"index.html".length)}`;
  return `${SITE}/${rel}`;
}

function extractJsonLd(html) {
  const blocks = [];
  const re = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = re.exec(html))) blocks.push(match[1]);
  return blocks;
}

function extractCanonical(html) {
  const match = html.match(/<link[^>]+rel=["']canonical["'][^>]*>/i);
  if (!match) return "";
  const href = match[0].match(/href=["']([^"']+)["']/i);
  return href ? href[1] : "";
}

function resolveInternal(fromFile, href) {
  if (
    !href ||
    href.startsWith("mailto:") ||
    href.startsWith("tel:") ||
    href.startsWith("javascript:") ||
    href.startsWith("data:") ||
    href.includes("${") ||
    href.includes("{{")
  ) {
    return null;
  }
  if (href.startsWith("#")) return null;
  let url;
  try {
    url = new URL(href, liveUrlFor(fromFile));
  } catch {
    return { href, error: "invalid-url" };
  }
  if (url.origin !== SITE) return null;
  let pathname = decodeURIComponent(url.pathname);
  if (pathname.endsWith("/")) pathname += "index.html";
  const local = path.join(ROOT, pathname.replace(/^\//, ""));
  return { href, local, pathname };
}

function collectHrefs(html) {
  const hrefs = [];
  const re = /\s(?:href|src)=["']([^"']+)["']/gi;
  let match;
  while ((match = re.exec(html))) hrefs.push(match[1]);
  return hrefs;
}

function fail(errors, message) {
  errors.push(message);
}

function main() {
  const errors = [];
  const htmlFiles = walk(ROOT).filter((file) => file.endsWith(".html"));
  if (htmlFiles.length < 64) {
    fail(errors, `Expected at least 64 HTML files, found ${htmlFiles.length}`);
  }

  for (const file of htmlFiles) {
    const rel = path.relative(ROOT, file);
    const html = fs.readFileSync(file, "utf8");
    const expected = liveUrlFor(file);
    const canonical = extractCanonical(html);
    if (!canonical) fail(errors, `${rel}: missing canonical`);
    else if (canonical !== expected) fail(errors, `${rel}: canonical ${canonical} !== ${expected}`);

    const blocks = extractJsonLd(html);
    blocks.forEach((block, index) => {
      try {
        JSON.parse(block);
      } catch (err) {
        fail(errors, `${rel}: JSON-LD #${index + 1} is invalid (${err.message})`);
      }
    });
  }

  for (const toolPath of NATIVE_TOOL_PATHS) {
    const file = path.join(ROOT, toolPath.replace(/^\//, ""), "index.html");
    const html = fs.readFileSync(file, "utf8");
    const faqStart = html.indexOf("<!-- GEO-FAQ:START -->");
    const faqEnd = html.indexOf("<!-- GEO-FAQ:END -->");
    if (faqStart < 0 || faqEnd < 0) {
      fail(errors, `${toolPath}: missing visible FAQ section`);
      continue;
    }
    const faqHtml = html.slice(faqStart, faqEnd);
    const visible = [...faqHtml.matchAll(/<summary>([\s\S]*?)<\/summary>\s*<p>([\s\S]*?)<\/p>/g)].map((item) => ({
      q: item[1].trim(),
      a: item[2].trim(),
    }));
    const faqBlock = extractJsonLd(html).map((block) => JSON.parse(block)).find((item) => item["@type"] === "FAQPage");
    if (!faqBlock) {
      fail(errors, `${toolPath}: missing FAQPage JSON-LD`);
      continue;
    }
    const structured = (faqBlock.mainEntity || []).map((item) => ({
      q: item.name,
      a: item.acceptedAnswer?.text,
    }));
    if (JSON.stringify(visible) !== JSON.stringify(structured)) {
      fail(errors, `${toolPath}: FAQ JSON-LD does not match visible FAQ text`);
    }
    const app = extractJsonLd(html).map((block) => JSON.parse(block)).find((item) => item["@type"] === "WebApplication");
    if (!app || app.author?.["@id"] !== `${SITE}/#person`) {
      fail(errors, `${toolPath}: WebApplication JSON-LD must reference author @id`);
    }
  }

  const llmsFullPath = path.join(ROOT, "llms-full.txt");
  if (!fs.existsSync(llmsFullPath)) {
    fail(errors, "llms-full.txt is missing");
  } else {
    const text = fs.readFileSync(llmsFullPath, "utf8");
    if (!text.trim()) fail(errors, "llms-full.txt is empty");
    for (const toolPath of NATIVE_TOOL_PATHS) {
      if (!text.includes(`${SITE}${toolPath}`)) fail(errors, `llms-full.txt missing tool ${toolPath}`);
    }
    const articleDirs = fs
      .readdirSync(path.join(ROOT, "articles"), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name);
    if (articleDirs.length !== 36) fail(errors, `Expected 36 article folders, found ${articleDirs.length}`);
    for (const slug of articleDirs) {
      if (!text.includes(`${SITE}/articles/${slug}/`)) fail(errors, `llms-full.txt missing article ${slug}`);
    }
    const paperDirs = fs
      .readdirSync(path.join(ROOT, "papers"), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name);
    if (paperDirs.length !== 16) fail(errors, `Expected 16 paper folders, found ${paperDirs.length}`);
    for (const id of paperDirs) {
      if (!text.includes(`${SITE}/papers/${id}/`)) fail(errors, `llms-full.txt missing paper ${id}`);
      if (!text.includes(`10.5281/zenodo.${id}`)) fail(errors, `llms-full.txt missing DOI for paper ${id}`);
    }
    for (const required of [
      "複利行動家 陳證安",
      "Brian Chen",
      "Chen, Cheng-An",
      "https://orcid.org/0009-0001-7776-8742",
      "https://gogobrian888-bot.github.io/about/",
      "1,492 萬",
      "273 萬",
    ]) {
      if (!text.includes(required)) fail(errors, `llms-full.txt missing required text: ${required}`);
    }
  }

  const aboutFile = path.join(ROOT, "about/index.html");
  if (!fs.existsSync(aboutFile)) {
    fail(errors, "about/index.html is missing");
  } else {
    const aboutHtml = fs.readFileSync(aboutFile, "utf8");
    const graph = extractJsonLd(aboutHtml)
      .map((block) => JSON.parse(block))
      .flatMap((item) => item["@graph"] || [item]);
    for (const type of ["ProfilePage", "Person", "WebSite", "BreadcrumbList"]) {
      if (!graph.some((item) => item["@type"] === type)) {
        fail(errors, `about/index.html: missing ${type} JSON-LD`);
      }
    }
    const person = graph.find((item) => item["@type"] === "Person");
    if (person?.email !== "mailto:gogobrian888@gmail.com") {
      fail(errors, "about/index.html: Person JSON-LD missing contact email");
    }
    if (person?.identifier?.value !== "0009-0001-7776-8742") {
      fail(errors, "about/index.html: Person JSON-LD missing ORCID");
    }
    const faqItems = [...aboutHtml.matchAll(/<article class="geo-faq-item">\s*<h3>([\s\S]*?)<\/h3>\s*<p>([\s\S]*?)<\/p>/g)];
    const faqBlock = graph.find((item) => item["@type"] === "FAQPage");
    if (faqItems.length || faqBlock) {
      fail(errors, "about/index.html: visible FAQ and FAQPage JSON-LD should both be absent");
    }
    if (/Brian Chen|GO GO BRIAN|嗨，我是 Brian/.test(aboutHtml.replace(/<script[\s\S]*?<\/script>/gi, ""))) {
      fail(errors, "about/index.html: visible branding must stay 複利行動家 陳證安");
    }
    for (const banned of ["永旭", "保證", "無風險", "保本", "穩賺", "一鍵致富", "新楊平"]) {
      if (aboutHtml.includes(banned)) fail(errors, `about/index.html contains forbidden term: ${banned}`);
    }
  }

  const llms = fs.readFileSync(path.join(ROOT, "llms.txt"), "utf8");
  if (!llms.includes("llms-full.txt")) fail(errors, "llms.txt does not link llms-full.txt");
  if (!llms.includes("https://gogobrian888-bot.github.io/about/")) fail(errors, "llms.txt missing /about/");

  const robots = fs.readFileSync(path.join(ROOT, "robots.txt"), "utf8");
  for (const agent of [
    "OAI-SearchBot",
    "GPTBot",
    "ChatGPT-User",
    "ClaudeBot",
    "PerplexityBot",
    "Google-Extended",
    "Applebot-Extended",
    "meta-externalagent",
  ]) {
    if (!robots.includes(`User-agent: ${agent}`)) fail(errors, `robots.txt missing ${agent}`);
  }
  if (!robots.includes("Sitemap: https://gogobrian888-bot.github.io/sitemap.xml")) {
    fail(errors, "robots.txt missing sitemap");
  }

  const linkSources = [
    ...htmlFiles,
    path.join(ROOT, "llms.txt"),
    path.join(ROOT, "llms-full.txt"),
  ];
  const broken = [];
  for (const file of linkSources) {
    const text = fs.readFileSync(file, "utf8");
    const hrefs = file.endsWith(".html")
      ? collectHrefs(text)
      : [...text.matchAll(/\((https:\/\/gogobrian888-bot\.github\.io[^)\s]+)\)/g)].map((item) => item[1]);
    for (const href of hrefs) {
      const resolved = resolveInternal(file.endsWith(".html") ? file : path.join(ROOT, "index.html"), href);
      if (!resolved) continue;
      if (resolved.error) {
        broken.push(`${path.relative(ROOT, file)} -> ${href} (${resolved.error})`);
        continue;
      }
      if (!fs.existsSync(resolved.local)) {
        broken.push(`${path.relative(ROOT, file)} -> ${href}`);
      }
    }
  }
  if (broken.length) {
    fail(errors, `Broken internal links (${broken.length}):\n  - ${broken.slice(0, 40).join("\n  - ")}`);
  }

  const sitemap = fs.readFileSync(path.join(ROOT, "sitemap.xml"), "utf8");
  if (!sitemap.includes("<urlset") || sitemap.includes("llms-full.txt")) {
    fail(errors, "sitemap.xml should remain valid HTML-page XML and should not list llms-full.txt");
  }
  if (!sitemap.includes("https://gogobrian888-bot.github.io/about/")) {
    fail(errors, "sitemap.xml missing /about/");
  }

  if (errors.length) {
    console.error("[validate-geo] FAILED");
    for (const error of errors) console.error(" -", error);
    process.exit(1);
  }

  console.log("[validate-geo] OK");
  console.log(` - HTML files: ${htmlFiles.length}`);
  console.log(" - JSON-LD blocks parse");
  console.log(" - Canonicals match live URLs");
  console.log(" - llms-full.txt covers 8 tools, 36 articles, 16 papers");
  console.log(" - Internal links resolve");
}

main();
