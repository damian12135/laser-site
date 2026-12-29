"""Сглобява сайта: src/<език>/*.html + src/layout.html -> dist/ (български), dist/en/, dist/ru/

Първите редове на всяка страница са „ключ: стойност“, после празен ред и съдържанието.
Кратки команди в съдържанието:
  {{fig файл.jpg|надпис|описание}}       снимка с надпис
  {{video адрес|постер.jpg|заглавие}}    вградено видео
  {{news 3}} или {{news all}}             последните новини от news-*.html
  {{projects}} {{facts}} {{pubs име}}    списъкът с проекти, данните на проекта, статиите по него
  {{people}} {{team}}                    хората от src/team.json: в началото и на страница „Екип“
  {{charts}}                             графиките на метеостанцията
  {{sun}} {{space}} {{space7}}           космическото време: Слънцето и Kp в началната, 7 дни
  {{w ключ поле}}                        стойност от метеостанцията, напр. {{w temp now}}
"""
import hashlib
import html
import json
import re
import shutil
from datetime import date, datetime
from pathlib import Path

import i18n
import space
from charts import charts
from i18n import LANGS, dec, full, t

ROOT = Path(__file__).parent
DIST = ROOT / "dist"
# Адресът на сайта. При преминаване към laser.tu-sofia.bg се сменя само този ред.
SITE = "https://damian12135.github.io/laser-site/"
WEATHER = json.loads((ROOT / "data/weather.json").read_text(encoding="utf8"))
HISTORY = json.loads((ROOT / "data/history.json").read_text(encoding="utf8"))
SPACE = json.loads((ROOT / "data/space.json").read_text(encoding="utf8"))
TEAM = json.loads((ROOT / "src/team.json").read_text(encoding="utf8"))
PUBS = json.loads((ROOT / "src/pubs.json").read_text(encoding="utf8"))
PEOPLE = {p["id"]: p for p in TEAM}
MENU = [("index.html", "Начало"), ("projects.html", "Проекти"), ("news.html", "Новини"), ("weather.html", "Метеостанция"),
        ("lab.html", "Апаратура"), ("team.html", "Екип"), ("contact.html", "Контакти")]


def pages(lang=None):
    """Папката със страниците на даден език, без аргумент: на този, който се сглобява."""
    return ROOT / "src" / (lang or i18n.lang)


def person(p):
    """Човек от екипа: българските полета, а на другите езици върху тях са полетата от „en“ или „ru“."""
    return p | p.get(i18n.lang, {})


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
    if m[1] == "since":
        return full(datetime.fromisoformat(HISTORY["hours"][0]["t"]))
    if m[1] == "time":
        at = datetime.fromisoformat(WEATHER["iso"])
        return f"{full(at)}, {at:%H:%M}"
    v = WEATHER[m[1]]
    if m[2]:
        v = v[m[2]]
        v = dec(f"{v:.1f}")
    return str(v)


def sharp(page):
    """Към всяка снимка с по-голям вариант в img/l/ добавя srcset, за да е остра и на големи екрани."""
    def one(m):
        tag, name = m[0], m[1]
        big = ROOT / f"static/img/l/{name}.webp"
        if not big.exists():
            return tag
        w, wide = width(ROOT / f"static/img/{name}.jpg"), width(big)
        size = "(max-width:700px) 100vw, 60vw" if "loading" in tag else "100vw"
        return tag.replace("<img ", f'<img srcset="img/{name}.jpg {w}w, img/l/{name}.webp {wide}w" sizes="{size}" ', 1)
    return re.sub(r'<img [^>]*?src="img/([\w-]+)\.jpg"[^>]*>', one, page)


def width(path):
    """Ширината на JPEG или WebP (VP8) от първите байтове на файла."""
    b = path.read_bytes()
    if b[:4] == b"RIFF":
        return int.from_bytes(b[26:28], "little") & 0x3FFF
    i = 2
    while not 0xC0 <= b[i + 1] <= 0xC2:
        i += 2 + int.from_bytes(b[i + 2:i + 4], "big")
    return int.from_bytes(b[i + 7:i + 9], "big")


