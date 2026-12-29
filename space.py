"""Блокът „Космическо време“ в началната и подробният раздел в страница „Метеостанция“."""
import json
import math
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from charts import num
from i18n import clock, day as date, dec, full, hour, span, t as tr, weekday

SOFIA = ZoneInfo("Europe/Sofia")
OLD = timedelta(hours=6)  # по-стари данни не се показват като сегашни
LEVEL = ["няма", "слаби", "умерени", "силни", "много силни", "изключително силни"]
STORM = {5: "Слаба геомагнитна буря (G1)", 6: "Умерена геомагнитна буря (G2)", 7: "Силна геомагнитна буря (G3)",
         8: "Много силна геомагнитна буря (G4)", 9: "Изключително силна геомагнитна буря (G5)"}
SOURCE = '<a href="https://www.swpc.noaa.gov/">NOAA Space Weather Prediction Center</a>'


def none():
    return '<p class="nodata">' + tr("Данните за космическото време в момента не са достъпни. Ще се появят при следващото обновяване. Източник: {src}.", src=SOURCE) + "</p>"


def local(t):
    return datetime.fromisoformat(t).astimezone(SOFIA)


def fresh(space, name):
    part = space.get(name)
    if part and datetime.now(timezone.utc) - datetime.fromisoformat(part["got"]) < OLD:
        return part["data"]


def index(space):
    """Редът с Kp, ако последният му тричасов период е скорошен."""
    kp = fresh(space, "kp")
    if kp and datetime.now(timezone.utc) - datetime.fromisoformat(kp[-1]["t"]) < OLD + timedelta(hours=3):
        return kp


def state(v):
    k = round(v)
    return tr(STORM[k] if k >= 5 else "Магнитното поле е неспокойно" if k == 4 else "Магнитното поле е спокойно")


def power(c):
    return "ABCMX".index(c[0]), float(c[1:])


def flare(c):
    return dec(c)


def day(space):
    """Изригванията от последните 24 часа или None, ако няма скорошни данни."""
    fl = fresh(space, "flares")
    if fl is not None:
        return [f for f in fl if datetime.now(timezone.utc) - datetime.fromisoformat(f["t"]) < timedelta(hours=24)]


def sun(space):
    """Слънцето: най-силното изригване за 24 часа. То и броят им задават колко е бурна сцената в sun.js."""
    fl, sc = day(space), fresh(space, "scales")
    if fl is None:
        now = f'<p class="say">{tr("Данните за изригванията в момента не са достъпни.")}</p>'
        how = tr("Няма данни, затова Слънцето е показано спокойно.")
    elif not fl:
        now = f'<p class="t">{tr("Спокойно")}</p><p class="say">{tr("Няма изригвания за последните 24 часа")}</p>'
        how = tr("Става по-бурно, когато NOAA засече изригвания.")
    else:
        top = max(fl, key=lambda f: power(f["c"]))
        now = f'<p class="t">{flare(top["c"])}</p><p class="say">{tr("Клас на най-силното изригване за 24 часа, в {at}", at=clock(local(top["t"])))}</p>'
        arcs = ("Дъгата е изригването за 24 часа, мястото ѝ е условно." if len(fl) == 1 else
                "Дъгите са изригванията за 24 часа ({n}), местата им са условни." if len(fl) <= 14 else
                "Дъгите са най-силните 14 от изригванията за 24 часа ({n}), местата им са условни.")
        how = tr("Колко е бурно, зависи от най-силното изригване.") + " " + tr(arcs, n=len(fl))
    rows = ""
    if sc:
        for k, name, note in (("R", "Радиосмущения", "на къси вълни, след изригване"), ("S", "Протонни бури", "поток частици от Слънцето")):
            rows += f"<div><dt>{tr(name)}<small>{tr(note)}</small></dt><dd>{tr(LEVEL[sc[k]])}{f' ({k}{sc[k]})' if sc[k] else ''}</dd></div>"
    data = json.dumps(sorted(((round(power(f["c"])[0] + math.log10(max(power(f["c"])[1], 1)), 2)) for f in fl or []), reverse=True)[:14])
    not_photo = tr("Визуализация, не е снимка.")
    return (f'<div class="now" data-flares="{data}"><p class="eye">{tr("Слънцето")}</p>{now}{f"<dl>{rows}</dl>" if rows else ""}</div>\n'
            f'<p class="tag"><span class="if-live">{not_photo} {how}</span><span class="if-still">{not_photo}</span></p>')


