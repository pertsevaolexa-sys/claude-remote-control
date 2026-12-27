#!/usr/bin/env python3
"""Builds the portfolio from content.toml.

    python3 build.py

Writes, in ../portfolio:
    index.html, cases/*.html, 404.html   the site you deploy
    assets/css/site.css, assets/js/site.js
    portfolio_preview.html               the whole site in one file
    PROJECTS.md                          every project as plain text
Needs Python 3.11 or newer and nothing else.
"""
import base64, functools, hashlib, html, json, mimetypes, re, struct, tomllib
from pathlib import Path

SRC = Path(__file__).resolve().parent
OUT = SRC.parent / "portfolio"
ASSETS = OUT / "assets"

content = tomllib.loads((SRC / "content.toml").read_text("utf-8"))
site, projects = content["site"], content["project"]
metrics = json.loads((SRC / "metrics.json").read_text("utf-8"))

TRACKING = -0.045  # letter-spacing of every headline, in em; site.css uses the same value
NUMBERS = "Zero One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve".split()


# ── Text helpers ────────────────────────────────────────────────────────────────────────────────

def esc(s):
    return html.escape(s, quote=True)

def rich(s):
    """Escapes text but keeps <i> for titles of works and <u> for the drawn underline."""
    s = html.escape(tidy(s), quote=False)
    s = re.sub(r"&lt;(/?)i&gt;", r"<\1i>", s)
    s = re.sub(r"\b[\w]{1,4}-\w+", r'<span class="nb">\g<0></span>', s)  # never split U-Bahn or on-site at the hyphen
    return s.replace("&lt;u&gt;", '<span class="underline">').replace("&lt;/u&gt;", "</span>")

def tidy(s):
    """Ties a very short last word to the one before it, so no paragraph ends on a line that says "10."."""
    head, words = s, []
    while " " in head and len(" ".join(words)) < 7:
        head, last = head.rsplit(" ", 1)
        words.insert(0, last)
    return (head + " " + "\u00a0".join(words)) if words and head else s

def plain(s):
    return re.sub(r"</?[iu]>", "", s)

def written(url):
    """An address the way people write it down; used when a page is printed."""
    return re.sub(r"^(mailto:|https?://(www\.)?)", "", url).rstrip("/")

def roman(n):
    out = ""
    for value, sign in ((10, "X"), (9, "IX"), (5, "V"), (4, "IV"), (1, "I")):
        while n >= value:
            out, n = out + sign, n - value
    return out

def is_cyrillic(c):
    return "\u0400" <= c <= "\u04ff"

def with_lang(s):
    """Marks Ukrainian words so browsers and screen readers treat them as Ukrainian."""
    return re.sub(r"[\u0400-\u04ff]+", lambda m: f'<span lang="uk">{m[0]}</span>', esc(s))


# ── Measuring headlines ─────────────────────────────────────────────────────────────────────────
# Headlines are set exactly as wide as the page. That needs the width of each letter, which
# metrics.json holds, so the size is right before any script runs.

def letters(s):
    """Width of every letter in em, with kerning and tracking."""
    out = []
    for a, b in zip(s, s[1:] + "\0"):
        t = metrics["cyrillic" if is_cyrillic(a) else "latin"]
        if a not in t["glyphs"]:
            raise SystemExit(f"metrics.json has no width for {a!r} in {s!r}")
        out.append(t["glyphs"][a][0] + t["kern"].get(a + b, 0) + TRACKING)
    return out

def side(s, right=False):
    """Blank space the font leaves beside the first or last letter."""
    c = s[-1] if right else s[0]
    adv, left_edge, right_edge = metrics["cyrillic" if is_cyrillic(c) else "latin"]["glyphs"][c]
    return adv - right_edge if right else left_edge

def ink(s):
    return sum(letters(s)) - TRACKING - side(s) - side(s, right=True)

def fit(s):
    """CSS variables: --fit fills the page on one line, --fitw fits the longest word on a phone,
    --lsb pulls the first letter flush with the text below it."""
    longest = max(ink(w) for w in s.split())
    return f"--fit:{1 / ink(s):.5f};--fitw:{1 / longest:.5f};--lsb:{side(s):.4f}"


# ── Assets ──────────────────────────────────────────────────────────────────────────────────────

