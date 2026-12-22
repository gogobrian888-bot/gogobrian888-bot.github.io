#!/usr/bin/env python3
"""Migrate remaining Google Sites articles into /articles/<slug>/."""

from __future__ import annotations

import html
import json
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SITE = "https://sites.google.com/view/gogobrian888"
CANON_ROOT = "https://gogobrian888-bot.github.io"
UA = {"User-Agent": "Mozilla/5.0 (compatible; GogobrianArticleMigrator/1.0)"}
CACHE = Path("/tmp/gsite-articles")
THUMBS = ROOT / "assets" / "thumbs"

# Already hosted; keep slug, page, and thumbnail intact.
EXISTING = {
    "三張表看清現金流": {
        "slug": "three-statements-cashflow",
        "title": "三張表看清現金流",
        "category": "理財與現金流",
        "desc": "以現金流量表、損益表與資產負債表，看清資金進出、損益與淨值。",
        "thumb": "/assets/thumbs/article-three-statements-cashflow.png",
        "finance": True,
    },
    "九玄法現代人的人生演算法": {
        "slug": "jiu-xuan-fa-life-algorithm",
        "title": "九玄法：現代人的人生演算法",
        "category": "心理覺察與決策",
        "desc": "全息實踐全書，從道統原理、演算法轉譯到實作檢核。",
        "thumb": "/assets/thumbs/article-jiu-xuan-fa.png",
        "finance": False,
    },
    "雲端上的星宮-從上清大洞真經到茅山千年道統的現代身心美學": {
        "slug": "cloud-star-palace",
        "title": "雲端上的星宮",
        "category": "經典與身心美學",
        "desc": "從《上清大洞真經》到茅山千年道統的現代身心美學。",
        "thumb": "/assets/thumbs/article-cloud-star-palace.png",
        "finance": False,
    },
}

