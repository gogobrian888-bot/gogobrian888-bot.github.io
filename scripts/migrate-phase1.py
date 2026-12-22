#!/usr/bin/env python3
"""Sanitize and host Phase 1 Google Sites embeds as native pages."""

from pathlib import Path
import re

ROOT = Path("/workspace")
SRC = Path("/tmp/gsite")

PAGES = [
    {
        "src": SRC / "article1-0.decoded.html",
        "dest": ROOT / "articles/three-statements-cashflow/index.html",
        "title": "三張表看清現金流｜進階文章",
        "description": "以現金流量表、損益表與資產負債表看清資金進出、損益與淨值。",
        "canonical": "https://gogobrian888-bot.github.io/articles/three-statements-cashflow/",
        "kind": "article",
        "back": "/articles/",
        "back_label": "返回進階文章",
        "finance": True,
    },
    {
        "src": SRC / "article2-0.decoded.html",
        "dest": ROOT / "articles/jiu-xuan-fa-life-algorithm/index.html",
        "title": "九玄法：現代人的人生演算法｜進階文章",
        "description": "《九玄法：現代人的人生演算法》全息實踐全書。",
        "canonical": "https://gogobrian888-bot.github.io/articles/jiu-xuan-fa-life-algorithm/",
        "kind": "article",
        "back": "/articles/",
        "back_label": "返回進階文章",
        "finance": False,
    },
    {
        "src": SRC / "article3-0.decoded.html",
        "dest": ROOT / "articles/cloud-star-palace/index.html",
        "title": "雲端上的星宮｜進階文章",
        "description": "從《上清大洞真經》到茅山千年道統的現代身心美學。",
        "canonical": "https://gogobrian888-bot.github.io/articles/cloud-star-palace/",
        "kind": "article",
        "back": "/articles/",
        "back_label": "返回進階文章",
        "finance": False,
    },
    {
        "src": SRC / "tool-cash-0.decoded.html",
        "dest": ROOT / "tools/cashflow-gap/index.html",
        "title": "財務現金流與缺口分析系統｜入門小工具",
        "description": "盤點收支、缺口與長期現金流路徑的互動工具。",
        "canonical": "https://gogobrian888-bot.github.io/tools/cashflow-gap/",
        "kind": "tool",
        "back": "/tools/",
        "back_label": "返回入門小工具",
        "finance": True,
    },
    {
        "src": SRC / "tool-ladder-0.decoded.html",
        "dest": ROOT / "tools/wealth-ladder/index.html",
        "title": "財富階梯｜入門小工具",
        "description": "財務盤點、階梯定位、抓漏診斷與情境推演的全景系統。",
        "canonical": "https://gogobrian888-bot.github.io/tools/wealth-ladder/",
        "kind": "tool",
        "back": "/tools/",
        "back_label": "返回入門小工具",
        "finance": True,
    },
    {
        "src": SRC / "tool-jiuxuan-0.decoded.html",
        "dest": ROOT / "tools/jiu-xuan-fa/index.html",
        "title": "九玄法決策系統｜入門小工具",
        "description": "九玄法全息決策與身心平衡系統。",
        "canonical": "https://gogobrian888-bot.github.io/tools/jiu-xuan-fa/",
        "kind": "tool",
        "back": "/tools/",
        "back_label": "返回入門小工具",
        "finance": False,
    },
]


def sanitize(text: str) -> str:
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
        ("程序", "程式"),
    ]
    for old, new in replacements:
        text = text.replace(old, new)
    text = re.sub(r"(?<!最)優化", "最佳化", text)
    text = re.sub(r"(?<!演)算法", "演算法", text)
    text = text.replace("保證", "承諾")
    text = text.replace("無風險", "低波動假設")
    return text


def inject(html: str, page: dict) -> str:
    html = sanitize(html)
    seo = f"""
  <link rel="canonical" href="{page['canonical']}" />
  <meta name="description" content="{page['description']}" />
  <meta property="og:type" content="{'article' if page['kind']=='article' else 'website'}" />
  <meta property="og:title" content="{page['title']}" />
  <meta property="og:description" content="{page['description']}" />
  <meta property="og:url" content="{page['canonical']}" />
  <meta property="og:locale" content="zh_TW" />
  <meta name="author" content="複利行動家 陳證安" />
  <link rel="stylesheet" href="/assets/site.css" />
  <script type="application/ld+json">
  {{
    "@context": "https://schema.org",
    "@type": "{'Article' if page['kind']=='article' else 'WebApplication'}",
    "headline": "{page['title']}",
    "name": "{page['title']}",
    "author": {{"@type": "Person", "name": "陳證安", "alternateName": "複利行動家 陳證安"}},
    "url": "{page['canonical']}",
    "inLanguage": "zh-Hant",
    "isPartOf": {{"@type": "WebSite", "name": "複利行動家 陳證安", "url": "https://gogobrian888-bot.github.io/"}}
  }}
  </script>
"""
    if re.search(r"<head[^>]*>", html, re.I):
        html = re.sub(r"(<head[^>]*>)", r"\1" + seo, html, count=1, flags=re.I)
    else:
        html = seo + html

    html = re.sub(r"<title>.*?</title>", f"<title>{page['title']}</title>", html, count=1, flags=re.I | re.S)

    disclaimer = ""
    if page["finance"]:
        disclaimer = '<div class="disclaimer" style="margin:16px">本頁僅供教育與自我檢視參考，內容建立在簡化假設之上，不構成投資、保險或稅務建議。實際結果會因個人情境、市場波動與制度條件而異。</div>'

    bar = f"""
  <div class="migrate-bar">
    <a href="/">複利行動家 陳證安</a>
    <nav>
      <a href="/tools/">入門小工具</a>
      <a href="/articles/">進階文章</a>
      <a href="/papers/">學術研究</a>
      <a href="/about/">關於我</a>
      <a href="{page['back']}">{page['back_label']}</a>
    </nav>
  </div>
  {disclaimer}
"""
    if re.search(r"<body[^>]*>", html, re.I):
        html = re.sub(r"(<body[^>]*>)", r"\1" + bar, html, count=1, flags=re.I)
    else:
        html += bar

    footer = """
  <footer class="site-footer">
    <div class="site-footer-inner">
      <div>© 2026 複利行動家 陳證安 ・ 原文遷自 GO GO BRIAN Google Sites</div>
    </div>
  </footer>
"""
    if re.search(r"</body>", html, re.I):
        html = re.sub(r"</body>", footer + "</body>", html, count=1, flags=re.I)
    else:
        html += footer
    return html


def main():
    for page in PAGES:
        raw = page["src"].read_text(encoding="utf-8")
        out = inject(raw, page)
        page["dest"].parent.mkdir(parents=True, exist_ok=True)
        page["dest"].write_text(out, encoding="utf-8")
        print("wrote", page["dest"], "bytes", page["dest"].stat().st_size)


if __name__ == "__main__":
    main()