def webp_size(path):
    b = path.read_bytes()[:40]
    kind = b[12:16]
    if kind == b"VP8 ":
        w, h = struct.unpack("<HH", b[26:30])
        return w & 0x3FFF, h & 0x3FFF
    if kind == b"VP8L":
        n = int.from_bytes(b[21:25], "little")
        return (n & 0x3FFF) + 1, (n >> 14 & 0x3FFF) + 1
    return int.from_bytes(b[24:27], "little") + 1, int.from_bytes(b[27:30], "little") + 1

ICONS = {
    "right": "M4 12h16M13 5l7 7-7 7",
    "left": "M20 12H4M11 5l-7 7 7 7",
    "out": "M7 17 17 7M8 7h9v9",
}

def icon(name):
    return f'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="{ICONS[name]}"/></svg>'


# ── Numbers that follow from the order in content.toml ──────────────────────────────────────────

plate = 0
for i, p in enumerate(projects):
    p["no"] = f"{i + 1:02d}"
    p["next"] = projects[(i + 1) % len(projects)]
    p["prev"] = projects[i - 1] if i else None
    for q in p["plates"]:
        plate += 1
        q["no"] = roman(plate)
        q["w"], q["h"] = webp_size(ASSETS / "img" / f"{q['file']}.webp")

work_intro = site["work_intro"].replace("{n}", NUMBERS[len(projects)])


# ── Pieces shared by every page ─────────────────────────────────────────────────────────────────

@functools.cache
def version(path):
    """Changes when the file does, so browsers may keep every file for a year and still notice an update."""
    return hashlib.sha256((ASSETS / path).read_bytes()).hexdigest()[:8]


class Links:
    """Where things live. `single` is the one-file version, `depth` how deep a page sits."""
    def __init__(self, depth=0, single=False):
        self.up, self.single = "../" * depth, single

    def asset(self, path):
        if not self.single:
            return f"{self.up}assets/{path}?v={version(path)}"
        kind = mimetypes.guess_type(path)[0] or {"woff2": "font/woff2", "webp": "image/webp"}[path.rsplit(".", 1)[-1]]
        return f"data:{kind};base64," + base64.b64encode((ASSETS / path).read_bytes()).decode()

    def home(self, anchor=""):
        if self.single:
            return "#" + (anchor or "top")
        return f"{self.up}index.html" + (f"#{anchor}" if anchor else "")

    def case(self, p):
        return f"#{p['slug']}" if self.single else f"{self.up}cases/{p['page']}.html"


def nav(at, home=False):
    here = (lambda a: f"#{a}") if home else at.home
    return f'''<a class="skip" href="#main">Skip to content</a>
<header class="nav"{" data-home" if home else ""}>
  <a class="nav-name" href="{"#top" if home else at.home()}">{esc(site["name"])}</a>
  <nav aria-label="Main"><a href="{here("work")}">Work</a><a href="{here("approach")}">Approach</a><a href="#contact">Contact</a></nav>
</header>'''


def footer():
    return f'''<footer class="contact wrap" id="contact">
  <div class="cols"><h2 class="fit" style="{fit(site["contact"])}">{esc(site["contact"])}</h2>
  <p class="actions"><a class="btn" data-mail href="mailto:{site["email"]}" data-print="{site["email"]}">Email me</a>
  <a class="btn btn-line" href="{site["linkedin"]}" data-print="{written(site["linkedin"])}" target="_blank" rel="noopener me">LinkedIn</a></p></div>
</footer>'''


# ── Home page ───────────────────────────────────────────────────────────────────────────────────

def hero_name():
    first, last = site["name"].split(" ", 1)
    native = (site.get("name_native") or " ").split(" ", 1)
    words, i = [], 0
    for n, (latin, uk) in enumerate(zip((first, last), native)):
        la = "".join(f'<span class="l" style="--i:{i + k};width:{w:.4f}em">{c}</span>'
                     for k, (c, w) in enumerate(zip(latin, letters(latin))))
        over = ""
        if uk.strip():
            size = ink(latin) / ink(uk)
            step = len(latin) / len(uk)
            over = (f'<span class="uk" lang="uk" style="font-size:{size:.4f}em">' + "".join(
                f'<span class="l" style="--i:{i + k * step:.1f}">{c}</span>' for k, c in enumerate(uk)) + "</span>")
        words.append(f'<span class="word{" soft" if n else ""}" style="--lsb:{side(latin):.4f}">{over}<span class="la">{la}</span></span>')
        i += len(latin)
    return (f'<h1 class="name" style="--fit:{1 / ink(site["name"]):.5f};--fitw:{1 / max(ink(first), ink(last)):.5f}">'
            f'<span class="sr">{esc(site["name"])}</span><span class="name-ink" aria-hidden="true">{" ".join(words)}</span></h1>')