def split(path):
    head, body = path.read_text(encoding="utf8").split("\n\n", 1)
    return dict((line + " ").split(": ", 1) for line in head.splitlines()), body


def posts():
    """Новините, най-новата първа. Полетата им са в началото на всеки файл news-*.html."""
    out = []
    for path in pages().glob("news-*.html"):
        meta, _ = split(path)
        meta = {k: v.strip() for k, v in meta.items()}
        # новина с „link“ няма своя страница и води право към проекта
        out.append(meta | {"file": path.name, "url": meta.get("link") or path.name})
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
    return (f'<div class="years" role="group" aria-label="{t("Филтър по година")}"><button type="button" aria-pressed="true">{t("Всички")}</button>'
            + "".join(f'<button type="button" aria-pressed="false" data-year="{y}">{y}</button>' for y in ys) + "</div>")


def projects():
    out = []
    for path in pages().glob("*.html"):
        meta = {k: v.strip() for k, v in split(path)[0].items()}
        if meta.get("kind") == "project":
            out.append(meta | {"url": path.name})
    return sorted(out, key=lambda p: p["order"])


def project_rows(_):
    rows = ""
    for p in projects():
        facts = "".join(f"<div><dt>{t(n)}</dt><dd>{p[k]}</dd></div>" for k, n in (("status", "Докъде сме"), ("period", "Период"), ("partners", "Партньори")) if p.get(k))
        rows += (f'<li class="row"><img src="img/{p["img"]}" alt="" loading="lazy"><div><h2><a href="{p["url"]}">{p["name"]}</a></h2>'
                 f'<p>{p["short"]}</p><dl>{facts}</dl>{credit(p["url"][:-5])}</div></li>\n')
    return rows


def credit(name):
    """Авторът на корицата на проект, от полето „credit“ в неговия файл. Без полето не се показва нищо."""
    meta, _ = split(pages() / f"{name}.html")
    return f'<p class="cr">{meta["credit"].strip()}</p>' if meta.get("credit") else ""


def person_links(text):
    """„petkov, nachev“ става имена с връзка към страницата на екипа; друг текст остава същият."""
    ids = text.split(", ")
    if not all(i in PEOPLE for i in ids):
        return text
    return ", ".join(f'<a href="team.html#{i}">{person(PEOPLE[i])["name"]}</a>' for i in ids)


def facts(meta):
    rows = [("status", "Докъде сме"), ("period", "Период"), ("lead", "Ръководител"), ("team", "От LASER"), ("partners", "Партньори"), ("funding", "Финансиране")]
    return '<dl class="facts">' + "".join(f"<div><dt>{t(n)}</dt><dd>{person_links(meta[k])}</dd></div>" for k, n in rows if meta.get(k)) + "</dl>"


def pub_list(items):
    return '<ul class="pubs">' + "".join(
        f'<li><a href="https://doi.org/{p["doi"]}" lang="en">{html.escape(p["t"])}</a> <span>{p["v"]}, {p["y"]}</span></li>' for p in items) + "</ul>"


def pubs(m):
    return f"<h2>{t('Публикации')}</h2>\n" + pub_list([p for p in PUBS if m[1] in p["p"]])


def people(_):
    return "\n".join(f'<div><img src="img/{p["id"]}.jpg" alt="" loading="lazy"><h3><a href="team.html#{p["id"]}">{p["name"]}</a></h3>'
                     f'<p class="soft">{p["short"]}</p></div>' for p in map(person, TEAM))


