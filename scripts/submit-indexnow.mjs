#!/usr/bin/env node
/**
 * Submit updated or all public URLs from sitemap.xml to IndexNow
 * (notifies Bing, ChatGPT Search, Perplexity, Yandex, Seznam, Naver).
 *
 * Usage:
 *   node scripts/submit-indexnow.mjs          # submits changed public URLs (or all if none detected)
 *   node scripts/submit-indexnow.mjs --all    # submits every public URL in sitemap.xml
 */

import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const HOST = "gogobrian888.github.io";
const SITE = `https://${HOST}`;
const KEY = "0826c2c33ba69952300ff092e28072bd";
const KEY_LOCATION = `${SITE}/${KEY}.txt`;
const ENDPOINT = "https://api.indexnow.org/indexnow";

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function readSitemapUrls() {
  const xml = fs.readFileSync(path.join(ROOT, "sitemap.xml"), "utf8");
  const urls = [...xml.matchAll(/<loc>(https:\/\/[^<]+)<\/loc>/g)]
    .map((m) => m[1].trim())
    .filter((u) => u.startsWith(`${SITE}/`) && !u.includes("/private/"));
  return [...new Set(urls)];
}

function fileToLiveUrl(relPath) {
  const clean = relPath.replaceAll("\\", "/").trim();
  if (!clean.endsWith(".html") || clean.startsWith("private/")) return null;
  if (clean === "index.html") return `${SITE}/`;
  if (clean.endsWith("/index.html")) return `${SITE}/${clean.slice(0, -"index.html".length)}`;
  return `${SITE}/${clean}`;
}

function detectChangedUrls() {
  try {
    const out = execSync("git diff --name-only HEAD~1 HEAD", { cwd: ROOT, encoding: "utf8" });
    const urls = out
      .split(/\r?\n/)
      .map(fileToLiveUrl)
      .filter(Boolean);
    return [...new Set(urls)];
  } catch {
    return [];
  }
}

async function waitForKeyFile(maxAttempts = 12, delayMs = 8000) {
  for (let i = 1; i <= maxAttempts; i++) {
    try {
      const res = await fetch(KEY_LOCATION, { headers: { "User-Agent": "gogobrian888-indexnow/1.0" } });
      if (res.ok) {
        const body = (await res.text()).trim();
        if (body === KEY) {
          console.log(`[indexnow] Verified key file live at ${KEY_LOCATION}`);
          return true;
        }
      }
    } catch {}
    if (i < maxAttempts) {
      console.log(`[indexnow] Waiting for key file propagation (${i}/${maxAttempts})...`);
      await sleep(delayMs);
    }
  }
  throw new Error(`IndexNow key file not reachable at ${KEY_LOCATION}`);
}

async function main() {
  const submitAll = process.argv.includes("--all");
  const sitemapUrls = readSitemapUrls();
  let urlList = submitAll ? sitemapUrls : detectChangedUrls();

  if (!urlList.length) {
    console.log("[indexnow] No individual HTML diff detected; submitting all public sitemap URLs.");
    urlList = sitemapUrls;
  } else {
    // Always include homepage & papers hub when pushing content updates
    urlList = [...new Set([`${SITE}/`, ...urlList])];
  }

  if (!urlList.length) {
    console.log("[indexnow] Nothing to submit.");
    return;
  }

  await waitForKeyFile();

  const payload = {
    host: HOST,
    key: KEY,
    keyLocation: KEY_LOCATION,
    urlList,
  };

  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify(payload),
  });
  const text = await res.text();
  console.log(`[indexnow] POST ${ENDPOINT} -> HTTP ${res.status} (urls=${urlList.length}) ${text ? "| " + text.slice(0, 200) : ""}`);
  if (res.status !== 200 && res.status !== 202) {
    throw new Error(`IndexNow submission failed: HTTP ${res.status} ${text}`);
  }
}

main().catch((err) => {
  console.error("[indexnow] ERROR:", err.message);
  process.exit(1);
});