def row(p, at):
    anchor = "" if at.single else f' id="{p["slug"]}"'
    return f'''<li{anchor}><a class="row cols" href="{at.case(p)}" data-case="{p["slug"]}">
        <h4 class="row-title" style="--lsb:{side(p["title"]):.4f}"><span class="t">{with_lang(p["title"])}</span><sup>{p["no"]}</sup></h4>
        <span class="row-text"><span class="row-client">{esc(p["client"])}{icon("right")}</span><span class="row-summary">{rich(p["summary"])}</span></span>
      </a></li>'''


def index_list(at):
    parts, out = {}, []
    for p in projects:
        parts.setdefault(p["part"], []).append(p)
    for name, items in parts.items():
        rows = "\n      ".join(row(p, at) for p in items)
        out.append(f'''<section class="part">
      <h3 class="label">{esc(name)}</h3>
      <ol class="rows">
      {rows}
      </ol>
    </section>''')
    return "\n    ".join(out)


def method_line():
    lines = re.split(r"(?<=,) ", site["method"], maxsplit=1)
    longest_word = max(ink(w) for w in site["method"].split())
    spans = " ".join(f'<span class="line">{esc(l)}</span>' for l in lines)
    return (f'<h2 class="method-line" style="--fit:{1 / max(map(ink, lines)):.5f};--fitw:{1 / longest_word:.5f};'
            f'--lsb:{side(site["method"]):.4f}">{spans}</h2>')


def home_main(at):
    wall = " ".join(plain(b) for p in projects for b in p["body"])
    tag = "div" if at.single else "main"      # the one-file version has a single <main> around all its pages
    return f'''<{tag}{"" if at.single else ' id="main"'} data-page="home">
  <section class="hero wrap" id="top">
    {hero_name()}
    <div class="cols hero-foot">
      <p class="label">{esc(site["label"])}</p>
      <div class="hero-ask">
        <p class="lead">{rich(site["question"])}</p>
        <p class="actions"><a class="btn" data-mail href="mailto:{site["email"]}">Write to me</a>
        <a class="btn btn-line" href="#work">View selected work</a></p>
        <p class="note">{rich(site["availability"])}</p>
      </div>
    </div>
  </section>

  <section class="statement wrap cols">
    <h2 class="big" style="--lsb:{side(site["strapline"]):.4f}">{esc(site["strapline"])}</h2>
    <div><p class="lead">{rich(site["statement"])}</p>
    <p class="note">{rich(site["bio"])}</p></div>
  </section>

  <section class="work wrap" id="work">
    <div class="cols work-head">
      <h2 class="big" style="--lsb:{side("S"):.4f}">Selected work</h2>
      <p class="note">{rich(work_intro)}</p>
    </div>
    {index_list(at)}
  </section>

  <section class="method wrap" id="approach" data-tone="dark">
    <p class="label">Method</p>
    <p class="wall" aria-hidden="true">{esc(wall)}</p>
    {method_line()}
    <div class="cols"><p class="lead method-text">{rich(site["method_text"])}</p></div>
  </section>
</{tag}>'''


# ── Case pages ──────────────────────────────────────────────────────────────────────────────────

def sizes(q, at, rmax):
    """Lets phones load the small version of a picture, if there is one."""
    small = ASSETS / "img/small" / f'{q["file"]}.webp'
    if at.single or not small.exists():
        return ""
    ratio = q["w"] / q["h"]
    return (f' srcset="{at.asset("img/small/" + small.name)} {webp_size(small)[0]}w, {at.asset("img/" + small.name)} {q["w"]}w"'
            f' sizes="(min-width:860px) {round(680 * ratio)}px, {round(60 * ratio / rmax)}vw"')

