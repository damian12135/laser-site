"""Сглобява сайта: src/<език>/*.html + src/layout.html -> dist/

Първите редове на всяка страница са „ключ: стойност“, после празен ред и съдържанието.
Кратки команди в съдържанието:
  {{fig файл.jpg|надпис|описание}}       снимка с надпис
  {{video адрес|постер.jpg|заглавие}}    вградено видео
  {{news 3}} или {{news all}}             последните новини от src/bg/news-*.html
  {{w ключ поле}}                        стойност от метеостанцията, напр. {{w temp now}}
"""
import html
import json
import re
import shutil
from datetime import date
from pathlib import Path

ROOT = Path(__file__).parent
DIST = ROOT / "dist"
# Адресът на сайта. При преминаване към laser.tu-sofia.bg се сменя само този ред.
SITE = "https://damian12135.github.io/laser-site/"
WEATHER = json.loads((ROOT / "data/weather.json").read_text(encoding="utf8"))


def fig(m):
    f, cap, alt = m[1].split("|")
    return (f'<figure><img src="img/{f}" alt="{html.escape(alt)}" loading="lazy">'
            f"<figcaption>{cap}</figcaption></figure>")


def video(m):
    src, poster, title = m[1].split("|")
    t = html.escape(title)
    return (f'<div class="video"><button type="button" data-src="{html.escape(src)}" data-title="{t}">'
            f'<img src="img/{poster}" alt="" loading="lazy"><i></i><span>{t}</span></button></div>')


def weather(m):
    v = WEATHER[m[1]]
    if m[2]:
        v = v[m[2]]
        v = f"{v:.1f}".replace(".", ",")
    return str(v)


def split(path):
    head, body = path.read_text(encoding="utf8").split("\n\n", 1)
    return dict((line + " ").split(": ", 1) for line in head.splitlines()), body


def posts():
    """Новините, най-новата първа. Полетата им са в началото на всеки файл news-*.html."""
    out = []
    for path in (ROOT / "src/bg").glob("news-*.html"):
        meta, _ = split(path)
        out.append({k: v.strip() for k, v in meta.items()} | {"url": path.name})
    return sorted(out, key=lambda p: p["date"], reverse=True)


def news(m):
    items = posts()
    return "\n".join(
        f'<li class="item" data-year="{p["date"][:4]}"><img src="img/{p["img"]}" alt="" loading="lazy">'
        f'<div><span class="d">{p["when"]}</span><h3><a href="{p["url"]}">{p["head"]}</a></h3>'
        f'<p class="soft">{p["desc"]}</p></div></li>'
        for p in (items if m[1] == "all" else items[:int(m[1])]))


def years(_):
    ys = sorted({p["date"][:4] for p in posts()}, reverse=True)
    return ('<div class="years" role="group" aria-label="Филтър по година"><button type="button" aria-pressed="true">Всички</button>'
            + "".join(f'<button type="button" aria-pressed="false" data-year="{y}">{y}</button>' for y in ys) + "</div>")


def article(path, meta, body):
    """Обвивката на една новина: дата, заглавие, път назад, свързан проект, съседни новини."""
    items = posts()
    i = [p["url"] for p in items].index(path.name)
    top = (f'<section id="top" class="dark" aria-label="Начален екран">\n<header><a href="index.html"><img src="logo.svg" '
           f'alt="LASER Lab, начална страница" width="200" height="52"></a></header>\n<div class="hero"><div class="in">'
           f'<a class="back" href="news.html">Всички новини</a><h1>{meta["head"]}</h1><p>{meta["when"]}</p></div></div>\n</section>\n<!--nav-->\n')
    if body.startswith(("{{fig", '<div class="video-first"')):
        first, body = body.split("\n", 1)
        body = f'<section class="band lead"><div class="in full">{first}</div></section>\n{body}'
    end = ""
    if meta["project"]:
        url, name = meta["project"].split("|")
        end += f'<a class="btn" href="{url}">Към проекта „{name}“</a>'
    near = ""
    for label, k in (("По-нова", i - 1), ("По-стара", i + 1)):
        if 0 <= k < len(items):
            near += f'<a href="{items[k]["url"]}"><span class="d">{label}</span><b>{items[k]["head"]}</b></a>'
    return top + body + f'\n<section class="band next"><div class="in">{end}<nav class="near" aria-label="Други новини">{near}</nav></div></section>\n'


