"""Блокът „Космическо време“ в началната и подробният раздел в страница „Метеостанция“."""
import json
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from charts import DAYS, num

SOFIA = ZoneInfo("Europe/Sofia")
OLD = timedelta(hours=6)  # по-стари данни не се показват като сегашни
LEVEL = ["няма", "слаби", "умерени", "силни", "много силни", "изключително силни"]
STORM = {5: "Слаба геомагнитна буря (G1)", 6: "Умерена геомагнитна буря (G2)", 7: "Силна геомагнитна буря (G3)",
         8: "Много силна геомагнитна буря (G4)", 9: "Изключително силна геомагнитна буря (G5)"}
SOURCE = '<a href="https://www.swpc.noaa.gov/">NOAA Space Weather Prediction Center</a>'
NONE = f'<p class="nodata">Данните за космическото време в момента не са достъпни. Ще се появят при следващото обновяване. Източник: {SOURCE}.</p>'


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
    return STORM[k] if k >= 5 else "Магнитното поле е неспокойно" if k == 4 else "Магнитното поле е спокойно"


def power(c):
    return "ABCMX".index(c[0]), float(c[1:])


def flare(c):
    return c.replace(".", ",")


def rows(space):
    out = []
    fl = fresh(space, "flares")
    if fl is not None:
        day = [f for f in fl if datetime.now(timezone.utc) - datetime.fromisoformat(f["t"]) < timedelta(hours=24)]
        top = max(day, key=lambda f: power(f["c"]), default=None)
        out.append(("Слънчево изригване", "най-силното за 24 часа" + (f", в {local(top['t']):%H:%M} ч." if top else ""), "клас " + flare(top["c"]) if top else "няма"))
    sc = fresh(space, "scales")
    if sc:
        for k, name, note in (("R", "Радиосмущения", "на къси вълни, след изригване"), ("S", "Протонни бури", "поток частици от Слънцето")):
            out.append((name, note, LEVEL[sc[k]] + (f" ({k}{sc[k]})" if sc[k] else "")))
    return "<dl>" + "".join(f"<div><dt>{a}<small>{b}</small></dt><dd>{c}</dd></div>" for a, b, c in out) + "</dl>" if out else ""


def updated(space):
    return f"{max(local(p['got']) for p in space.values()):%d.%m.%Y, %H:%M}"


def home(space):
    kp = index(space)
    if not kp:
        return NONE + rows(space)
    top = max(6, max(k["v"] for k in kp[-8:]))
    bars = "".join(f'<li><b>{num(k["v"])}</b><i style="height:{max(k["v"], .15) / top * 88:.1f}%"></i><span>{local(k["t"]):%H} ч.</span></li>' for k in kp[-8:])
    return (f'<div class="kp"><div><p class="t"><small>Kp</small>{num(kp[-1]["v"])}</p><p class="say">{state(kp[-1]["v"])}</p></div>'
            f'<div><ol class="bars" aria-label="Kp за последните 24 часа, през 3 часа">{bars}</ol></div></div>\n{rows(space)}\n'
            f'<p class="note soft">Kp показва колко е смутено магнитното поле на Земята, от 0 до 9. От 5 нагоре е геомагнитна буря. Източник: {SOURCE}. Последно обновяване: {updated(space)}.</p>')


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
            data.append([round(x + w / 2, 2), round(100 - h, 2), "Kp " + num(k["v"]), f"{DAYS[t.weekday()]} {t:%d.%m, %H}–{t + timedelta(hours=3):%H} ч."])
        grid = "".join(f'<span class="y" style="top:{100 - y / 9 * 100:.2f}%">{y}</span>' for y in (0, 3, 6, 9))
        day = local(kp[0]["t"]).replace(hour=0) + timedelta(days=1)
        ticks = ""
        while at(day) < 96:
            ticks += f'<span class="x" style="left:{at(day):.2f}%">{DAYS[day.weekday()]} {day.day}</span>'
            day += timedelta(days=1)
        vals = [k["v"] for k in kp]
        label = f"Kp за последните 7 дни: от {num(min(vals))} до {num(max(vals))}. Със стрелките наляво и надясно се четат отделните стойности."
        out += (f'<section class="chart"><h3>Геомагнитна активност</h3><p class="big"><small>Kp</small> {num(kp[-1]["v"])}</p><p>{state(kp[-1]["v"])}</p>'
                f'<div class="plot kpw" tabindex="0" role="application" aria-roledescription="графика" aria-label="{label}" data-v=\'{json.dumps(data, ensure_ascii=False)}\'>'
                f'{grid}{ticks}{bars}<span class="limit" style="top:{100 - 5 / 9 * 100:.2f}%">буря, Kp 5</span></div></section>\n')
    if fl is not None:
        top = sorted(fl, key=lambda f: power(f["c"]), reverse=True)[:6]
        body = "".join(f'<tr><th scope="row">{flare(f["c"])}</th><td>{DAYS[local(f["t"]).weekday()]} {local(f["t"]):%d.%m, %H:%M} ч.</td></tr>' for f in top)
        table = f'<table><thead><tr><th scope="col">Клас</th><th scope="col">Най-силно в</th></tr></thead><tbody>{body}</tbody></table>' if top else "<p>Няма регистрирани изригвания.</p>"
        out += (f'<section class="chart"><h3>Най-силните изригвания за 7 дни</h3><div class="tbl">{table}</div>'
                "<p class=\"soft\">Класовете са A, B, C, M и X. Всеки следващ е 10 пъти по-силен от предишния. M и X могат да прекъснат радиовръзките на къси вълни.</p></section>\n")
    if not out:
        return NONE
    return f'<div class="charts sun">\n{out}</div>\n<p class="note soft">Източник: {SOURCE}. Последно обновяване: {updated(space)}. Часовете са в българско време.</p>'
