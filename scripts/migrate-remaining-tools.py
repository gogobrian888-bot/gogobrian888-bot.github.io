#!/usr/bin/env python3
"""Migrate remaining Google Sites data-code tools and write editorial SVG covers."""

from pathlib import Path
import html
import re
import urllib.parse
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
SRC = Path("/tmp/gsite-tools")
THUMBS = ROOT / "assets" / "thumbs"

NATIVE = [
    {
        "src": SRC / "奇門遁甲-天機問事決策系統-0.decoded.html",
        "dest": ROOT / "tools/qimen-tianji/index.html",
        "title": "奇門遁甲・天機問事決策系統｜入門小工具",
        "description": "時家轉盤拆補排盤、用神斷局與日常問事的互動決策工具。",
        "canonical": "https://gogobrian888-bot.github.io/tools/qimen-tianji/",
        "finance": False,
    },
    {
        "src": SRC / "食卜算一下百大名店指路去-0.decoded.html",
        "dest": ROOT / "tools/food-oracle/index.html",
        "title": "食卜算一下，百大名店指路去｜入門小工具",
        "description": "選擇困難時，以食卜抽籤從百大名店找出下一步去處。",
        "canonical": "https://gogobrian888-bot.github.io/tools/food-oracle/",
        "finance": False,
    },
]