def team(_):
    """Ръководителят (с „mail“ в team.json) е с контакти и публикации, другите с име, титла и ORCID."""
    out, rest = "", ""
    for p in map(person, TEAM):
        orcid = f'<a href="https://orcid.org/{p["orcid"]}" aria-label="{t("ORCID на {name}, {orcid}", name=p["name"], orcid=p["orcid"])}">{p["orcid"]}</a>'
        if not p.get("mail"):
            rest += (f'<div id="{p["id"]}"><img src="img/{p["id"]}.jpg" alt="" loading="lazy"><h2>{p["name"]}</h2>'
                     f'<p class="soft">{p["title"]}</p><p class="orcid">ORCID {orcid}</p></div>\n')
            continue
        tel = "+359" + re.sub(r"\D", "", p["phone"])[1:]
        rows = [("Имейл", f'<a href="mailto:{p["mail"]}">{p["mail"]}</a>'), ("Телефон", f'<a href="tel:{tel}">{p["phone"]}</a>'),
                ("Кабинет", p["room"]), ("ORCID", orcid)]
        works = [w for w in PUBS if p["id"] in w["a"]][:4]
        out += (f'<article class="who" id="{p["id"]}"><img src="img/{p["id"]}.jpg" alt="" loading="lazy">'
                f'<div><h2>{p["name"]}</h2><p class="d">{p["title"]}</p><p>{p["role"]}</p><dl>'
                + "".join(f"<div><dt>{t(a)}</dt><dd>{b}</dd></div>" for a, b in rows)
                + f'</dl></div><div><h3>{t("Последни публикации")}</h3>{pub_list(works)}<p><a href="https://orcid.org/{p["orcid"]}">{t("Всички в ORCID")}</a></p></div></article>\n')
    return f'{out}<div class="ppl">\n{rest}</div>'


def project_end(path):
    """Долу на всеки проект: новините по него и следващият проект."""
    items = projects()
    nxt = items[([p["url"] for p in items].index(path.name) + 1) % len(items)]
    mine = [p for p in posts() if p.get("project", "").startswith(path.name + "|")]
    near = "".join(f'<a href="{p["url"]}"><span class="d">{t("Новина, {when}", when=p["when"])}</span><b>{p["head"]}</b></a>' for p in mine)
    near += f'<a href="{nxt["url"]}"><span class="d">{t("Следващ проект")}</span><b>{nxt["name"]}</b></a>'
    return f'<section class="band next"><div class="in"><nav class="near" aria-label="{t("Още")}">{near}</nav></div></section>\n'


def redirect(link):
    """Старият адрес на страница, чието съдържание е преместено другаде."""
    return (f'<!DOCTYPE html>\n<html lang="{i18n.lang}"><head><meta charset="utf-8"><title>LASER Lab</title><meta name="robots" content="noindex">'
            f'<link rel="canonical" href="{home(i18n.lang)}{link.split("#")[0]}"><meta http-equiv="refresh" content="0;url={link}"></head>'
            f'<body><a href="{link}">{t("Страницата е преместена")}</a></body></html>\n')


def menu(name, kind):
    here = "news.html" if name.startswith("news") else "projects.html" if kind == "project" else name
    out = ""
    for url, label in MENU:
        cur = "" if url != here else ' aria-current="page"' if url == name else ' aria-current="true"'
        out += f'<li><a href="{url}"{cur}>{t(label)}</a></li>\n'
    return out


def home(lang):
    """Адресът на началната страница на езика. Българската е в корена на сайта."""
    return SITE + ("" if lang == "bg" else lang + "/")


def same(path):
    """Същата страница на другите езици: {език: файл}, само където я има."""
    return {l: path.name for l in LANGS if (pages(l) / path.name).exists()}


def languages(path):
    """Превключвателят горе. Ако страницата още не е преведена, води към „Новини“ или към началото на другия език."""
    out, there = "", same(path)
    root = "" if i18n.lang == "bg" else "../"
    for l, name in LANGS.items():
        file = there.get(l) or ("news.html" if path.name.startswith("news") else "index.html")
        cur = ' aria-current="true"' if l == i18n.lang else ""
        out += (f'<li><a href="{root}{"" if l == "bg" else l + "/"}{file}" lang="{l}" hreflang="{l}" title="{name}"{cur}>'
                f'<span aria-hidden="true">{l.upper()}</span><span class="vh">{name}</span></a></li>\n')
    return out


def version():
    """Отпечатък на static/: сменя адреса на стиловете и скриптовете, за да не остава старо в браузъра."""
    h = hashlib.sha1()
    for f in sorted((ROOT / "static").rglob("*")):
        if f.is_file():
            h.update(f.name.encode() + f.read_bytes())
    return h.hexdigest()[:8]