# Remaining Google Sites article path suffixes → native pages.
CATALOG = {
    "突破職涯天花板的決勝機制高手洞悉人性的6大破局心法": {
        "slug": "career-ceiling-human-nature",
        "title": "突破職涯天花板的決勝機制：高手洞悉人性的6大破局心法",
        "category": "AI 與職涯系統",
        "finance": False,
    },
    "如何避開彼得原理升遷陷阱成為超級個體": {
        "slug": "avoid-peter-principle",
        "title": "如何避開「彼得原理」升遷陷阱，成為超級個體",
        "category": "AI 與職涯系統",
        "finance": False,
    },
    "最新履歷全攻略": {
        "slug": "resume-guide",
        "title": "最新履歷全攻略",
        "category": "AI 與職涯系統",
        "finance": False,
    },
    "全方位生涯戰略規劃書": {
        "slug": "career-strategy-plan",
        "title": "全方位生涯戰略規劃書",
        "category": "AI 與職涯系統",
        "finance": False,
    },
    "大-ai-時代做自己的ceo": {
        "slug": "be-your-own-ceo",
        "title": "大 AI 時代做自己的CEO",
        "category": "AI 與職涯系統",
        "finance": False,
    },
    "拒絕被ai淘汰-6大核心法則帶你重構職涯": {
        "slug": "ai-career-rebuild",
        "title": "拒絕被AI淘汰！6大核心法則帶你重構職涯",
        "category": "AI 與職涯系統",
        "finance": False,
    },
    "別為了財富自由提早登出人生": {
        "slug": "life-not-early-logout",
        "title": "別為了財富自由提早登出人生",
        "category": "理財與現金流",
        "finance": True,
    },
    "微-fire-實踐與加速藍圖": {
        "slug": "micro-fire-blueprint",
        "title": "微 FIRE 實踐與加速藍圖",
        "category": "理財與現金流",
        "finance": True,
    },
    "資產修復非對稱理論": {
        "slug": "asset-repair-asymmetry",
        "title": "資產修復非對稱理論",
        "category": "理財與現金流",
        "finance": True,
    },
    "週期生存法則": {
        "slug": "cycle-survival",
        "title": "週期生存法則",
        "category": "理財與現金流",
        "finance": True,
    },
    "存在性消費": {
        "slug": "existential-consumption",
        "title": "存在性消費",
        "category": "理財與現金流",
        "finance": True,
    },
    "儲蓄習慣的動態升級策略": {
        "slug": "savings-habit-upgrade",
        "title": "儲蓄習慣的動態升級策略",
        "category": "理財與現金流",
        "finance": True,
    },
    "用量化紀律優化財富期望值": {
        "slug": "quantitative-wealth-discipline",
        "title": "用量化紀律最佳化財富期望值",
        "category": "理財與現金流",
        "finance": True,
    },
    "撐過90秒做對3件事用腦科學破關": {
        "slug": "ninety-seconds-brain-science",
        "title": "撐過90秒、做對3件事：用腦科學破關",
        "category": "心理覺察與決策",
        "finance": True,
    },
    "別再當-ai-的搬運工": {
        "slug": "not-ai-porter",
        "title": "別再當 AI 的搬運工",
        "category": "AI 與職涯系統",
        "finance": False,
    },
    "財富的生化代謝從脂肪酸-氧化看投資理財": {
        "slug": "fatty-acid-wealth",
        "title": "財富的生化代謝：從脂肪酸氧化看投資理財",
        "category": "理財與現金流",
        "finance": True,
    },
    "為什麼辛苦累積的果實總在不經意間消逝": {
        "slug": "vanishing-harvest",
        "title": "為什麼辛苦累積的果實，總在不經意間消逝？",
        "category": "心理覺察與決策",
        "finance": True,
    },
    "擺脫賺多少花多少的魔咒結合帕金森定律的理財規劃指南": {
        "slug": "parkinson-money-trap",
        "title": "擺脫「賺多少花多少」的魔咒：結合帕金森定律的理財規劃指南",
        "category": "理財與現金流",
        "finance": True,
    },
    "為什麼你看了一堆理財文卻遲遲不敢進場": {
        "slug": "afraid-to-invest",
        "title": "為什麼你看了一堆理財文，卻遲遲不敢進場？",
        "category": "理財與現金流",
        "finance": True,
    },
    "破除金錢腳本的枷鎖運用心理學與-ai-人工智慧重塑財富潛意識": {
        "slug": "money-scripts",
        "title": "破除金錢腳本的枷鎖：運用心理學與 AI 重塑財富潛意識",
        "category": "心理覺察與決策",
        "finance": True,
    },
    "如何不靠運氣致富從納瓦爾的智慧看真正的財富自由": {
        "slug": "luck-free-wealth",
        "title": "如何不靠運氣致富？從納瓦爾的智慧看真正的財富自由",
        "category": "理財與現金流",
        "finance": True,
    },
    "找回理財與生涯的選擇權": {
        "slug": "reclaim-optionality",
        "title": "找回理財與生涯的「選擇權」",
        "category": "心理覺察與決策",
        "finance": True,
    },
    "大繼承時代財富傳承解方": {
        "slug": "great-inheritance",
        "title": "大繼承時代：財富傳承解方",
        "category": "理財與現金流",
        "finance": True,
    },
    "頂客族財富大作戰": {
        "slug": "dink-wealth-battle",
        "title": "頂客族財富大作戰",
        "category": "理財與現金流",
        "finance": True,
    },
    "每日啟動": {
        "slug": "daily-startup",
        "title": "每日啟動",
        "category": "心理覺察與決策",
        "finance": False,
    },
    "複利人生系統": {
        "slug": "compound-life-system",
        "title": "複利人生系統",
        "category": "心理覺察與決策",
        "finance": True,
    },
    "人生復利系統方程式": {
        "slug": "life-compound-equation",
        "title": "人生復利系統方程式",
        "category": "心理覺察與決策",
        "finance": True,
    },
    "身心資本複利方程式": {
        "slug": "mind-body-capital",
        "title": "身心資本複利方程式",
        "category": "經典與身心美學",
        "finance": True,
    },
    "ai數位修心室": {
        "slug": "ai-mind-cultivation",
        "title": "AI數位修心室",
        "category": "經典與身心美學",
        "finance": False,
    },
    "風水筆記": {
        "slug": "feng-shui-notes",
        "title": "風水筆記",
        "category": "經典與身心美學",
        "finance": False,
    },
    "鍾馗的千年奇幻漂流": {
        "slug": "zhong-kui-odyssey",
        "title": "鍾馗的千年奇幻漂流",
        "category": "經典與身心美學",
        "finance": False,
    },
    "ai時代的心智能量與決策系統": {
        "slug": "ai-mind-decision-system",
        "title": "AI時代的心智能量與決策系統",
        "category": "經典與身心美學",
        "finance": False,
    },
    "道法自然空性體觀與四維視界猜想": {
        "slug": "dao-emptiness-four-dimensions",
        "title": "道法自然、空性體觀與四維視界猜想",
        "category": "經典與身心美學",
        "finance": False,
    },
}

PROTECT_RE = re.compile(
    r"(<script\b[^>]*>.*?</script>|<style\b[^>]*>.*?</style>|<pre\b[^>]*>.*?</pre>|<code\b[^>]*>.*?</code>|https?://[^\s\"'<>]+)",
    re.I | re.S,
)
FINANCE_HINTS = ("理財", "財富", "投資", "現金流", "FIRE", "儲蓄", "資產", "繼承", "金錢", "報酬", "量化", "保險")

