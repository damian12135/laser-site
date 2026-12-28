"""Взима измерванията на метеостанцията и ги записва в data/.

  weather.json   последни стойности и редове за графиките за 24 часа
  history.json   средни стойности по часове, натрупани от всички досегашни пускания

Таблото в Grafana не позволява нито вграждане, нито заявки от чужд сайт,
затова данните се теглят тук, при изграждането на сайта. То дава само последните
24 часа, минута по минута и без час, затова часът се смята назад от момента на теглене.
По-старите часове се взимат от history.json на самия сайт.
Ако Grafana не отговори, остава предишното теглене от сайта, с неговия час на обновяване.
"""
import json
import os
import time
import urllib.error
import urllib.request
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).parent.parent
URL = ("https://lasertusofia.grafana.net/api/public/dashboards/"
       "f587ae50ac0441b2a194ee7aa731daaa/panels/%d/query")
PANELS = {"temp": 1, "press": 2, "hum": 3, "wind": 4, "rain": 5}
PEAK = ("wind", "rain")  # тук е важна най-голямата стойност, при другите средната
KEEP = 24 * 60  # часа история
BODY = json.dumps({"intervalMs": 60000, "maxDataPoints": 1500,
                   "timeRange": {"from": "now-24h", "to": "now", "timezone": "browser"}}).encode()


def fetch(panel):
    req = urllib.request.Request(URL % panel, BODY, {"content-type": "application/json"})
    for left in (2, 1, 0):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                frame = next(iter(json.load(r)["results"].values()))["frames"][0]
            break
        except OSError:  # тук влизат и прекъсване, и изтекло време
            if not left:
                raise
            time.sleep(5)
    return tuple(v for v in frame["data"]["values"][0] if v is not None)


def pack(key, vals):
    return round(max(vals) if key in PEAK else sum(vals) / len(vals), 2) if vals else None


def read(key):
    # Базата понякога връща редовете разбъркани по блокове и последният не е най-новият.
    # Затова питаме няколко пъти, взимаме най-честата последна стойност и реда,
    # който завършва с нея и скача най-малко между съседни минути.
    runs = [fetch(PANELS[key]) for _ in range(7)]
    now = Counter(r[-1] for r in runs).most_common(1)[0][0]
    row = min((r for r in runs if r[-1] == now), key=lambda r: sum(abs(a - b) for a, b in zip(r, r[1:])))
    n = len(row)
    day = [pack(key, row[n * i // 144:n * (i + 1) // 144]) for i in range(144)]
    return {"now": now, "min": min(row), "max": max(row), "day": day}, row


def past(site):
    if not os.environ.get("GITHUB_ACTIONS"):
        old = ROOT / "data/history.json"
        return json.loads(old.read_text(encoding="utf8"))["hours"] if old.exists() else []
    try:
        with urllib.request.urlopen(site + "history.json", timeout=30) as r:
            return json.load(r)["hours"]
    except urllib.error.HTTPError as e:
        if e.code == 404:  # първо пускане; при друга грешка спираме, за да не изтрием историята
            return []
        raise


def hourly(rows, now):
    """Пълните часове от последното денонощие."""
    out = {}
    for key, row in rows.items():
        bins = {}
        for i, v in enumerate(reversed(row)):
            bins.setdefault((now - timedelta(minutes=i)).replace(minute=0, second=0, microsecond=0), []).append(v)
        for t, vals in bins.items():
            if len(vals) >= 55:
                out.setdefault(t.isoformat(), {})[key] = pack(key, vals)
    return [{"t": t, **v} for t, v in out.items() if len(v) == len(rows)]


def last(site):
    """Предишното теглене от сайта. Ако и то липсва, спираме, за да не публикуваме празни данни."""
    for name in ("weather.json", "history.json"):
        with urllib.request.urlopen(site + name, timeout=30) as r:
            data = json.load(r)
        (ROOT / "data").mkdir(exist_ok=True)
        (ROOT / "data" / name).write_text(json.dumps(data), encoding="utf8")


def main():
    site = next(line.split('"')[1] for line in (ROOT / "build.py").read_text(encoding="utf8").splitlines() if line.startswith("SITE = "))
    now = datetime.now(ZoneInfo("Europe/Sofia"))
    with ThreadPoolExecutor(5) as pool:
        try:
            got = dict(zip(PANELS, pool.map(read, PANELS)))
        except (OSError, LookupError, ValueError) as e:
            print("Grafana не отговаря, остава предишното теглене:", e)
            return last(site)
    data = {k: v[0] for k, v in got.items()}
    data |= {"time": now.strftime("%d.%m.%Y, %H:%M"), "iso": now.isoformat()}
    hours = {h["t"]: h for h in hourly({k: v[1] for k, v in got.items()}, now)}
    hours |= {h["t"]: h for h in past(site)}  # записаното вече не се променя
    keep = sorted(hours.values(), key=lambda h: datetime.fromisoformat(h["t"]))[-KEEP:]
    out = ROOT / "data"
    out.mkdir(exist_ok=True)
    (out / "weather.json").write_text(json.dumps(data), encoding="utf8")
    (out / "history.json").write_text(json.dumps({"hours": keep}), encoding="utf8")
    print({k: v["now"] for k, v in data.items() if isinstance(v, dict)}, data["time"], "часове:", len(keep))


if __name__ == "__main__":
    main()