def plate_html(q, at, first, rmax):
    img = (f'width="{q["w"]}" height="{q["h"]}" alt="{esc(q["alt"])}" decoding="async" draggable="false" '
           + ('fetchpriority="high"' if first else 'loading="lazy"'))
    poster = at.asset(f'img/{q["file"]}.webp')
    if q.get("video"):
        media = (f'<video muted loop playsinline preload="none" width="{q["w"]}" height="{q["h"]}" poster="{poster}" '
                 f'aria-label="{esc(q["alt"])}"><source src="{at.asset("video/" + q["file"] + ".mp4")}" type="video/mp4"></video>')
    else:
        media = f'<img src="{poster}"{sizes(q, at, rmax)} {img}>'
    toggle = '<button class="motion" type="button" aria-label="Pause" hidden></button>' if q.get("video") else ""
    return f'''<li class="plate" style="--r:{q["w"] / q["h"]:.4f}"><figure>
        <div class="plate-media"><button class="plate-open" type="button" aria-label="Enlarge: {esc(q["alt"])}">{media}</button>{toggle}</div>
        <figcaption><span class="plate-no">Plate {q["no"]}.</span> {rich(q["caption"])}</figcaption>
      </figure></li>'''


def case_main(p, at):
    n = p["next"]
    ratios = [q["w"] / q["h"] for q in p["plates"]]
    plates = "\n      ".join(plate_html(q, at, i == 0, max(ratios)) for i, q in enumerate(p["plates"]))
    side_bits = []
    if "link" in p:
        side_bits.append(f'<p><a class="btn btn-line" href="{esc(p["link"]["url"])}" data-print="{esc(written(p["link"]["url"]))}" target="_blank" rel="noopener">{esc(p["link"]["label"])}{icon("out")}</a></p>')
    if "note" in p:
        side_bits.append(f'<p class="note">{rich(p["note"])}</p>')
    prose = "\n      ".join(f"<p>{rich(b)}</p>" for b in p["body"])
    stats = ""
    if "stats" in p:
        rows = "\n    ".join(f'<div class="cols stat"><dt>{esc(s["label"])}</dt><dd class="stat-value">{esc(s["value"])}</dd></div>' for s in p["stats"])
        stats = f'''
  <section class="stats wrap" aria-label="{esc(p["stats_label"])}"><dl>
    {rows}
  </dl></section>'''
    aside = f"<aside>{''.join(side_bits)}</aside>\n    " if side_bits else ""
    prev = f'<a class="text-link" href="{at.case(p["prev"])}" data-case="{p["prev"]["slug"]}">Previous case</a>' if p["prev"] else ""
    tag = "div" if at.single else "main"
    return f'''<{tag} id="{p["slug"] if at.single else "main"}" class="case" data-page="{p["slug"]}" data-title="{esc(p["title"])}">
  <header class="case-head wrap">
    <a class="back" href="{at.home("work" if at.single else p["slug"])}" data-back>{icon("left")}Back to selected work</a>
    <h1 class="fit" style="{fit(p["title"])}"><span class="t">{with_lang(p["title"])}</span></h1>
    <div class="cols">
      <p class="case-meta"><span>{esc(p["part"])} · {p["no"]}</span><span>{esc(p["client"])}</span></p>
      <p class="lead">{rich(p["summary"])}</p>
    </div>
  </header>

  <section class="plates" aria-label="Pictures" style="--rmax:{max(ratios):.4f}">
    <ol class="strip" tabindex="0" aria-label="Pictures, scroll sideways">
      {plates}
    </ol>
    <div class="strip-bar wrap" hidden><span class="strip-line" aria-hidden="true"><i></i></span>
      <button type="button" class="step" data-step="-1" aria-label="Previous picture">{icon("left")}</button>
      <button type="button" class="step" data-step="1" aria-label="Next picture">{icon("right")}</button></div>
  </section>

  <div class="case-body wrap cols">
    {aside}<div class="prose">
      {prose}
    </div>
  </div>{stats}

  <nav class="more wrap" aria-label="More cases">
    <p class="more-head"><span class="label">Next case</span>{prev}</p>
    <a class="next" href="{at.case(n)}" data-case="{n["slug"]}" aria-label="Next case: {esc(n["title"])}"><span class="fit" style="{fit(n["title"])}"><span class="t">{with_lang(n["title"])}</span></span></a>
  </nav>
</{tag}>'''


# ── Page shells ─────────────────────────────────────────────────────────────────────────────────

css, js = (SRC / "site.css").read_text("utf-8"), (SRC / "site.js").read_text("utf-8")