def seo(path, meta):
    """Етикети за търсачките и за споделяне на връзка. „index: не“ скрива страницата от тях."""
    if meta.get("index") == "не":
        return '<meta name="robots" content="noindex">\n'
    url = SITE + ("" if path.name == "index.html" else path.name)
    tags = {"og:type": "article" if meta.get("kind") == "article" else "website", "og:site_name": "LASER Lab", "og:locale": "bg_BG", "og:url": url,
            "og:title": meta["title"], "og:description": meta["desc"],
            "og:image": SITE + "img/" + meta.get("image", "share.jpg")}
    out = f'<link rel="canonical" href="{url}">\n'
    out += "".join(f'<meta property="{k}" content="{html.escape(v)}">\n' for k, v in tags.items())
    out += '<meta name="twitter:card" content="summary_large_image">\n'
    if path.name == "index.html":
        org = {"@context": "https://schema.org", "@type": "ResearchOrganization", "name": "LASER Lab",
               "alternateName": "Лаборатория за земно и космическо радио", "url": SITE,
               "logo": SITE + "logo.svg", "email": "laserlab@tu-sofia.bg",
               "address": {"@type": "PostalAddress", "streetAddress": "бул. „Св. Климент Охридски“ 8",
                           "addressLocality": "София", "postalCode": "1756", "addressCountry": "BG"},
               "parentOrganization": {"@type": "CollegeOrUniversity", "name": "Технически университет – София",
                                      "url": "https://tu-sofia.bg/"}}
        out += f'<script type="application/ld+json">{json.dumps(org, ensure_ascii=False)}</script>\n'
    return out


def render(path, layout):
    meta, body = split(path)
    meta = {k: v.strip() for k, v in meta.items()}
    if meta.get("kind") == "article":
        body = article(path, meta, body)
    body = re.sub(r"\{\{news (\w+)\}\}", news, body)
    body = re.sub(r"\{\{years\}\}", years, body)
    body = re.sub(r"\{\{fig (.+?)\}\}", fig, body)
    body = re.sub(r"\{\{video (.+?)\}\}", video, body)
    body = re.sub(r"\{\{w (\w+) ?(\w*)\}\}", weather, body)
    home = path.name == "index.html"
    out = layout.replace("{{title}}", meta["title"]).replace("{{desc}}", html.escape(meta["desc"]))
    out = out.replace("{{home}}", "" if home else "index.html")
    out = out.replace("{{kind}}", "home" if home else "sub " + meta.get("kind", ""))
    # кой ред в картата е отбелязан: 1 Проекти, 2 Новини, -1 нищо
    section = -1 if meta.get("kind") == "legal" else 2 if path.name.startswith("news") else 1
    out = out.replace("{{section}}", str(section)).replace("{{main}}", ("" if home else path.name) + "#main").replace("{{year}}", str(date.today().year))
    # 404 се отваря от произволен адрес, затова връзките в нея тръгват от началото на сайта
    out = out.replace("{{base}}", f'<base href="{SITE}">\n' if path.name == "404.html" else "")
    out = out.replace("{{seo}}", seo(path, meta))
    out = out.replace(f'<li><a href="{path.name}"', f'<li><a aria-current="page" href="{path.name}"')
    top, rest = body.split("<!--nav-->") if "<!--nav-->" in body else ("", body)
    return out.replace("{{top}}", top).replace("{{body}}", rest)


def main():
    shutil.rmtree(DIST, ignore_errors=True)
    shutil.copytree(ROOT / "static", DIST)
    layout = (ROOT / "src/layout.html").read_text(encoding="utf8")
    for page in sorted((ROOT / "src/bg").glob("*.html")):
        (DIST / page.name).write_text(render(page, layout), encoding="utf8")
        print(page.name)
    urls = [SITE + p.name.replace("index.html", "") for p in sorted((ROOT / "src/bg").glob("*.html"))
            if "\nindex: не\n" not in p.read_text(encoding="utf8")]
    (DIST / "sitemap.xml").write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "".join(f"<url><loc>{u}</loc></url>\n" for u in urls) + "</urlset>\n", encoding="utf8")
    (DIST / "robots.txt").write_text(f"User-agent: *\nAllow: /\nSitemap: {SITE}sitemap.xml\n", encoding="utf8")


if __name__ == "__main__":
    main()