def updated(space):
    last = max(local(p["got"]) for p in space.values())
    return tr("Източник: {src}. Последно обновяване: {at}.", src=SOURCE, at=f"{full(last)}, {last:%H:%M}")


def home(space):
    kp = index(space)
    if not kp:
        return none()
    top = max(6, max(k["v"] for k in kp[-8:]))
    bars = "".join(f'<li><b>{num(k["v"])}</b><i style="height:{max(k["v"], .15) / top * 88:.1f}%"></i><span>{hour(local(k["t"]))}</span></li>' for k in kp[-8:])
    return (f'<div class="kp"><div><p class="eye">{tr("Земята")}</p><p class="t"><small>Kp</small>{num(kp[-1]["v"])}</p><p class="say">{state(kp[-1]["v"])}</p></div>'
            f'<div><ol class="bars" aria-label="{tr("Kp за последните 24 часа, през 3 часа")}">{bars}</ol></div></div>\n'
            f'<p class="note soft">{tr("Kp показва колко е смутено магнитното поле на Земята, от 0 до 9. От 5 нагоре е геомагнитна буря.")} {updated(space)}</p>')


def page(space):
    kp, fl = index(space), fresh(space, "flares")
    out = ""
    if kp:
        start = datetime.fromisoformat(kp[0]["t"])
        total = (datetime.fromisoformat(kp[-1]["t"]) - start).total_seconds() + 3 * 3600
        at = lambda t: (t - start).total_seconds() / total * 100
        w = 3 * 3600 / total * 100
        data, bars = [], ""
        for k in kp:
            t = local(k["t"])
            x, h = at(t), k["v"] / 9 * 100
            bars += f'<u style="left:{x:.2f}%;width:calc({w:.2f}% - 2px);height:{max(h, 1):.1f}%"></u>'
            data.append([round(x + w / 2, 2), round(100 - h, 2), "Kp " + num(k["v"]), span(t, 3)])
        grid = "".join(f'<span class="y" style="top:{100 - y / 9 * 100:.2f}%">{y}</span>' for y in (0, 3, 6, 9))
        day = local(kp[0]["t"]).replace(hour=0) + timedelta(days=1)
        ticks = ""
        while at(day) < 96:
            ticks += f'<span class="x" style="left:{at(day):.2f}%">{weekday(day)} {day.day}</span>'
            day += timedelta(days=1)
        vals = [k["v"] for k in kp]
        label = tr("{what}: от {a} до {b}. Със стрелките наляво и надясно се четат отделните стойности.", what=tr("Kp за последните 7 дни"), a=num(min(vals)), b=num(max(vals)))
        out += (f'<section class="chart"><h3>{tr("Геомагнитна активност")}</h3><p class="big"><small>Kp</small> {num(kp[-1]["v"])}</p><p>{state(kp[-1]["v"])}</p>'
                f'<div class="plot kpw" tabindex="0" role="application" aria-roledescription="{tr("графика")}" aria-label="{label}" data-v=\'{json.dumps(data, ensure_ascii=False)}\'>'
                f'{grid}{ticks}{bars}<span class="limit" style="top:{100 - 5 / 9 * 100:.2f}%">{tr("буря, Kp 5")}</span></div></section>\n')
    if fl is not None:
        top = sorted(fl, key=lambda f: power(f["c"]), reverse=True)[:6]
        body = "".join(f'<tr><th scope="row">{flare(f["c"])}</th><td>{weekday(local(f["t"]))} {date(local(f["t"]))}, {clock(local(f["t"]))}</td></tr>' for f in top)
        table = f'<table><thead><tr><th scope="col">{tr("Клас")}</th><th scope="col">{tr("Най-силно в")}</th></tr></thead><tbody>{body}</tbody></table>' if top else f"<p>{tr('Няма регистрирани изригвания.')}</p>"
        out += (f'<section class="chart"><h3>{tr("Най-силните изригвания за 7 дни")}</h3><div class="tbl">{table}</div>'
                '<p class="soft">' + tr("Класовете са A, B, C, M и X. Всеки следващ е 10 пъти по-силен от предишния. M и X могат да прекъснат радиовръзките на къси вълни.") + "</p></section>\n")
    if not out:
        return none()
    return f'<div class="charts sun">\n{out}</div>\n<p class="note soft">{updated(space)} {tr("Часовете са в българско време.")}</p>'