def for_older_browsers(css):
    """Browsers from before 2022 (iPhones stuck on iOS 15) cannot measure the page, so they measure the window."""
    again = re.sub(r"/\*.*?\*/|@font-face\{.*?\}", "", css, flags=re.S)
    again = re.sub(r"(?<=\d)cqw", "vw", again).replace("svh", "vh")
    again = "\n".join(line for line in again.splitlines() if line.strip())
    return f"\n/* The same rules once more, for browsers from before 2022. */\n@supports not (width:1cqw){{\n{again}\n}}\n"

css += for_older_browsers(css)
# Links are fetched as soon as the pointer rests on them, so the next page is there when you click.
AHEAD = {"prefetch": [{"where": {"selector_matches": "a[href*='.html']"}, "eagerness": "moderate"}]}

# Runs before the first paint: marks that scripts work and, on the home page, decides whether the name
# turns over from Ukrainian (first visit only, never for people who ask for less motion).
HEAD_JS = "document.documentElement.className='js'"
INTRO_JS = ("(function(h,s){h.className='js';try{s=sessionStorage.getItem('seen');sessionStorage.setItem('seen',1)}catch(e){}"
            "if(!s&&!location.hash&&!matchMedia('(prefers-reduced-motion: reduce)').matches)h.className+=' intro'})(document.documentElement)")

def person():
    return {
        "@context": "https://schema.org", "@type": "Person", "name": site["name"], "description": plain(site["statement"]),
        "knowsLanguage": ["uk", "ru", "en", "de"], "sameAs": [site["linkedin"]],
        "affiliation": {"@type": "CollegeOrUniversity", "name": "Fontys University of Applied Sciences"},
        **({"url": site["address"]} if site["address"] else {}),
    }

def case_data(p):
    return {"@context": "https://schema.org", "@type": "CreativeWork", "name": p["title"], "abstract": plain(p["summary"]),
            "author": {"@type": "Person", "name": site["name"]}}

def page(title, description, body, at, path, data=None, home=False, kind="website", robots=""):
    view = "home" if home else "case"
    address = site["address"].rstrip("/")
    share = [f'<meta property="og:type" content="{kind}">', f'<meta property="og:title" content="{esc(title)}">',
             f'<meta property="og:description" content="{esc(description)}">', '<meta property="og:locale" content="en_GB">',
             f'<meta property="og:site_name" content="{esc(site["name"])}">']
    if address:
        url = address + "/" + ("" if path == "index.html" else path)
        share += [f'<link rel="canonical" href="{url}">', f'<meta property="og:url" content="{url}">',
                  f'<meta property="og:image" content="{address}/assets/share.png">', '<meta property="og:image:width" content="1200">',
                  '<meta property="og:image:height" content="630">', f'<meta property="og:image:alt" content="{esc(site["name"])}. {esc(site["label"])}">',
                  '<meta name="twitter:card" content="summary_large_image">']
    preload = "\n".join(f'<link rel="preload" href="{at.asset("fonts/" + f)}" as="font" type="font/woff2" crossorigin>'
                        for f in ("fraunces-display.woff2", "inter.woff2") + (("fraunces-cyrillic.woff2",) if home else ()))
    ld = f'\n<script type="application/ld+json">{json.dumps(data, ensure_ascii=False)}</script>' if data else ""
    return f'''<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<title>{esc(title)}</title>
<meta name="description" content="{esc(description)}">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#fafafa">
<meta name="color-scheme" content="light">{robots}
{chr(10).join(share)}
<link rel="icon" href="{at.asset("icon.svg")}" type="image/svg+xml">
<link rel="apple-touch-icon" href="{at.asset("icon-180.png")}">
{preload}
<link rel="stylesheet" href="{at.asset("css/site.css")}">
<script>{INTRO_JS if home else HEAD_JS}</script>
<script src="{at.asset("js/site.js")}" defer></script>
<script type="speculationrules">{json.dumps(AHEAD)}</script>{ld}
</head>
<body>
<div class="page" data-view="{view}">
{nav(at, home)}
{body}
{footer()}
</div>
</body>
</html>
'''