DESCRIPTIONS = {
    "career-ceiling-human-nature": "從人性觀察切入職涯天花板，整理可練習的破局心法。",
    "avoid-peter-principle": "避開升遷後能力錯位的陷阱，改以超級個體方式累積可攜帶的能力。",
    "resume-guide": "把履歷寫成清楚的價值提案，避開常見格式與表述地雷。",
    "career-strategy-plan": "以生涯五事檢核，把長期方向、資源與下一步對齊。",
    "be-your-own-ceo": "把個人工作系統當成一家公司來經營，保留可轉換的能力。",
    "ai-career-rebuild": "用六大核心法則重整職涯節奏，降低被工具浪潮推著走的風險。",
    "life-not-early-logout": "提醒財富目標與身心節奏之間的取捨，避免只追求提早離場。",
    "micro-fire-blueprint": "以較小步的財務自由路徑，搭配 AI 工作流加速日常累積。",
    "asset-repair-asymmetry": "從修復與風險不對稱的角度，檢視資產波動後如何回到可承受範圍。",
    "cycle-survival": "把市場、工作與人生起伏看成週期，練習在不同階段調整節奏。",
    "existential-consumption": "在需要與想要之外，辨識那些支撐自我認同的消費選擇。",
    "savings-habit-upgrade": "把儲蓄從一次性意志力，升級成可重複執行的動態策略。",
    "quantitative-wealth-discipline": "用紀律與回測思維看待財富期望值，減少情緒化進出。",
    "ninety-seconds-brain-science": "用腦科學拆解衝動與拖延，練習在關鍵九十秒做對下一步。",
    "not-ai-porter": "把重複搬運交給工具，把判斷、提問與決策留在自己手上。",
    "fatty-acid-wealth": "以脂肪酸代謝作比喻，說明收入、消耗與長期累積的節奏。",
    "vanishing-harvest": "找出人生藍圖裡常被忽略的核心變數，避免成果在不知不覺中流失。",
    "parkinson-money-trap": "結合帕金森定律，拆解收入上升後支出同步膨脹的理財慣性。",
    "afraid-to-invest": "梳理看了很多理財內容卻遲遲不敢行動的心理卡點。",
    "money-scripts": "辨識金錢腳本與心理帳戶，再用心理學與 AI 重整財富潛意識。",
    "luck-free-wealth": "從納瓦爾的財富觀出發，區分運氣、技能與可累積的長期資產。",
    "reclaim-optionality": "把理財與生涯選擇權找回來，降低被單一路徑綁住的焦慮。",
    "great-inheritance": "整理大繼承時代的家庭財務風險，以及可先做好的傳承準備。",
    "dink-wealth-battle": "針對雙薪無子女家庭，盤點現金流、保障與長期安排。",
    "daily-startup": "用一段晨間宣告，把一天的注意力與行動節奏重新啟動。",
    "compound-life-system": "把 AI 槓桿與資產護城河放進同一套可回顧的人生系統。",
    "life-compound-equation": "對照傳統版與 AI 賦能版的人生複利方程式，找出可調整的槓桿。",
    "mind-body-capital": "把健康、金錢、精力與能力看成可累積的身心資本。",
    "ai-mind-cultivation": "以每天三分鐘的數位修心練習，整理情緒與注意力。",
    "feng-shui-notes": "整理陽宅格局與日常心法筆記，作為可查閱的生活備忘。",
    "zhong-kui-odyssey": "追溯鍾馗形象在東亞流轉與改寫的千年路徑。",
    "ai-mind-decision-system": "從禪宗、內丹與心學走到個人 AI 知識庫的心智與決策手冊。",
    "dao-emptiness-four-dimensions": "以道法自然與空性體觀，整理四維視界的心智作業假設。",
}


def fetch(url: str) -> str:
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=60) as resp:
        return resp.read().decode("utf-8", "replace")


def enumerate_articles() -> list[tuple[str, str]]:
    body = fetch(SITE)
    hrefs = re.findall(r'href="(/view/gogobrian888/[^"]+)"', body)
    found: list[tuple[str, str]] = []
    seen: set[str] = set()
    for href in hrefs:
        path = urllib.parse.unquote(href)
        if "/文章/" not in path:
            continue
        key = path.rstrip("/").split("/")[-1]
        if not key or key == "文章" or key in seen:
            continue
        seen.add(key)
        found.append((key, "https://sites.google.com" + urllib.parse.quote(path, safe="/")))
    return found


