#!/usr/bin/env python3
"""Fast, free photos of real people from Wikipedia / Wikidata / Wikimedia Commons.

Why it is faster than browsing Commons by hand:
  * name -> photo in batches of 50 (Wikipedia pageimages + Wikidata P18), no Commons search
  * downloads a thumbnail at a standard width instead of the 5-20 MB original
  * a proper User-Agent and limited parallelism, so Wikimedia does not throttle (HTTP 429)
  * retries with Retry-After, skips files already downloaded

Standard library only. Usage:
  python3 fetch_photos.py "Barış Manço" "Sezen Aksu" --out photos
  python3 fetch_photos.py --file names.txt --width 960 --langs tr,en --workers 4
  python3 fetch_photos.py "Cem Yılmaz" --dry-run          # resolve only, no download
"""
from __future__ import annotations

import argparse
import gzip
import html
import json
import os
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed

COMMONS_API = "https://commons.wikimedia.org/w/api.php"
WIKIDATA_API = "https://www.wikidata.org/w/api.php"
# Wikimedia serves these thumbnail widths from cache; other widths are rendered on
# demand and are rate-limited much harder.
STANDARD_WIDTHS = [120, 250, 330, 500, 960, 1280, 1920]
BATCH = 50
DEFAULT_UA = "real-photo-fetch/1.0 (Claude Code skill; https://meta.wikimedia.org/wiki/User-Agent_policy)"

UA = DEFAULT_UA


def log(msg: str) -> None:
    print(msg, file=sys.stderr, flush=True)


def http_get(url: str, params: dict | None = None, retries: int = 5, raw: bool = False):
    if params:
        url = url + "?" + urllib.parse.urlencode(params)
    delay = 2.0
    for attempt in range(retries + 1):
        req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Encoding": "gzip"})
        try:
            with urllib.request.urlopen(req, timeout=60) as resp:
                data = resp.read()
                if resp.headers.get("Content-Encoding") == "gzip":
                    data = gzip.decompress(data)
                return data if raw else json.loads(data)
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 502, 503, 504) and attempt < retries:
                wait = e.headers.get("Retry-After")
                wait = float(wait) if wait and wait.isdigit() else delay
                log(f"  HTTP {e.code}, waiting {wait:.0f}s ({attempt + 1}/{retries})")
                time.sleep(wait)
                delay = min(delay * 2, 60)
                continue
            raise
        except (urllib.error.URLError, TimeoutError) as e:
            if attempt < retries:
                log(f"  network error {e}, retrying in {delay:.0f}s")
                time.sleep(delay)
                delay = min(delay * 2, 60)
                continue
            raise


def chunks(seq, n=BATCH):
    for i in range(0, len(seq), n):
        yield seq[i:i + n]


def snap_width(w: int) -> int:
    for s in STANDARD_WIDTHS:
        if s >= w:
            return s
    return STANDARD_WIDTHS[-1]


def slugify(text: str) -> str:
    text = unicodedata.normalize("NFKD", text.replace("ı", "i").replace("İ", "I"))
    text = text.encode("ascii", "ignore").decode()
    return re.sub(r"[^A-Za-z0-9]+", "_", text).strip("_") or "photo"


def strip_html(s: str | None) -> str:
    if not s:
        return ""
    return html.unescape(re.sub(r"<[^>]+>", "", s)).strip()


# ---------- step 1: Wikipedia article -> page image + Wikidata id ----------

def resolve_wikipedia(names: list[str], lang: str) -> dict[str, dict]:
    """Return {input name: {title, lang, file, qid}} for names that have an article."""
    api = f"https://{lang}.wikipedia.org/w/api.php"
    found: dict[str, dict] = {}
    for batch in chunks(names):
        data = http_get(api, {
            "action": "query", "format": "json", "formatversion": "2",
            "titles": "|".join(batch), "redirects": "1",
            "prop": "pageimages|pageprops", "piprop": "name", "pilicense": "free",
            "ppprop": "wikibase_item|disambiguation",
        })
        q = data.get("query", {})
        # follow normalization and redirects back to the input name
        back = {n: n for n in batch}
        for step in ("normalized", "redirects"):
            for m in q.get(step, []):
                for orig, cur in list(back.items()):
                    if cur == m["from"]:
                        back[orig] = m["to"]
        pages = {p["title"]: p for p in q.get("pages", [])}
        for orig, title in back.items():
            p = pages.get(title)
            if not p or p.get("missing") or p.get("invalid"):
                continue
            props = p.get("pageprops", {})
            if "disambiguation" in props:
                found[orig] = {"title": title, "lang": lang, "disambiguation": True}
                continue
            found[orig] = {
                "title": title, "lang": lang,
                "file": p.get("pageimage"),
                "qid": props.get("wikibase_item"),
            }
    return found


# ---------- step 2: Wikidata (search fallback, P18 image, is-human check) ----------

def wikidata_search(name: str, lang: str) -> list[str]:
    data = http_get(WIKIDATA_API, {
        "action": "wbsearchentities", "format": "json", "search": name,
        "language": lang, "uselang": lang, "type": "item", "limit": "5",
    })
    return [r["id"] for r in data.get("search", [])]