def single_page():
    """Everything in one file, for sending by email or opening straight from a phone."""
    at = Links(single=True)
    inline_css = re.sub(r"url\(\.\./([^)]+)\)", lambda m: f"url({at.asset(m[1])})", css)
    mains = "\n\n".join([home_main(at)] + [case_main(p, at) for p in projects])
    summary = (f'Portfolio of {site["name"]}, who works in communication for the cultural sector. '
               f'{NUMBERS[len(projects)]} case studies: {", ".join(p["title"] for p in projects)}. {site["availability"]}')
    return f'''<!DOCTYPE html>
<html lang="en-GB" data-single>
<head>
<meta charset="utf-8">
<title>{esc(site["name"])} — Portfolio</title>
<meta name="claude:search" content="{esc(summary)}">
<meta name="description" content="{esc(plain(site["statement"]))}">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#fafafa">
<meta name="color-scheme" content="light">
<link rel="icon" href="{at.asset("icon.svg")}" type="image/svg+xml">
<style>
{inline_css}</style>
<script>{INTRO_JS}</script>
</head>
<body>
<div class="page" data-view="home">
{nav(at, home=True)}
<main id="main">
{mains}
</main>
{footer()}
</div>
<script>
{js}</script>
</body>
</html>
'''


def projects_md():
    md = lambda t: re.sub(r"</?i>", "*", re.sub(r"</?u>", "", t))
    out = [f'# {site["name"]} — Selected Work', "", site["projects_file_intro"], site["availability"], "", work_intro.partition(". ")[0] + ".", "",
           f'- **Contact:** {site["email"]}', f'- **LinkedIn:** {site["linkedin"].split("www.")[-1]}', "", "---", ""]
    for p in projects:
        out += [f'## {p["no"]} — {p["title"]}', "", f'**{p["client"]}** · {p["part"]}', "", md(p["summary"]), ""]
        for b in p["body"]:
            out += [md(b), ""]
        if "note" in p:
            out += [f'*{md(p["note"])}*', ""]
        if "stats" in p:
            out += ["**In numbers**", "", "| | |", "|---|---|"] + [f'| {s["value"]} | {s["label"]} |' for s in p["stats"]] + [""]
        if "link" in p:
            out += [f'**Link:** [{p["link"]["label"]}]({p["link"]["url"]})', ""]
        out += ["**Images**"] + [f'- {md(q["caption"])}' for q in p["plates"]] + ["", "---", ""]
    out += ["## Method", "", f'**{site["method"]}**', "", site["method_text"]]
    return "\n".join(out) + "\n"


def write(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, "utf-8")
    print(f"  {path.relative_to(SRC.parent)}  {len(text.encode()) / 1024:,.0f} KB")


def main():
    for p in projects:
        for q in p["plates"]:
            for f in [f'img/{q["file"]}.webp'] + ([f'video/{q["file"]}.mp4'] if q.get("video") else []):
                if not (ASSETS / f).exists():
                    raise SystemExit(f"Missing picture: portfolio/assets/{f}")
    write(ASSETS / "css/site.css", re.sub(r"url\(\.\./([^)]+)\)", lambda m: f"url(../{m[1]}?v={version(m[1])})", css))
    write(ASSETS / "js/site.js", js)
    root, deep = Links(), Links(depth=1)
    write(OUT / "index.html", page(f'{site["name"]} — Portfolio', plain(site["statement"]), home_main(root), root, "index.html", person(), home=True, kind="profile"))
    for p in projects:
        path = f'cases/{p["page"]}.html'
        write(OUT / path, page(f'{p["title"]} — {site["name"]}', plain(p["summary"]), case_main(p, deep), deep, path, case_data(p), kind="article"))
    lost = f'''<main id="main" class="case lost wrap">
  <h1 class="fit" style="{fit("Page not found")}">Page not found</h1>
  <p><a class="btn" href="/index.html#work">Back to selected work</a></p>
</main>'''
    absolute = Links()
    absolute.up = "/"
    write(OUT / "404.html", page(f'Page not found — {site["name"]}', "Page not found.", lost, absolute, "404.html", robots='\n<meta name="robots" content="noindex">'))
    write(OUT / "portfolio_preview.html", single_page())
    write(OUT / "PROJECTS.md", projects_md())
    address = site["address"].rstrip("/")
    if address:
        urls = "".join(f"<url><loc>{address}/{u}</loc></url>" for u in [""] + [f'cases/{p["page"]}.html' for p in projects])
        write(OUT / "sitemap.xml", f'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{urls}</urlset>\n')
        write(OUT / "robots.txt", f"User-agent: *\nAllow: /\nSitemap: {address}/sitemap.xml\n")


if __name__ == "__main__":
    main()
