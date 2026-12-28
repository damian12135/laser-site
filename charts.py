"""Графиките на страница „Метеостанция“: линии в SVG, без външни библиотеки.

Стойностите за посочване с мишка са в data-v и data-t, рисува ги static/site.js.
"""
import json
import math
from datetime import datetime, timedelta

ROWS = [("temp", "Температура", "°C", 1), ("wind", "Вятър", "m/s", 1), ("hum", "Влажност", "%", 0),
        ("press", "Атмосферно налягане", "hPa", 0), ("rain", "Валеж", "mm/h", 1)]
PEAK = ("wind", "rain")  # при тях се показва най-голямата стойност, при другите средната
DAYS = ["пн", "вт", "ср", "чт", "пт", "сб", "нд"]


def num(v, d=1):
    return f"{v:.{d}f}".replace(".", ",").replace("-", "−")


def scale(vals, key):
    """Кръгли деления за оста: 3 до 6 на брой."""
    lo, hi = min(vals), max(vals)
    if key in PEAK:
        lo = 0
    span = max(hi - lo, {"temp": 4, "hum": 10, "press": 4, "wind": 2, "rain": 1}[key])
    raw = span / 4
    p = 10 ** math.floor(math.log10(raw))
    step = next(p * k for k in (1, 2, 5, 10) if p * k >= raw)
    a = math.floor(lo / step) * step
    b = math.ceil(max(hi, lo + span * .6) / step) * step
    if key == "hum":
        b = min(b, 100)
    return a, b, [a + step * i for i in range(round((b - a) / step) + 1)], step


def plot(key, name, unit, dec, times, vals, start, end, ticks, stamp, cls, label):
    known = [v for v in vals if v is not None]
    a, b, ys, step = scale(known, key)
    total = (end - start).total_seconds()
    xy = [None if v is None else ((t - start).total_seconds() / total * 100, 100 - (v - a) / (b - a) * 100) for t, v in zip(times, vals)]
    path, pen = "", "M"
    for p in xy:
        if p is None:
            pen = "M"
            continue
        path += f"{pen}{p[0]:.2f} {p[1]:.2f}"
        pen = "L"
    yd = 0 if step >= 1 else 1
    grid = "".join(f'<span class="y" style="top:{100 - (y - a) / (b - a) * 100:.2f}%">{num(y, yd)}</span>' for y in ys)
    xs = "".join(f'<span class="x" style="left:{(t - start).total_seconds() / total * 100:.2f}%">{s}</span>' for t, s in ticks)
    data = json.dumps([[round(p[0], 2), round(p[1], 2), f"{num(v, dec)} {unit}", stamp(t)] for p, t, v in zip(xy, times, vals) if p], ensure_ascii=False)
    last = next(p for p in reversed(xy) if p)
    text = f"{name}, {label}: от {num(min(known), dec)} до {num(max(known), dec)} {unit}. Със стрелките наляво и надясно се четат отделните стойности."
    return (f'<div class="plot {cls}" tabindex="0" role="application" aria-roledescription="графика" aria-label="{text}" data-v=\'{data}\'>{grid}{xs}'
            f'<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="{path}"/></svg>'
            f'<i class="end" style="left:{last[0]:.2f}%;top:{last[1]:.2f}%"></i></div>')


def charts(weather, history):
    now = datetime.fromisoformat(weather["iso"])
    day0 = now - timedelta(hours=24)
    week0 = now - timedelta(days=7)
    first = day0.replace(minute=0, second=0, microsecond=0) + timedelta(hours=1)
    first += timedelta(hours=-first.hour % 6)
    t24 = [(first + timedelta(hours=6 * i), (first + timedelta(hours=6 * i)).strftime("%H:%M")) for i in range(4)]
    mid = week0.replace(hour=0, minute=0, second=0, microsecond=0) + timedelta(days=1)
    t7 = [(d, f"{DAYS[d.weekday()]} {d.day}") for d in (mid + timedelta(days=i) for i in range(7)) if d < now - timedelta(hours=10)]
    hours = [h for h in history["hours"] if datetime.fromisoformat(h["t"]) >= week0]
    ht = [datetime.fromisoformat(h["t"]) + timedelta(minutes=30) for h in hours]
    out = ('<div class="years range" role="group" aria-label="Период"><button type="button" aria-pressed="true" data-range="r24">24 часа</button>'
           '<button type="button" aria-pressed="false" data-range="r7">7 дни</button></div>\n<div class="charts">\n')
    for key, name, unit, dec in ROWS:
        s = weather[key]["day"]
        width = timedelta(hours=24) / len(s)
        times = [day0 + width * (i + .5) for i in range(len(s))]
        out += (f'<section class="chart"><h2>{name}</h2><p class="big">{num(weather[key]["now"])} <small>{unit}</small></p>'
                + plot(key, name, unit, dec, times, s, day0, now, t24, lambda t: t.strftime("%H:%M"), "r24", "последните 24 часа")
                + plot(key, name, unit, dec, ht, [h[key] for h in hours], week0, now, t7,
                       lambda t: f"{DAYS[t.weekday()]} {t.day:02}.{t.month:02}, {t.hour:02} ч.", "r7", "последните 7 дни") + "</section>\n")
    head = "".join(f"<th scope=\"col\">{n}, {u}</th>" for _, n, u, _ in ROWS)
    rows = "".join(f'<tr><th scope="row">{t.day:02}.{t.month:02}, {t.hour:02} ч.</th>' + "".join(f"<td>{num(h[k], d)}</td>" for k, _, _, d in ROWS) + "</tr>"
                   for h, t in reversed(list(zip(hours, ht))))
    return out + (f'</div>\n<details><summary>Всички стойности по часове</summary><div class="tbl" tabindex="0" role="region" aria-label="Таблица по часове"><table>'
                  f'<thead><tr><th scope="col">Час</th>{head}</tr></thead><tbody>{rows}</tbody></table></div></details>')
