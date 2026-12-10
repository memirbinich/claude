#!/usr/bin/env python3
"""US open scan: chains the day-trader-skill tools end to end.

1. trader-alerts clock: stop if the NYSE is closed today.
2. trader-scanner daily + orb on a liquid list (nasdaqtrader.com, the skill's
   full universe source, is not reachable from the cloud sandbox).
3. For the ORB hits (daily-setup overlaps first, then the strongest breakouts,
   up to --top): trader-entry check, plan stop at the opening-range midpoint and
   a 2R target, and trader-timemachine run (10,000 replays + history).
4. Prints one JSON summary: daily hits, orb hits, replays ranked by avg R.

Usage: python3 trader-daily/us_scan.py [--top 6] [--workdir DIR]
Nothing is ever placed. Not financial advice.
"""
import argparse, json, os, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
SK = os.path.join(HERE, "..", ".claude", "skills")
SYMS = sorted(set("""AAPL MSFT NVDA AMZN GOOGL META TSLA AVGO BRK-B LLY JPM V MA UNH XOM JNJ WMT PG HD COST ORCL
NFLX ABBV CRM BAC CVX KO MRK AMD PEP TMO ADBE LIN ACN MCD CSCO ABT WFC DHR QCOM INTU TXN IBM GE CAT AMGN DIS
VZ PFE CMCSA NOW AMAT UBER PM ISRG GS MS NEE RTX HON UNP T LOW SPGI BKNG BLK LMT SYK ELV DE PLD MDT SBUX ADP
GILD MU LRCX KLAC ADI PANW SNPS CDNS MMM BA C SCHW AXP MO CVS BMY TGT F GM NKE PYPL INTC PLTR COIN MSTR HOOD
SHOP SNOW CRWD DDOG NET ZS MDB ARM SMCI DELL ANET MRVL ON TSM ASML BABA PDD NIO RIVN LCID SOFI AFRM UPST RBLX
DKNG ABNB DASH SPOT TTD ROKU APP RDDT CELH ENPH FSLR SMR OKLO IONQ RGTI QBTS SOUN AI MARA RIOT CLSK GME
AMC CVNA CCJ VST CEG GEV NBIS CRWV TEM HIMS OSCR ELF LULU WBD NU AAL DAL UAL CCL""".split()))


def run(args, cwd, timeout=600):
    p = subprocess.run([sys.executable, "-I"] + args, cwd=cwd, capture_output=True, text=True, timeout=timeout)
    return p.returncode, p.stdout, p.stderr


def tool(name, script):
    return os.path.join(SK, name, script)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--top", type=int, default=6, help="ORB hits to replay")
    ap.add_argument("--workdir", default=os.path.join(os.environ.get("TMPDIR", "/tmp"), "us-scan"))
    a = ap.parse_args()
    os.makedirs(a.workdir, exist_ok=True)
    out = {"errors": []}
    rc, so, se = run([tool("trader-alerts", "alerts.py"), "clock"], a.workdir)
    out["clock"] = so.strip()
    if "OPEN" not in so:
        out["market_open"] = False
        json.dump(out, sys.stdout, indent=1); return
    out["market_open"] = True
    syms = ",".join(SYMS)
    rc, so, se = run([tool("trader-scanner", "scan.py"), "daily", "--symbols", syms, "--show", "60"], a.workdir)
    out["daily_text"] = so[-6000:]
    daily = json.load(open(os.path.join(a.workdir, "trader", "watchlist.json")))["hits"] if rc == 0 else []
    if rc: out["errors"].append("daily: " + se[-500:])
    rc, so, se = run([tool("trader-scanner", "scan.py"), "orb", "--symbols", syms, "--min-volume", "100000",
                      "--max-confirm", "0", "--show", "60"], a.workdir)
    out["orb_text"] = so[-6000:]
    orb = json.load(open(os.path.join(a.workdir, "trader", "watchlist.json")))["hits"] if rc == 0 else []
    if rc: out["errors"].append("orb: " + se[-500:])
    out["daily_hits"] = [{k: h.get(k) for k in ("symbol", "setups", "price", "rsi")} for h in daily]
    out["orb_hits"] = orb
    dset = {h["symbol"]: h["setups"] for h in daily}
    picks = sorted(orb, key=lambda h: (h["symbol"] not in dset, -h["pct_over"]))[: a.top]
    replays = []
    for h in picks:
        s = h["symbol"]
        rc, so, se = run([tool("trader-entry", "entry.py"), "check", s, "--json"], a.workdir)
        last = None
        try:
            ent = json.loads(so); last = ent.get("last_close") or ent.get("last", {}).get("close")
        except Exception:  # noqa: BLE001
            ent = None
        e, hi, lo = h["price"], h["or_high"], h["or_low"]
        stop = int((hi + lo) / 2 * 100) / 100.0
        target = round(e + 2 * (e - stop), 2)
        rc, so, se = run([tool("trader-timemachine", "timemachine.py"), "run", "--symbol", s, "--entry", str(e),
                          "--stop", str(stop), "--target", str(target), "--entry-time", h["at"], "--setup", "orb",
                          "--seed", "19", "--json"], a.workdir)
        r = {"symbol": s, "daily_setups": dset.get(s, []), "entry": e, "at": h["at"], "stop": stop, "target": target,
             "pct_over": h["pct_over"], "last_close": last}
        try:
            tm = json.loads(so); mc, hs = tm["mc"], tm["history"]
            r.update(p_target=mc["p_target"], p_stop=mc["p_stop"], p_neither=mc["p_neither"], p_green=mc["p_green"],
                     avg_R=mc["avg_R"], median_close=mc["median_close"], hist=f"{hs['target']}/{hs['stop']}/{hs['triggered']}",
                     hist_avg_R=hs["avg_R"], verdict=tm["verdict"])
        except Exception:  # noqa: BLE001
            r["error"] = (se or so)[-300:]
        replays.append(r)
    replays.sort(key=lambda r: -(r.get("avg_R") if r.get("avg_R") is not None else -9))
    out["replays"] = replays
    json.dump(out, sys.stdout, indent=1)


if __name__ == "__main__":
    main()