def extract_embed(page_html: str) -> str | None:
    codes = re.findall(r'data-code="([^"]*)"', page_html)
    if not codes:
        return None
    decoded = [html.unescape(urllib.parse.unquote(code)) for code in codes]
    decoded.sort(key=len, reverse=True)
    return decoded[0]


def extract_native_body(page_html: str) -> str:
    chunks = re.findall(r'<div class="tyJCtd[^"]*"[^>]*>(.*?)</div>', page_html, re.S)
    parts = []
    for chunk in chunks:
        text = re.sub(r"<script\b[^>]*>.*?</script>", "", chunk, flags=re.I | re.S)
        if re.sub(r"<[^>]+>", "", text).strip():
            parts.append(text)
    return "\n".join(parts).strip()


def extract_external_links(page_html: str) -> list[str]:
    links = re.findall(r'https://(?:gemini\.google\.com/share|vocus\.cc|youtu(?:be\.com|\.be))/[^\s"\'<>]+', page_html)
    clean = []
    for link in links:
        link = html.unescape(urllib.parse.unquote(link)).rstrip(").,]")
        if link not in clean:
            clean.append(link)
    return clean


def first_paragraph(raw: str, fallback: str) -> str:
    text = re.sub(r"<script\b[^>]*>.*?</script>", " ", raw, flags=re.I | re.S)
    text = re.sub(r"<style\b[^>]*>.*?</style>", " ", text, flags=re.I | re.S)
    text = re.sub(r"<[^>]+>", " ", text)
    text = html.unescape(re.sub(r"\s+", " ", text)).strip()
    text = sanitize_plain(text)
    if len(text) < 24:
        return fallback
    snippet = text[:88].rstrip(" ，,。.;；")
    return snippet + ("…" if len(text) > 88 else "")


def sanitize_plain(text: str) -> str:
    replacements = [
        ("保證無風險報酬", "相對明確的利息節省"),
        ("無風險利息", "利息節省"),
        ("無風險沙盤", "模擬沙盤"),
        ("理財保證", "報酬承諾"),
        ("結果保證", "結果承諾"),
        ("一鍵致富", "逐步累積"),
        ("穩賺", "較有紀律"),
        ("保本", "重視本金安全"),
        ("免稅", "稅務條件依規定"),
        ("套利", "價差操作"),
        ("永旭", "保險經紀人"),
        ("復盤", "回顧"),
        ("複盤", "回顧"),
        ("模板", "範本"),
        ("用戶", "使用者"),
        ("設置", "設定"),
        ("數據", "資料"),
        ("場景", "情境"),
    ]
    for old, new in replacements:
        text = text.replace(old, new)
    text = re.sub(r"(?<!最)優化", "最佳化", text)
    text = text.replace("保證", "承諾")
    text = text.replace("無風險", "低波動假設")
    return text


PROHIBITED = [
    ("保證無風險報酬", "相對明確的利息節省"),
    ("無風險利息", "利息節省"),
    ("無風險沙盤", "模擬沙盤"),
    ("理財保證", "報酬承諾"),
    ("結果保證", "結果承諾"),
    ("一鍵致富", "逐步累積"),
    ("穩賺", "較有紀律"),
    ("保本", "重視本金安全"),
    ("免稅", "稅務條件依規定"),
    ("套利", "價差操作"),
    ("永旭", "保險經紀人"),
    ("保證", "承諾"),
    ("無風險", "低波動假設"),
]


def sanitize_prohibited(text: str) -> str:
    for old, new in PROHIBITED:
        text = text.replace(old, new)
    return text


def sanitize_html(raw: str) -> str:
    held: list[str] = []

    def hold(match: re.Match[str]) -> str:
        held.append(match.group(0))
        return f"@@HOLD{len(held) - 1}@@"

    protected = PROTECT_RE.sub(hold, raw)
    cleaned = sanitize_plain(protected)
    for i, block in enumerate(held):
        # Keep JS identifiers and URLs intact, but still strip prohibited finance claims in UI strings.
        if block.lower().startswith("<script") or block.lower().startswith("<style"):
            block = sanitize_prohibited(block)
        cleaned = cleaned.replace(f"@@HOLD{i}@@", block)
    return sanitize_prohibited(cleaned)


def wrap_native(title: str, body: str) -> str:
    return f"""<!DOCTYPE html>
<html lang="zh-Hant">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>{html.escape(title)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@400;500;700&family=Noto+Serif+TC:wght@600;700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="/assets/site.css" />
</head>
<body>
  <main class="wrap measure prose">
    <h1>{html.escape(title)}</h1>
    {body}
  </main>
</body>
</html>
"""