def nested(page):
    """Страниците в en/ и ru/ ползват общите файлове от горната папка."""
    files = r"(?<![\w/.])(?=(?:img|fonts)/|(?:logo|favicon)\.|style\.css|(?:lenis\.min|site|motion)\.js)"
    return re.sub(r"<(?:img|link|script|button)\b[^>]*>", lambda m: re.sub(files, "../", m[0]), page)


def article(path, meta, body):
    """Обвивката на една новина: дата, заглавие, път назад, свързан проект, съседни новини."""
    items = posts()
    i = [p["file"] for p in items].index(path.name)
    top = (f'<section id="top" class="dark" aria-label="{t("Начален екран")}">\n<div class="hero"><div class="in">'
           f'<a class="back" href="news.html">{t("Всички новини")}</a><h1>{meta["head"]}</h1><p>{meta["when"]}</p></div></div>\n</section>\n<!--nav-->\n')
    if body.startswith(("{{fig", '<div class="video-first"')):
        first, body = body.split("\n", 1)
        body = f'<section class="band lead"><div class="in full">{first}</div></section>\n{body}'
    end = ""
    if meta["project"]:
        url, name = meta["project"].split("|")
        end += f'<a class="btn" href="{url}">{t("Към проекта „{name}“", name=name)}</a>'
    near = ""
    for label, k in (("По-нова", i - 1), ("По-стара", i + 1)):
        if 0 <= k < len(items):
            near += f'<a href="{items[k]["url"]}"><span class="d">{t(label)}</span><b>{items[k]["head"]}</b></a>'
    return top + body + f'\n<section class="band next"><div class="in">{end}<nav class="near" aria-label="{t("Други новини")}">{near}</nav></div></section>\n'


def seo(path, meta):
    """Етикети за търсачките и за споделяне на връзка. „index: не“ скрива страницата от тях."""
    if meta.get("index") == "не":
        return '<meta name="robots" content="noindex">\n'
    file = "" if path.name == "index.html" else path.name
    url = home(i18n.lang) + file
    share = "share.jpg" if i18n.lang == "bg" else f"share-{i18n.lang}.jpg"
    tags = {"og:type": "article" if meta.get("kind") == "article" else "website", "og:site_name": "LASER Lab", "og:locale": i18n.LOCALE[i18n.lang], "og:url": url,
            "og:title": meta["title"], "og:description": meta["desc"],
            "og:image": SITE + "img/" + meta.get("image", share)}
    out = f'<link rel="canonical" href="{url}">\n'
    there = same(path)
    out += "".join(f'<link rel="alternate" hreflang="{l}" href="{home(l)}{file}">\n' for l in there)
    if "en" in there:  # за всички други езици
        out += f'<link rel="alternate" hreflang="x-default" href="{home("en")}{file}">\n'
    out += "".join(f'<meta property="{k}" content="{html.escape(v)}">\n' for k, v in tags.items())
    out += '<meta name="twitter:card" content="summary_large_image">\n'
    if path.name == "index.html":
        org = {"@context": "https://schema.org", "@type": "ResearchOrganization", "name": "LASER Lab",
               "alternateName": t("Лаборатория за земно и космическо радио"), "url": home(i18n.lang),
               "logo": SITE + "logo.svg", "email": "laserlab@tu-sofia.bg",
               "address": {"@type": "PostalAddress", "streetAddress": t("бул. „Св. Климент Охридски“ 8"),
                           "addressLocality": t("София"), "postalCode": "1756", "addressCountry": "BG"},
               "parentOrganization": {"@type": "CollegeOrUniversity", "name": t("Технически университет – София"),
                                      "url": "https://tu-sofia.bg/"}}
        out += f'<script type="application/ld+json">{json.dumps(org, ensure_ascii=False)}</script>\n'
    return out


