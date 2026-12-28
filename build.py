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
from pathlib import Path

ROOT = Path(__file__).parent
DIST = ROOT / "dist"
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


def render(path, layout):
    head, body = path.read_text(encoding="utf8").split("\n\n", 1)
    meta = dict(line.split(": ", 1) for line in head.splitlines())
    body = re.sub(r"\{\{fig (.+?)\}\}", fig, body)
    body = re.sub(r"\{\{video (.+?)\}\}", video, body)
    body = re.sub(r"\{\{w (\w+) ?(\w*)\}\}", weather, body)
    home = path.name == "index.html"
    out = layout.replace("{{title}}", meta["title"]).replace("{{desc}}", html.escape(meta["desc"]))
    out = out.replace("{{home}}", "" if home else "index.html")
    out = out.replace("{{kind}}", "home" if home else "sub")
    top, rest = body.split("<!--nav-->") if "<!--nav-->" in body else ("", body)
    return out.replace("{{top}}", top).replace("{{body}}", rest)


def main():
    shutil.rmtree(DIST, ignore_errors=True)
    shutil.copytree(ROOT / "static", DIST)
    layout = (ROOT / "src/layout.html").read_text(encoding="utf8")
    for page in sorted((ROOT / "src/bg").glob("*.html")):
        (DIST / page.name).write_text(render(page, layout), encoding="utf8")
        print(page.name)


if __name__ == "__main__":
    main()