def inject(raw: str, page: dict) -> str:
    html_text = sanitize_html(raw)
    title = page["title"]
    desc = page["desc"]
    canonical = page["canonical"]
    seo = f"""
  <link rel="canonical" href="{canonical}" />
  <meta name="description" content="{html.escape(desc, quote=True)}" />
  <meta property="og:type" content="article" />
  <meta property="og:title" content="{html.escape(title, quote=True)}" />
  <meta property="og:description" content="{html.escape(desc, quote=True)}" />
  <meta property="og:url" content="{canonical}" />
  <meta property="og:locale" content="zh_TW" />
  <meta name="author" content="複利行動家 陳證安" />
  <link rel="stylesheet" href="/assets/site.css" />
  <script type="application/ld+json">
  {{
    "@context": "https://schema.org",
    "@type": "Article",
    "headline": {json.dumps(title, ensure_ascii=False)},
    "name": {json.dumps(title, ensure_ascii=False)},
    "description": {json.dumps(desc, ensure_ascii=False)},
    "author": {{
      "@type": "Person",
      "name": "複利行動家 陳證安",
      "alternateName": "陳證安",
      "identifier": {{"@type": "PropertyValue", "propertyID": "ORCID", "value": "0009-0001-7776-8742"}},
      "url": "https://orcid.org/0009-0001-7776-8742"
    }},
    "url": "{canonical}",
    "inLanguage": "zh-Hant",
    "isPartOf": {{"@type": "WebSite", "name": "複利行動家 陳證安", "url": "https://gogobrian888-bot.github.io/"}}
  }}
  </script>
"""
    if re.search(r"<head[^>]*>", html_text, re.I):
        html_text = re.sub(r"(<head[^>]*>)", r"\1" + seo, html_text, count=1, flags=re.I)
    else:
        html_text = "<!DOCTYPE html><html lang=\"zh-Hant\"><head>" + seo + "</head><body>" + html_text + "</body></html>"

    if re.search(r"<title>.*?</title>", html_text, re.I | re.S):
        html_text = re.sub(
            r"<title>.*?</title>",
            f"<title>{html.escape(title)}｜進階文章</title>",
            html_text,
            count=1,
            flags=re.I | re.S,
        )
    else:
        html_text = re.sub(r"(<head[^>]*>)", rf"\1<title>{html.escape(title)}｜進階文章</title>", html_text, count=1, flags=re.I)

    disclaimer = ""
    if page["finance"]:
        disclaimer = (
            '<div class="disclaimer" style="margin:16px">'
            "本頁僅供教育與自我檢視參考，內容建立在簡化假設之上，不構成投資、保險或稅務建議。"
            "實際結果會因個人情境、市場波動與制度條件而異。"
            "</div>"
        )
    bar = f"""
  <div class="migrate-bar">
    <a href="/">複利行動家 陳證安</a>
    <nav>
      <a href="/">首頁</a>
      <a href="/tools/">入門小工具</a>
      <a href="/articles/">進階文章</a>
      <a href="/papers/">學術研究</a>
      <a href="/about/">關於我</a>
    </nav>
  </div>
  {disclaimer}
"""
    footer = """
  <footer class="site-footer">
    <div class="site-footer-inner">
      <div>© 2026 複利行動家 陳證安 ｜ <a href="/about/">關於我</a> ・ 原文遷自 GO GO BRIAN Google Sites</div>
    </div>
  </footer>
"""
    body_match = re.search(r"<body([^>]*)>(.*)</body>", html_text, re.I | re.S)
    if body_match:
        attrs = body_match.group(1)
        inner = body_match.group(2)
        class_match = re.search(r'class\s*=\s*"([^"]*)"', attrs, re.I)
        if class_match:
            merged = "migrate-page " + class_match.group(1)
            attrs = re.sub(r'class\s*=\s*"[^"]*"', f'class="{merged}"', attrs, count=1, flags=re.I)
        else:
            attrs = ' class="migrate-page"' + attrs
        if re.search(r'style\s*=\s*"', attrs, re.I):
            attrs = re.sub(r'style\s*=\s*"', 'style="width:100%;', attrs, count=1, flags=re.I)
        else:
            attrs += ' style="width:100%"'
        wrapped = (
            "<body>\n"
            + bar
            + f"\n  <div{attrs}>\n"
            + inner
            + "\n  </div>\n"
            + footer
            + "</body>"
        )
        html_text = html_text[: body_match.start()] + wrapped + html_text[body_match.end() :]
    else:
        html_text += bar + footer
    return html_text