def render(path, layout):
    meta, body = split(path)
    meta = {k: v.strip() for k, v in meta.items()}
    if meta.get("kind") == "article":
        body = article(path, meta, body)
    if meta.get("kind") == "project":
        body = body.replace("{{facts}}", facts(meta)) + project_end(path)
    for name, fn in (("projects", project_rows), ("people", people), ("team", team), ("charts", lambda _: charts(WEATHER, HISTORY)),
                     ("sun", lambda _: space.sun(SPACE)), ("space", lambda _: space.home(SPACE)), ("space7", lambda _: space.page(SPACE))):
        body = re.sub(r"\{\{%s\}\}" % name, fn, body)
    body = re.sub(r"\{\{pubs (\w+)\}\}", pubs, body)
    body = re.sub(r"\{\{news (\w+)\}\}", news, body)
    body = re.sub(r"\{\{credit (\w+)\}\}", lambda m: credit(m[1]), body)
    body = re.sub(r"\{\{years\}\}", years, body)
    body = re.sub(r"\{\{fig (.+?)\}\}", fig, body)
    body = re.sub(r"\{\{video (.+?)\}\}", video, body)
    body = re.sub(r"\{\{w (\w+) ?(\w*)\}\}", weather, body)
    front = path.name == "index.html"
    out = re.sub(r"\{\{t (.+?)\}\}", lambda m: t(m[1]), layout).replace("{{lang}}", i18n.lang)
    out = out.replace("{{languages}}", languages(path)).replace("{{title}}", meta["title"]).replace("{{desc}}", html.escape(meta["desc"]))
    out = out.replace("{{kind}}", "home" if front else "sub " + meta.get("kind", ""))
    out = out.replace("{{menu}}", menu(path.name, meta.get("kind")))
    out = out.replace("{{main}}", ("" if front else path.name) + "#main").replace("{{year}}", str(date.today().year))
    # 404 се отваря от произволен адрес, затова връзките в нея тръгват от началото на сайта
    out = out.replace("{{base}}", f'<base href="{home(i18n.lang)}">\n' if path.name == "404.html" else "")
    out = out.replace("{{seo}}", seo(path, meta))
    if path.name == "404.html" and i18n.lang == "bg":  # GitHub Pages показва тази 404 и за грешен адрес в en/ и ru/
        out = out.replace("<head>", '<head>\n<script>{const m=location.pathname.match(/\\/(en|ru)\\//);if(m)location.replace("' + SITE + '"+m[1]+"/404.html")}</script>', 1)
    if meta.get("kind") == "legal":
        out = out.replace(f'<li><a href="{path.name}"', f'<li><a aria-current="page" href="{path.name}"')
    top, rest = body.split("<!--nav-->") if "<!--nav-->" in body else ("", body)
    out = sharp(out.replace("{{top}}", top).replace("{{body}}", rest))
    return out if i18n.lang == "bg" else nested(out)


def main():
    shutil.rmtree(DIST, ignore_errors=True)
    shutil.copytree(ROOT / "static", DIST)
    layout = (ROOT / "src/layout.html").read_text(encoding="utf8")
    layout = re.sub(r'(style\.css|(?:lenis\.min|motion)\.js)"', rf'\1?v={version()}"', layout)
    urls = []
    for i18n.lang in LANGS:
        out = DIST if i18n.lang == "bg" else DIST / i18n.lang
        out.mkdir(exist_ok=True)
        for page in sorted(pages().glob("*.html")):
            head = split(page)[0]
            link = head.get("link")
            (out / page.name).write_text(redirect(link.strip()) if link else render(page, layout), encoding="utf8")
            if not link and head.get("index", "").strip() != "не":
                urls.append(home(i18n.lang) + page.name.replace("index.html", ""))
        print(i18n.lang, len(list(out.glob("*.html"))))
    shutil.copy(ROOT / "data/history.json", DIST)
    shutil.copy(ROOT / "data/weather.json", DIST)
    shutil.copy(ROOT / "data/space.json", DIST)
    (DIST / "sitemap.xml").write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "".join(f"<url><loc>{u}</loc></url>\n" for u in urls) + "</urlset>\n", encoding="utf8")
    (DIST / "robots.txt").write_text(f"User-agent: *\nAllow: /\nSitemap: {SITE}sitemap.xml\n", encoding="utf8")


if __name__ == "__main__":
    main()
