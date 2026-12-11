#!/usr/bin/env python3
"""Borsa Istanbul daily scan with the day-trader-skill rules.

The skill's tools assume NYSE (hours, '.'->'-' tickers, SEC), so this script
fetches Yahoo bars for SYMBOL.IS itself and reuses the scanner's own
find_setups / rsi. Per stock: daily setups, trend vs MA20/50/200, momentum,
today's 15-minute opening-range (10:00-10:15 Istanbul) breakout, and how that
same ORB rule (stop = range midpoint, target = 2R, flat at the close) did over
the last ~60 sessions.

Usage: python3 trader-daily/bist_scan.py [--symbols A,B,...] [--json]
Standard library only. Not financial advice.
"""
import argparse, datetime as dt, importlib.util, json, os, sys, time, urllib.request
from zoneinfo import ZoneInfo

HERE = os.path.dirname(os.path.abspath(__file__))
SCAN = os.path.join(HERE, "..", ".claude", "skills", "trader-scanner", "scan.py")
spec = importlib.util.spec_from_file_location("scan", SCAN)
scan = importlib.util.module_from_spec(spec); spec.loader.exec_module(scan)

IST = ZoneInfo("Europe/Istanbul")
OPEN, OR_END, LAST_ENTRY, CLOSE = dt.time(10, 0), dt.time(10, 15), dt.time(17, 0), dt.time(18, 0)
# BIST30 as known at the end of 2026; borsaistanbul.com is not reachable from the
# cloud sandbox, so check the current list there and edit this when it changes.
BIST30 = ("AEFES AKBNK ALARK ASELS ASTOR BIMAS CCOLA EKGYO ENKAI EREGL FROTO GARAN GUBRF "
          "HEKTS ISCTR KCHOL KONTR KRDMD MGROS OYAKC PETKM PGSUS SAHOL SASA SISE SOKM TAVHL "
          "TCELL THYAO TOASO TTKOM TUPRS ULKER YKBNK").split()
UA = "Mozilla/5.0 (compatible; day-trader-skill/2.0)"


def fetch(sym, rng, iv):
    url = f"https://query2.finance.yahoo.com/v8/finance/chart/{sym}.IS?range={rng}&interval={iv}"
    for attempt in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=30) as r:
                res = json.load(r)["chart"]["result"][0]
            q = res["indicators"]["quote"][0]
            rows = [(dt.datetime.fromtimestamp(t, IST), o, h, l, c, v) for t, o, h, l, c, v in
                    zip(res["timestamp"], q["open"], q["high"], q["low"], q["close"], q["volume"])
                    if c is not None and h is not None]
            return res["meta"], rows
        except Exception as e:  # noqa: BLE001 - report and retry
            err = e; time.sleep(1 + attempt)
    raise RuntimeError(f"{sym}: {err}")


def orb_day(bars):
    """Today's/one session's ORB: (or_hi, or_lo, entry_index or None)."""
    o = [r for r in bars if OPEN <= r[0].time() < OR_END]
    if len(o) < 2:
        return None
    hi, lo = max(r[2] for r in o), min(r[3] for r in o)
    i = next((k for k, r in enumerate(bars) if OR_END <= r[0].time() < LAST_ENTRY and r[4] > hi), None)
    return hi, lo, i


def orb_history(m, today):
    days = sorted({r[0].date() for r in m if r[0].date() < today})
    fired = tg = st = 0; R = 0.0
    for day in days:
        b = [r for r in m if r[0].date() == day]
        x = orb_day(b)
        if not x or x[2] is None:
            continue
        hi, lo, i = x; e = b[i][4]; s = (hi + lo) / 2; risk = e - s
        if risk <= 0:
            continue
        fired += 1; t = e + 2 * risk; res = None
        for r in b[i + 1:]:
            if r[3] <= s: res = -1.0; st += 1; break
            if r[2] >= t: res = 2.0; tg += 1; break
        R += res if res is not None else (b[-1][4] - e) / risk
    return {"sessions": len(days), "fired": fired, "target": tg, "stop": st, "avg_R": round(R / fired, 3) if fired else None}