def fallback_meta(key: str) -> dict:
    slug = re.sub(r"[^a-z0-9]+", "-", urllib.parse.quote(key, safe="").lower())[:48].strip("-") or "article"
    title = key.replace("-", " ")
    finance = any(hint.lower() in title.lower() or hint in key for hint in FINANCE_HINTS)
    category = "理財與現金流" if finance else "心理覺察與決策"
    return {"slug": slug, "title": title, "category": category, "finance": finance}


def write_index(cards: list[dict], external: list[dict]) -> None:
    card_html = []
    for card in cards:
        pill = "全文典藏"
        href = f"/articles/{card['slug']}/"
        extra = ""
        card_html.append(
            f"""      <a class="layer-card media-card" href="{href}" data-article-card data-category="{html.escape(card['category'])}" data-search="{html.escape(card['title'] + ' ' + card['desc'] + ' ' + card['category'])}">
        <span class="media-thumb">
          <img src="{card['thumb']}" alt="{html.escape(card['title'])}文章畫面預覽" width="1280" height="800" loading="lazy" />
          <span class="media-pill">{pill}</span>
        </span>
        <span class="media-body">
          <span class="num">{html.escape(card['category'])}</span>
          <h2>{html.escape(card['title'])}</h2>
          <p>{html.escape(card['desc'])}</p>
        </span>
      </a>{extra}"""
        )
    ext_html = []
    for item in external:
        ext_html.append(
            f"""      <a class="layer-card media-card" href="{html.escape(item['href'])}" target="_blank" rel="noopener" data-article-card data-category="{html.escape(item['category'])}" data-search="{html.escape(item['title'] + ' ' + item['desc'])}">
        <span class="media-thumb">
          <img src="{item['thumb']}" alt="{html.escape(item['title'])}封面" width="800" height="500" loading="lazy" />
          <span class="media-pill gold">原文連結</span>
        </span>
        <span class="media-body">
          <span class="num">{html.escape(item['category'])}</span>
          <h2>{html.escape(item['title'])}</h2>
          <p>{html.escape(item['desc'])}</p>
        </span>
      </a>"""
        )
    cats = ["全部", "理財與現金流", "AI 與職涯系統", "心理覺察與決策", "經典與身心美學"]
    tabs = "\n".join(
        f'        <button class="tab" type="button" data-article-filter="{html.escape(cat if cat != "全部" else "all")}" aria-pressed="{"true" if cat == "全部" else "false"}">{html.escape(cat)}</button>'
        for cat in cats
    )
    page = f"""<!DOCTYPE html>
<html lang="zh-Hant">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>進階文章｜複利行動家 陳證安</title>
  <meta name="description" content="複利行動家 陳證安進階文章典藏：理財與現金流、AI 與職涯系統、心理覺察與決策、經典與身心美學。" />
  <link rel="canonical" href="https://gogobrian888-bot.github.io/articles/" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="進階文章｜複利行動家 陳證安" />
  <meta property="og:description" content="複利行動家 陳證安進階文章典藏，可依主題篩選與搜尋。" />
  <meta property="og:url" content="https://gogobrian888-bot.github.io/articles/" />
  <meta property="og:locale" content="zh_TW" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@400;500;700&family=Noto+Serif+TC:wght@600;700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="/assets/site.css" />
  <style>
    .media-card[hidden] {{ display: none !important; }}
  </style>
</head>
<body>
  <a class="skip" href="#main">跳至主要內容</a>
  <header class="site-header">
    <div class="site-header-inner">
      <a class="brand" href="/">
        <strong>複利行動家 陳證安</strong>
        <span>Brian Chen ・ ORCID 0009-0001-7776-8742</span>
      </a>
      <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="site-nav">目錄</button>
      <nav class="site-nav" id="site-nav">
        <a href="/">首頁</a>
        <a href="/tools/">入門小工具</a>
        <a href="/articles/" aria-current="page">進階文章</a>
        <a href="/papers/">學術研究</a>
        <a href="/about/">關於我</a>
      </nav>
    </div>
  </header>

  <main id="main" class="wrap">
    <nav class="breadcrumb"><a href="/">首頁</a><span>／</span><span>進階文章</span></nav>
    <section class="hero">
      <span class="kicker">第二層 ・ 進階文章</span>
      <h1>把長篇思考，排成可慢慢讀的篇幅。</h1>
      <p class="lead">這裡收錄已遷入本站的長文。可用主題篩選或關鍵字搜尋，從現金流、職涯系統到身心美學，慢慢讀完一篇。</p>
    </section>

    <div class="toolbar">
      <input class="search" data-article-search type="search" placeholder="搜尋文章標題、摘要或主題…" />
      <div class="tabs">
{tabs}
      </div>
    </div>
    <p class="lead" data-article-count>目前收錄 {len(cards) + len(external)} 篇。</p>

    <section class="card-grid">
{chr(10).join(card_html + ext_html)}
    </section>
    <p class="empty" data-article-empty hidden>沒有符合條件的文章，請改用其他關鍵字或主題。</p>
    <p class="disclaimer">理財相關文章僅供教育與自我檢視參考，建立在簡化假設之上，不構成投資、保險或稅務建議。</p>
  </main>

  <footer class="site-footer">
    <div class="site-footer-inner">
      <div>© 2026 複利行動家 陳證安 ｜ <a href="/sitemap.xml">sitemap.xml</a></div>
    </div>
  </footer>
  <script src="/assets/site.js"></script>
  <script>
  (function () {{
    const search = document.querySelector("[data-article-search]");
    const tabs = document.querySelectorAll("[data-article-filter]");
    const cards = document.querySelectorAll("[data-article-card]");
    const empty = document.querySelector("[data-article-empty]");
    const count = document.querySelector("[data-article-count]");
    if (!cards.length) return;
    let active = "all";
    function apply() {{
      const q = (search && search.value || "").trim().toLowerCase();
      let shown = 0;
      cards.forEach(function (card) {{
        const hay = (card.getAttribute("data-search") || "").toLowerCase();
        const cat = card.getAttribute("data-category") || "";
        const visible = (active === "all" || cat === active) && (!q || hay.includes(q));
        card.hidden = !visible;
        if (visible) shown += 1;
      }});
      if (empty) empty.hidden = shown !== 0;
      if (count) count.textContent = "目前顯示 " + shown + " 篇。";
    }}
    if (search) search.addEventListener("input", apply);
    tabs.forEach(function (tab) {{
      tab.addEventListener("click", function () {{
        active = tab.getAttribute("data-article-filter") || "all";
        tabs.forEach(function (other) {{
          other.setAttribute("aria-pressed", other === tab ? "true" : "false");
        }});
        apply();
      }});
    }});
  }})();
  </script>
</body>
</html>
"""
    (ROOT / "articles" / "index.html").write_text(page, encoding="utf-8")


