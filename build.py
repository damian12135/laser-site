"""Сглобява сайта: src/<език>/*.html + src/layout.html -> dist/

Първите редове на всяка страница са „ключ: стойност“, после празен ред и съдържанието.
Кратки команди в съдържанието:
  {{fig файл.jpg|надпис|описание}}       снимка с надпис
  {{video адрес|постер.jpg|заглавие}}    вградено видео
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


def seo(path, meta):
    """Етикети за търсачките и за споделяне на връзка. „index: не“ скрива страницата от тях."""
    if meta.get("index") == "не":
        return '<meta name="robots" content="noindex">\n'
    url = SITE + ("" if path.name == "index.html" else path.name)
    tags = {"og:type": "website", "og:site_name": "LASER Lab", "og:locale": "bg_BG", "og:url": url,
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
    head, body = path.read_text(encoding="utf8").split("\n\n", 1)
    meta = dict(line.split(": ", 1) for line in head.splitlines())
    body = re.sub(r"\{\{fig (.+?)\}\}", fig, body)
    body = re.sub(r"\{\{video (.+?)\}\}", video, body)
    body = re.sub(r"\{\{w (\w+) ?(\w*)\}\}", weather, body)
    home = path.name == "index.html"
    out = layout.replace("{{title}}", meta["title"]).replace("{{desc}}", html.escape(meta["desc"]))
    out = out.replace("{{home}}", "" if home else "index.html")
    out = out.replace("{{kind}}", "home" if home else "sub " + meta.get("kind", ""))
    out = out.replace("{{main}}", ("" if home else path.name) + "#main").replace("{{year}}", str(date.today().year))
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