def wikidata_entities(qids: list[str], lang: str) -> dict[str, dict]:
    out: dict[str, dict] = {}
    for batch in chunks(sorted(set(qids))):
        data = http_get(WIKIDATA_API, {
            "action": "wbgetentities", "format": "json", "ids": "|".join(batch),
            "props": "claims|labels|descriptions", "languages": f"{lang}|en",
        })
        for qid, ent in data.get("entities", {}).items():
            claims = ent.get("claims", {})

            def values(prop):
                vals = []
                for c in claims.get(prop, []):
                    dv = c.get("mainsnak", {}).get("datavalue", {}).get("value")
                    if isinstance(dv, dict):
                        dv = dv.get("id")
                    if dv:
                        vals.append(dv)
                return vals

            labels, descs = ent.get("labels", {}), ent.get("descriptions", {})
            out[qid] = {
                "is_human": "Q5" in values("P31"),
                "image": (values("P18") or [None])[0],
                "label": (labels.get(lang) or labels.get("en") or {}).get("value"),
                "description": (descs.get(lang) or descs.get("en") or {}).get("value"),
            }
    return out


# ---------- step 3: Commons image info (thumbnail URL + license) ----------

def image_info(files: list[str], width: int, original: bool) -> dict[str, dict]:
    out: dict[str, dict] = {}
    for batch in chunks(sorted(set(files))):
        params = {
            "action": "query", "format": "json", "formatversion": "2",
            "titles": "|".join("File:" + f for f in batch),
            "prop": "imageinfo", "iiprop": "url|size|mime|extmetadata",
            "iiextmetadatafilter": "Artist|LicenseShortName|LicenseUrl|Credit|AttributionRequired",
        }
        if not original:
            params["iiurlwidth"] = str(width)
        data = http_get(COMMONS_API, params)
        q = data.get("query", {})
        norm = {m["to"]: m["from"] for m in q.get("normalized", [])}
        for p in q.get("pages", []):
            ii = (p.get("imageinfo") or [None])[0]
            if not ii:
                continue
            title = norm.get(p["title"], p["title"])
            key = title.split(":", 1)[1].replace(" ", "_")
            meta = ii.get("extmetadata", {})
            get = lambda k: (meta.get(k) or {}).get("value")
            out[key] = {
                "download_url": ii["url"] if original else (ii.get("thumburl") or ii["url"]),
                "original_url": ii["url"],
                "page_url": ii.get("descriptionurl"),
                "mime": ii.get("mime"),
                "width": ii.get("thumbwidth") if not original else ii.get("width"),
                "artist": strip_html(get("Artist")),
                "license": get("LicenseShortName"),
                "license_url": get("LicenseUrl"),
                "credit": strip_html(get("Credit")),
            }
    return out


def ext_for(url: str, mime: str | None) -> str:
    path = urllib.parse.urlparse(url).path
    ext = os.path.splitext(path)[1].lower()
    if ext in (".jpg", ".jpeg", ".png", ".webp", ".gif"):
        return ".jpg" if ext == ".jpeg" else ext
    return {"image/png": ".png", "image/webp": ".webp", "image/gif": ".gif"}.get(mime or "", ".jpg")


def download(rec: dict, out_dir: str) -> dict:
    path = os.path.join(out_dir, rec["filename"])
    if os.path.exists(path) and os.path.getsize(path) > 0:
        rec["status"] = "exists"
        return rec
    data = http_get(rec["download_url"], raw=True)
    tmp = path + ".part"
    with open(tmp, "wb") as f:
        f.write(data)
    os.replace(tmp, path)
    rec["status"] = "downloaded"
    rec["bytes"] = len(data)
    return rec


# ---------- main ----------