def update_sitemap(native_slugs: list[str]) -> None:
    path = ROOT / "sitemap.xml"
    text = path.read_text(encoding="utf-8")
    existing = set(re.findall(r"<loc>(.*?)</loc>", text))
    additions = []
    for slug in native_slugs:
        loc = f"{CANON_ROOT}/articles/{slug}/"
        if loc in existing:
            continue
        additions.append(
            "  <url>\n"
            f"    <loc>{loc}</loc>\n"
            "    <lastmod>2026-12-22</lastmod>\n"
            "    <changefreq>monthly</changefreq>\n"
            "    <priority>0.8</priority>\n"
            "  </url>"
        )
    if additions:
        text = text.replace("</urlset>", "\n".join(additions) + "\n</urlset>")
        path.write_text(text, encoding="utf-8")


def update_llms(cards: list[dict]) -> None:
    path = ROOT / "llms.txt"
    text = path.read_text(encoding="utf-8")
    lines = ["## 本站進階文章"]
    for card in cards:
        lines.append(f"- [{card['title']}]({CANON_ROOT}/articles/{card['slug']}/)：{card['desc']}")
    block = "\n".join(lines) + "\n"
    if "## 本站進階文章" in text:
        text = re.sub(r"## 本站進階文章\n.*?(?=\n## )", block + "\n", text, count=1, flags=re.S)
    elif "## 本站原生工具" in text:
        text = text.replace("## 本站原生工具", block + "\n## 本站原生工具")
    else:
        text = text.rstrip() + "\n\n" + block
    path.write_text(text, encoding="utf-8")