def analyse(sym):
    meta, d = fetch(sym, "1y", "1d")
    _, m = fetch(sym, "60d", "5m")
    now = dt.datetime.fromtimestamp(meta["regularMarketTime"], IST)
    # Yahoo sometimes leaves a recent daily close empty (fetch() drops it): rebuild
    # missing sessions from the 5-minute bars so returns are not measured off a stale close.
    have = {r[0].date() for r in d}
    for day in sorted({r[0].date() for r in m} - have):
        b = [r for r in m if r[0].date() == day]
        d.append((b[0][0], b[0][1], max(r[2] for r in b), min(r[3] for r in b), b[-1][4], sum(r[5] or 0 for r in b)))
    d.sort(key=lambda r: r[0])
    done = [r for r in d if r[0].date() < now.date() or now.time() >= CLOSE]
    c = [r[4] for r in done]; h = [r[2] for r in done]; l = [r[3] for r in done]
    if len(c) < 200:
        return None
    tags, n = scan.find_setups(c)
    sma = lambda x, k: sum(x[-k:]) / k
    px = meta["regularMarketPrice"]
    tr = [max(h[i] - l[i], abs(h[i] - c[i - 1]), abs(l[i] - c[i - 1])) for i in range(1, len(c))]
    ma20, ma50, ma200 = sma(c, 20), sma(c, 50), sma(c, 200)
    tv = sma([(r[5] or 0) * r[4] for r in done], 20)
    # limit days this year (BIST daily limit is +-10 %): a lock means stops may not fill
    ch = [c[i] / c[i - 1] - 1 for i in range(len(c) - 60, len(c))]
    limit_days = sum(abs(x) >= 0.095 for x in ch)
    today = [r for r in m if r[0].date() == now.date()]
    orb = None
    x = orb_day(today) if today else None
    if x:
        hi, lo, i = x
        orb = {"or_high": hi, "or_low": lo, "triggered": i is not None}
        if i is not None:
            e = today[i][4]; s = (hi + lo) / 2
            orb.update(at=today[i][0].strftime("%H:%M"), entry=e, stop=round(s, 2), target=round(e + 2 * (e - s), 2),
                       stopped=min(r[3] for r in today[i + 1:]) <= s if today[i + 1:] else False)
    return {
        "symbol": sym, "as_of": now.strftime("%Y-%m-%d %H:%M"), "price": px,
        "today_pct": round((px / c[-1] - 1) * 100, 2),
        "r1m": round((c[-1] / c[-22] - 1) * 100, 1), "r3m": round((c[-1] / c[-64] - 1) * 100, 1),
        "r6m": round((c[-1] / c[-127] - 1) * 100, 1), "rsi": round(n["rsi"], 1),
        "trend": int((px > ma20) + (px > ma50) + (px > ma200) + (ma50 > ma200)),
        "ma20": round(ma20, 2), "ma50": round(ma50, 2), "ma200": round(ma200, 2),
        "atr_pct": round(sum(tr[-14:]) / 14 / c[-1] * 100, 1), "turnover_try_bn": round(tv / 1e9, 2),
        "limit_days_60": limit_days, "setups": tags, "orb_today": orb, "orb_history": orb_history(m, now.date()),
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--symbols", help="comma-separated, without .IS (default BIST30)")
    ap.add_argument("--json", action="store_true")
    a = ap.parse_args()
    syms = a.symbols.upper().split(",") if a.symbols else BIST30
    rows, failed = [], []
    for s in syms:
        try:
            r = analyse(s)
            (rows.append(r) if r else failed.append(s + " (short history)"))
        except Exception as e:  # noqa: BLE001
            failed.append(f"{s} ({e})")
    for k in ("r1m", "r3m", "r6m"):
        for i, r in enumerate(sorted(rows, key=lambda x: x[k])):
            r["_rk_" + k] = i / max(1, len(rows) - 1)
    for r in rows:
        r["score"] = round(100 * (0.25 * r.pop("_rk_r1m") + 0.35 * r.pop("_rk_r3m") + 0.2 * r.pop("_rk_r6m") + 0.2 * r["trend"] / 4))
    rows.sort(key=lambda r: -r["score"])
    if a.json:
        json.dump({"rows": rows, "failed": failed}, sys.stdout, indent=1, default=str); return
    print("BIST scan as of", rows[0]["as_of"] if rows else "?", "Istanbul. Yahoo, delayed. Not advice.")
    print("%-6s %8s %6s %6s %6s %6s %5s %2s %5s %6s %3s %-24s %-28s %s" % (
        "sym", "price", "today", "1m", "3m", "6m", "RSI", "T", "ATR%", "₺bn/d", "lim", "setups", "ORB today", "ORB hist t/s/n avgR"))
    for r in rows:
        o = r["orb_today"]
        ot = "-" if not o else (f"{o['at']} @{o['entry']:.2f} s{o['stop']} t{o['target']}" + (" STOPPED" if o.get("stopped") else "")
                                if o["triggered"] else f"no ({o['or_low']:.2f}-{o['or_high']:.2f})")
        hst = r["orb_history"]
        print("%-6s %8.2f %+6.1f %+6.1f %+6.1f %+6.1f %5.1f %2d %5.1f %6.2f %3d %-24s %-28s %d/%d/%d %s  score %d" % (
            r["symbol"], r["price"], r["today_pct"], r["r1m"], r["r3m"], r["r6m"], r["rsi"], r["trend"], r["atr_pct"],
            r["turnover_try_bn"], r["limit_days_60"], ",".join(r["setups"]) or "-", ot,
            hst["target"], hst["stop"], hst["fired"], hst["avg_R"], r["score"]))
    if failed:
        print("failed:", "; ".join(failed))


if __name__ == "__main__":
    main()
