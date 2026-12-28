"""Взима последните измервания на метеостанцията и ги записва в data/weather.json.

Таблото в Grafana не позволява нито вграждане, нито заявки от чужд сайт,
затова данните се теглят тук, при изграждането на сайта.
"""
import json
import urllib.request
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

URL = ("https://lasertusofia.grafana.net/api/public/dashboards/"
       "f587ae50ac0441b2a194ee7aa731daaa/panels/%d/query")
PANELS = {"temp": 1, "press": 2, "hum": 3, "wind": 4, "rain": 5}
BODY = json.dumps({"intervalMs": 60000, "maxDataPoints": 1500,
                   "timeRange": {"from": "now-24h", "to": "now", "timezone": "browser"}}).encode()


def fetch(panel):
    req = urllib.request.Request(URL % panel, BODY, {"content-type": "application/json"})
    with urllib.request.urlopen(req, timeout=30) as r:
        frame = next(iter(json.load(r)["results"].values()))["frames"][0]
    return [v for v in frame["data"]["values"][0] if v is not None]


def read(panel):
    # Базата понякога връща редовете разбъркани по блокове и последният не е най-новият.
    # Затова питаме няколко пъти и взимаме най-честата последна стойност.
    runs = [fetch(panel) for _ in range(7)]
    now = Counter(r[-1] for r in runs).most_common(1)[0][0]
    return {"now": now, "min": min(runs[-1]), "max": max(runs[-1])}


def main():
    with ThreadPoolExecutor(5) as pool:
        data = dict(zip(PANELS, pool.map(read, PANELS.values())))
    data["time"] = datetime.now(ZoneInfo("Europe/Sofia")).strftime("%d.%m.%Y, %H:%M")
    out = Path(__file__).parent.parent / "data" / "weather.json"
    out.parent.mkdir(exist_ok=True)
    out.write_text(json.dumps(data, indent=1), encoding="utf8")
    print(data)


if __name__ == "__main__":
    main()