EXTERNAL = [
    ("life-resonance", "重新定義你的生命共振頻率", "mind", "以頻率與節奏重新對準身心狀態。"),
    ("mind-journal", "識海微光 觀心手帳", "mind", "把日常念頭寫成可回看的觀心紀錄。"),
    ("flow-abundance", "心流豐盛場", "mind", "練習進入心流，整理豐盛感與行動節奏。"),
    ("star-dreamnet", "星夜捕夢網", "mind", "夜間沉澱、夢境與內在圖像的整理工具。"),
    ("mandala-grid", "AI曼陀羅九宮格", "mind", "以九宮曼陀羅整理意圖、焦點與下一步。"),
    ("career-navigator", "職涯與人生規劃導航", "career", "把職涯選擇與人生節奏攤開來對照。"),
    ("win-matrix", "WIN家成交戰略矩陣", "career", "梳理成交情境、對象與推進節奏。"),
    ("fire-calculator", "FIRE 財務自由計算機", "finance", "估算財務自由路徑與生活成本邊界。"),
    ("life-not-fire", "別為了財富自由提早登出人生", "finance", "提醒財富目標與生活品質之間的取捨。"),
    ("asset-repair", "資產修復非對稱理論", "finance", "從修復與風險不對稱的角度檢視資產。"),
    ("buy-back-time", "時間買回實戰指南", "career", "盤點可買回的時間與值得投入的事務。"),
    ("human-nature", "高手洞悉人性的6大破局心法", "career", "從人性觀察切入職涯與合作破局。"),
    ("be-your-ceo", "做自己的CEO", "career", "把個人工作系統當成一家公司來經營。"),
    ("legacy-sim", "傳承模擬系統", "family", "模擬家庭傳承、分配與長期安排。"),
    ("dink-wealth", "頂客族財富規劃", "finance", "針對雙薪無子女家庭的財務節奏規劃。"),
    ("life-strategy", "生涯戰略導航系統", "career", "以長期生涯地圖對準階段目標。"),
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


def inject(raw: str, page: dict) -> str:
    html_text = sanitize(raw)
    seo = f"""
  <link rel="canonical" href="{page['canonical']}" />
  <meta name="description" content="{page['description']}" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="{page['title']}" />
  <meta property="og:description" content="{page['description']}" />
  <meta property="og:url" content="{page['canonical']}" />
  <meta property="og:locale" content="zh_TW" />
  <meta name="author" content="複利行動家 陳證安" />
  <link rel="stylesheet" href="/assets/site.css" />
  <script type="application/ld+json">
  {{
    "@context": "https://schema.org",
    "@type": "WebApplication",
    "headline": "{page['title']}",
    "name": "{page['title']}",
    "author": {{"@type": "Person", "name": "陳證安", "alternateName": "複利行動家 陳證安"}},
    "url": "{page['canonical']}",
    "inLanguage": "zh-Hant",
    "isPartOf": {{"@type": "WebSite", "name": "複利行動家 陳證安", "url": "https://gogobrian888-bot.github.io/"}}
  }}
  </script>
"""
    html_text = re.sub(r"(<head[^>]*>)", r"\1" + seo, html_text, count=1, flags=re.I)
    html_text = re.sub(r"<title>.*?</title>", f"<title>{page['title']}</title>", html_text, count=1, flags=re.I | re.S)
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
      <a href="/tools/">返回入門小工具</a>
    </nav>
  </div>
  {disclaimer}
"""
    html_text = re.sub(r"(<body[^>]*>)", r"\1" + bar, html_text, count=1, flags=re.I)
    footer = """
  <footer class="site-footer">
    <div class="site-footer-inner">
      <div>© 2026 複利行動家 陳證安 ・ 原文遷自 GO GO BRIAN Google Sites</div>
    </div>
  </footer>
"""
    html_text = re.sub(r"</body>", footer + "</body>", html_text, count=1, flags=re.I)
    return html_text


def motif(kind: str, seed: int) -> str:
    teal, gold, ink = "#0f766e", "#b45309", "#1c1917"
    if kind == "finance":
        bars = "".join(
            f'<rect x="{180 + i * 70}" y="{280 - h}" width="36" height="{h}" rx="6" fill="{teal if i % 2 == 0 else gold}" opacity="0.85"/>'
            for i, h in enumerate([70, 110, 88, 150, 124, 176])
        )
        return f'<path d="M140 340 H660" stroke="{ink}" stroke-width="1.5" opacity="0.25"/>{bars}<circle cx="620" cy="120" r="34" fill="none" stroke="{gold}" stroke-width="2"/>'
    if kind == "family":
        return f'<circle cx="320" cy="230" r="54" fill="none" stroke="{teal}" stroke-width="3"/><circle cx="480" cy="230" r="54" fill="none" stroke="{gold}" stroke-width="3"/><circle cx="400" cy="300" r="42" fill="none" stroke="{ink}" stroke-width="2" opacity="0.45"/><path d="M250 360 H550" stroke="{teal}" stroke-width="1.5" opacity="0.35"/>'
    if kind == "career":
        return f'<path d="M180 340 L300 220 L400 270 L520 150 L640 210" fill="none" stroke="{teal}" stroke-width="4" stroke-linecap="round"/><circle cx="300" cy="220" r="8" fill="{gold}"/><circle cx="520" cy="150" r="8" fill="{gold}"/><rect x="168" y="356" width="484" height="2" fill="{ink}" opacity="0.2"/>'
    # mind / default
    rings = "".join(
        f'<circle cx="400" cy="240" r="{40 + i * 28}" fill="none" stroke="{teal if i % 2 == 0 else gold}" stroke-width="1.6" opacity="{0.85 - i * 0.1}"/>'
        for i in range(5)
    )
    return rings + f'<circle cx="400" cy="240" r="10" fill="{gold}"/>'


def write_svg(slug: str, title: str, kind: str, seed: int) -> None:
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" role="img" aria-label="{html.escape(title)}">
  <rect width="800" height="500" fill="#faf9f5"/>
  <rect x="28" y="28" width="744" height="444" rx="28" fill="#f5f2ea" stroke="#e7e2d8"/>
  <text x="64" y="92" fill="#b45309" font-size="18" font-family="Noto Serif TC, serif" letter-spacing="4">原站開放</text>
  {motif(kind, seed)}
  <text x="64" y="430" fill="#1c1917" font-size="34" font-family="Noto Serif TC, serif">{html.escape(title)}</text>
</svg>
'''
    (THUMBS / f"ext-{slug}.svg").write_text(svg, encoding="utf-8")


def fetch_gemini_links() -> dict:
    headers = {"User-Agent": "Mozilla/5.0"}
    mapping = {}
    names = {
        "重新定義你的生命共振頻率": "life-resonance",
        "識海微光-觀心手帳": "mind-journal",
        "心流豐盛場": "flow-abundance",
        "星夜捕夢網": "star-dreamnet",
        "ai曼陀羅九宮格": "mandala-grid",
        "職涯與人生規劃導航": "career-navigator",
        "win家成交戰略矩陣": "win-matrix",
        "fire-財務自由計算機": "fire-calculator",
        "別為了財富自由提早登出人生": "life-not-fire",
        "資產修復非對稱理論": "asset-repair",
        "時間買回實戰指南": "buy-back-time",
        "高手洞悉人性的6大破局心法": "human-nature",
        "做自己的ceo": "be-your-ceo",
        "傳承模擬系統": "legacy-sim",
        "頂客族財富規劃": "dink-wealth",
        "生涯戰略導航系統": "life-strategy",
    }
    for name, slug in names.items():
        local = SRC / f"{name}.html"
        body = local.read_text(encoding="utf-8") if local.exists() else ""
        if not body:
            url = "https://sites.google.com/view/gogobrian888/" + urllib.parse.quote("ai工具/" + name)
            req = urllib.request.Request(url, headers=headers)
            with urllib.request.urlopen(req, timeout=40) as resp:
                body = resp.read().decode("utf-8", "replace")
        found = re.findall(r"https://gemini\.google\.com/share/[a-zA-Z0-9]+", body)
        mapping[slug] = found[0] if found else "https://sites.google.com/view/gogobrian888/" + urllib.parse.quote("ai工具/" + name)
    return mapping


def main() -> None:
    THUMBS.mkdir(parents=True, exist_ok=True)
    for page in NATIVE:
        raw = page["src"].read_text(encoding="utf-8")
        page["dest"].parent.mkdir(parents=True, exist_ok=True)
        page["dest"].write_text(inject(raw, page), encoding="utf-8")
        print("wrote", page["dest"], page["dest"].stat().st_size)
    links = fetch_gemini_links()
    catalog = []
    for i, (slug, title, kind, desc) in enumerate(EXTERNAL):
        write_svg(slug, title, kind, i)
        catalog.append({"slug": slug, "title": title, "kind": kind, "desc": desc, "href": links[slug]})
        print("svg", slug, links[slug])
    (ROOT / "assets" / "external-tools.json").write_text(
        __import__("json").dumps(catalog, ensure_ascii=False, indent=2), encoding="utf-8"
    )


if __name__ == "__main__":
    main()