def write_external_svg(slug: str, title: str) -> str:
    THUMBS.mkdir(parents=True, exist_ok=True)
    dest = THUMBS / f"article-ext-{slug}.svg"
    dest.write_text(
        f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" role="img" aria-label="{html.escape(title)}">
  <rect width="800" height="500" fill="#faf9f5"/>
  <rect x="28" y="28" width="744" height="444" rx="28" fill="#f5f2ea" stroke="#e7e2d8"/>
  <text x="64" y="92" fill="#b45309" font-size="18" font-family="Noto Serif TC, serif" letter-spacing="4">原文連結</text>
  <text x="64" y="430" fill="#1c1917" font-size="32" font-family="Noto Serif TC, serif">{html.escape(title[:18])}</text>
</svg>
''',
        encoding="utf-8",
    )
    return f"/assets/thumbs/article-ext-{slug}.svg"


def compress_png(path: Path) -> None:
    try:
        from PIL import Image
    except ImportError:
        return
    image = Image.open(path).convert("RGB")
    quantized = image.quantize(colors=192, method=Image.Quantize.MEDIANCUT)
    quantized.save(path, format="PNG", optimize=True)


def capture_thumbs(slugs: list[str], base_url: str) -> None:
    from playwright.sync_api import sync_playwright

    THUMBS.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome", headless=True)
        page = browser.new_page(viewport={"width": 1280, "height": 800}, device_scale_factor=1)
        for slug in slugs:
            dest = THUMBS / f"article-{slug}.png"
            page.goto(f"{base_url}/articles/{slug}/", wait_until="networkidle", timeout=60000)
            page.wait_for_timeout(700)
            page.screenshot(path=str(dest), full_page=False)
            compress_png(dest)
            print("thumb", dest.name, dest.stat().st_size)
        browser.close()


def main() -> None:
    import argparse

    parser = argparse.ArgumentParser()
    parser.add_argument("--thumbs-only", action="store_true")
    parser.add_argument("--base-url", default="http://127.0.0.1:8765")
    parser.add_argument("--skip-thumbs", action="store_true")
    args = parser.parse_args()

    CACHE.mkdir(parents=True, exist_ok=True)
    articles = enumerate_articles()
    print("enumerated", len(articles), "article pages")

    native_cards: list[dict] = []
    external_cards: list[dict] = []
    new_slugs: list[str] = []
    report = {"native": [], "external": [], "skipped_existing": []}

    # Keep already migrated cards first in original editorial order, then remaining in site order.
    existing_order = [
        "三張表看清現金流",
        "九玄法現代人的人生演算法",
        "雲端上的星宮-從上清大洞真經到茅山千年道統的現代身心美學",
    ]

    remaining_cards: list[dict] = []
    for key, url in articles:
        if key in EXISTING:
            meta = EXISTING[key]
            report["skipped_existing"].append(meta["slug"])
            continue
        meta = dict(CATALOG.get(key) or fallback_meta(key))
        cache_file = CACHE / f"{meta['slug']}.html"
        if cache_file.exists():
            page_html = cache_file.read_text(encoding="utf-8")
        else:
            page_html = fetch(url)
            cache_file.write_text(page_html, encoding="utf-8")
            time.sleep(0.12)

        embed = extract_embed(page_html)
        native_body = extract_native_body(page_html)
        source_html = embed or (wrap_native(meta["title"], native_body) if native_body else None)
        if not source_html:
            links = extract_external_links(page_html)
            href = links[0] if links else url
            desc = meta.get("desc") or DESCRIPTIONS.get(meta["slug"]) or "此篇目前以原文連結開放閱讀。"
            thumb = write_external_svg(meta["slug"], meta["title"])
            card = {
                "slug": meta["slug"],
                "title": meta["title"],
                "category": meta["category"],
                "desc": desc,
                "href": href,
                "thumb": thumb,
            }
            external_cards.append(card)
            report["external"].append({"slug": meta["slug"], "title": meta["title"], "href": href})
            print("external", meta["slug"], href)
            continue

        desc = meta.get("desc") or DESCRIPTIONS.get(meta["slug"]) or first_paragraph(source_html, meta["title"])
        page = {
            "title": meta["title"],
            "desc": desc,
            "canonical": f"{CANON_ROOT}/articles/{meta['slug']}/",
            "finance": bool(meta.get("finance")),
        }
        dest = ROOT / "articles" / meta["slug"] / "index.html"
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_text(inject(source_html, page), encoding="utf-8")
        card = {
            "slug": meta["slug"],
            "title": meta["title"],
            "category": meta["category"],
            "desc": desc,
            "thumb": f"/assets/thumbs/article-{meta['slug']}.png",
            "finance": page["finance"],
        }
        remaining_cards.append(card)
        new_slugs.append(meta["slug"])
        report["native"].append({"slug": meta["slug"], "title": meta["title"], "bytes": dest.stat().st_size})
        print("wrote", dest, dest.stat().st_size)

    for key in existing_order:
        meta = EXISTING[key]
        native_cards.append(
            {
                "slug": meta["slug"],
                "title": meta["title"],
                "category": meta["category"],
                "desc": meta["desc"],
                "thumb": meta["thumb"],
            }
        )
    native_cards.extend(remaining_cards)

    write_index(native_cards, external_cards)
    update_sitemap([c["slug"] for c in native_cards])
    update_llms(native_cards)
    (CACHE / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print("native new", len(new_slugs), "external", len(external_cards), "existing kept", len(report["skipped_existing"]))

    if not args.skip_thumbs:
        capture_thumbs(new_slugs, args.base_url)


if __name__ == "__main__":
    main()