def main() -> int:
    global UA
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("names", nargs="*", help="person names (article titles work best)")
    ap.add_argument("--file", help="text file, one name per line")
    ap.add_argument("--out", default="photos", help="output folder (default: photos)")
    ap.add_argument("--langs", default="tr,en", help="Wikipedia languages to try, in order (default: tr,en)")
    ap.add_argument("--width", type=int, default=960, help="thumbnail width, snapped up to a standard size (default 960)")
    ap.add_argument("--original", action="store_true", help="download the full-size original (slow)")
    ap.add_argument("--workers", type=int, default=4, help="parallel downloads (default 4, keep <= 8)")
    ap.add_argument("--allow-non-human", action="store_true", help="keep results whose Wikidata item is not a human")
    ap.add_argument("--dry-run", action="store_true", help="resolve only, print the plan, download nothing")
    ap.add_argument("--contact", default=os.environ.get("WIKI_CONTACT"),
                    help="contact (URL or email) appended to the User-Agent, as Wikimedia asks; or set WIKI_CONTACT")
    a = ap.parse_args()

    if a.contact:
        UA = f"real-photo-fetch/1.0 ({a.contact})"

    names = list(a.names)
    if a.file:
        with open(a.file, encoding="utf-8") as f:
            names += [ln.strip() for ln in f if ln.strip() and not ln.startswith("#")]
    names = list(dict.fromkeys(names))
    if not names:
        ap.error("give names or --file")
    langs = [l.strip() for l in a.langs.split(",") if l.strip()]
    width = snap_width(a.width)
    if width != a.width and not a.original:
        log(f"width {a.width} -> {width} (standard thumbnail size, cached by Wikimedia)")

    t0 = time.time()
    results: dict[str, dict] = {n: {"name": n} for n in names}

    # 1. Wikipedia, language by language
    pending = list(names)
    for lang in langs:
        if not pending:
            break
        log(f"[1] Wikipedia {lang}: {len(pending)} name(s)")
        hits = resolve_wikipedia(pending, lang)
        for n, h in hits.items():
            if h.get("disambiguation"):
                results[n].setdefault("notes", []).append(f"{lang}: '{h['title']}' is a disambiguation page")
                continue
            results[n].update(h)
        pending = [n for n in pending if not results[n].get("title")]

    # 2. Wikidata search for names with no article
    for n in pending:
        log(f"[2] Wikidata search: {n}")
        qids = wikidata_search(n, langs[0])
        if qids:
            ents = wikidata_entities(qids, langs[0])
            humans = [q for q in qids if ents.get(q, {}).get("is_human")]
            pick = (humans or ([] if not a.allow_non_human else qids))[:1]
            if pick:
                results[n]["qid"] = pick[0]
                results[n]["via"] = "wikidata-search"
                if len(humans) > 1:
                    results[n].setdefault("notes", []).append(
                        "ambiguous: other people match too: " + ", ".join(humans[1:]))

    # 3. Wikidata facts for every qid: is human, P18 image
    qids = [r["qid"] for r in results.values() if r.get("qid")]
    if qids:
        log(f"[3] Wikidata: {len(set(qids))} item(s)")
        ents = wikidata_entities(qids, langs[0])
        for r in results.values():
            e = ents.get(r.get("qid") or "")
            if not e:
                continue
            r["is_human"] = e["is_human"]
            r["description"] = e["description"]
            # Prefer Wikidata P18 (curated portrait) over the article's lead image
            if e["image"]:
                r["file"] = e["image"].replace(" ", "_")

    for r in results.values():
        if r.get("is_human") is False and not a.allow_non_human:
            r.setdefault("notes", []).append("Wikidata item is not a human; skipped (use --allow-non-human)")
            r["file"] = None

    # 4. Commons image info
    files = [r["file"] for r in results.values() if r.get("file")]
    infos = image_info(files, width, a.original) if files else {}
    log(f"[4] Commons: {len(infos)} of {len(set(files))} file(s) resolved")

    os.makedirs(a.out, exist_ok=True)
    jobs = []
    used = set()
    for r in results.values():
        f = r.get("file")
        info = infos.get((f or "").replace(" ", "_"))
        if not info:
            r["status"] = "no free photo found" if r.get("title") or r.get("qid") else "person not found"
            continue
        r.update(info)
        base = slugify(r["name"])
        fn, i = base, 2
        while fn in used:
            fn, i = f"{base}_{i}", i + 1
        used.add(fn)
        r["filename"] = fn + ext_for(r["download_url"], r.get("mime"))
        jobs.append(r)

    # 5. parallel download
    if not a.dry_run and jobs:
        log(f"[5] downloading {len(jobs)} file(s) with {a.workers} worker(s)")
        with ThreadPoolExecutor(max_workers=max(1, min(a.workers, 8))) as ex:
            futs = {ex.submit(download, r, a.out): r for r in jobs}
            for fu in as_completed(futs):
                r = futs[fu]
                try:
                    fu.result()
                    log(f"  ok  {r['filename']}")
                except Exception as e:  # keep going on single failures
                    r["status"] = f"download failed: {e}"
                    log(f"  ERR {r['name']}: {e}")
    elif a.dry_run:
        for r in jobs:
            r["status"] = "dry-run"

    # 6. manifest + attribution
    manifest = list(results.values())
    with open(os.path.join(a.out, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)
    with open(os.path.join(a.out, "ATTRIBUTION.md"), "w", encoding="utf-8") as f:
        f.write("# Photo credits\n\n")
        for r in manifest:
            if r.get("filename") and str(r.get("status", "")).startswith(("downloaded", "exists", "dry-run")):
                f.write(f"- **{r['name']}** ({r['filename']}): {r.get('artist') or 'unknown author'}, "
                        f"{r.get('license') or 'see page'}, via Wikimedia Commons: {r.get('page_url')}\n")

    ok = sum(1 for r in manifest if r.get("status") in ("downloaded", "exists", "dry-run"))
    print(json.dumps({
        "found": ok, "total": len(manifest), "seconds": round(time.time() - t0, 1),
        "out": os.path.abspath(a.out),
        "missing": {r["name"]: r.get("status") for r in manifest if r.get("status") not in ("downloaded", "exists", "dry-run")},
        "notes": {r["name"]: r["notes"] for r in manifest if r.get("notes")},
    }, ensure_ascii=False, indent=2))
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
