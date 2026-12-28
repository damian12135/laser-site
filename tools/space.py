"""Взима космическото време от NOAA (Space Weather Prediction Center) и го записва в data/space.json.

Ако някоя заявка се провали, остава последното успешно теглене, което се пази на самия сайт.
Колко старо може да е, решава build.py: сгрешени или стари данни не се показват като сегашни.
"""
import json
import os
import re
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).parent.parent
NOAA = "https://services.swpc.noaa.gov/"


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "laser-site"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def utc(s):
    return s.replace(" ", "T").split(".")[0].rstrip("Z") + "+00:00"


def kp():
    rows = get(NOAA + "products/noaa-planetary-k-index.json")
    if isinstance(rows[0], list):  # по-стар вид: първият ред са имената на колоните
        rows = [dict(zip(rows[0], r)) for r in rows[1:]]
    return [{"t": utc(r["time_tag"]), "v": float(r["Kp"])} for r in rows][-56:]


def flares():
    rows = get(NOAA + "json/goes/primary/xray-flares-7-day.json")
    return [{"t": utc(r["max_time"]), "c": r["max_class"]} for r in rows
            if r.get("max_time") and re.match(r"[ABCMX]\d", r.get("max_class") or "")]


def scales():
    now = get(NOAA + "products/noaa-scales.json")["0"]
    return {k: int(now[k]["Scale"]) for k in "RS"}


def last(site):
    """Предишното теглене: от сайта, а на компютъра от data/."""
    try:
        if os.environ.get("GITHUB_ACTIONS"):
            return get(site + "space.json")
        return json.loads((ROOT / "data/space.json").read_text(encoding="utf8"))
    except Exception as e:
        print("няма предишни данни:", e)
        return {}


def main():
    site = next(line.split('"')[1] for line in (ROOT / "build.py").read_text(encoding="utf8").splitlines() if line.startswith("SITE = "))
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    parts = {"kp": kp, "flares": flares, "scales": scales}
    data, failed = {}, []
    with ThreadPoolExecutor(3) as pool:
        for name, job in {n: pool.submit(f) for n, f in parts.items()}.items():
            try:
                data[name] = {"got": now, "data": job.result()}
            except Exception as e:  # сайтът се публикува и без NOAA
                print("NOAA не отговори за", name, "-", e)
                failed.append(name)
    if failed:
        old = last(site)
        data |= {n: old[n] for n in failed if n in old}
    (ROOT / "data").mkdir(exist_ok=True)
    (ROOT / "data/space.json").write_text(json.dumps(data), encoding="utf8")
    print({n: (d["got"], str(d["data"][-1] if isinstance(d["data"], list) and d["data"] else d["data"])) for n, d in data.items()})


if __name__ == "__main__":
    main()
