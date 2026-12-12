---
name: real-photo-fetch
description: Quickly download free, properly licensed photos of real, named people (celebrities, politicians, athletes, historical figures) from Wikipedia, Wikidata and Wikimedia Commons, with author and license credits. Use whenever the user wants a photo, portrait or headshot of a specific real person, a batch of photos for a list of names, or complains that Wikimedia Commons is slow. Prefer it over searching or scraping Commons by hand, and over Unsplash or Pexels, which rarely have named people.
---

# real-photo-fetch

Turns a list of person names into downloaded photos plus credits, in a few seconds.

## Why it is fast
1. **No Commons search.** A name goes straight to its photo through the Wikipedia article image and Wikidata's curated portrait (P18), 50 names per request.
2. **Thumbnails, not originals.** It downloads a 960 px image (about 100–300 KB) instead of a 5–20 MB original. The width snaps to a standard size Wikimedia already caches.
3. **No throttling.** A proper User-Agent and at most 8 parallel downloads avoid HTTP 429. When a request is refused, it waits for `Retry-After`.
4. **Resumable.** Files already downloaded are skipped.

## Usage

```bash
S=.claude/skills/real-photo-fetch/scripts/fetch_photos.py

python3 $S "Barış Manço" "Sezen Aksu" "Cem Yılmaz" --out photos
python3 $S --file names.txt --out photos            # one name per line, '#' = comment
python3 $S "Atatürk" --width 1920                   # larger image
python3 $S "Tarkan" --original                      # full original (slow, only if needed)
python3 $S "Ali Koç" --dry-run                      # just show what would be downloaded
python3 $S ... --langs en,tr                        # Wikipedia languages to try, in order
python3 $S ... --contact "https://github.com/me"    # recommended by Wikimedia (or set WIKI_CONTACT)
```

Standard library only; no installs or API keys needed.

### Output (in `--out`)
- `<Name_Slug>.jpg`: the photos.
- `manifest.json`: one record per name, with `status`, `title`, `qid`, `description`, `artist`, `license`, `page_url`, `original_url` and `notes`.
- `ATTRIBUTION.md`: ready-to-paste credit lines.

The JSON summary on stdout lists `found`/`total`, the `missing` names with their reason, and `notes`.

## Workflow for Claude
1. Gather the names. Use the full name as written on Wikipedia, which is the most reliable; add a disambiguating word only if needed.
2. Run the script, with `--dry-run` first for long or ambiguous lists.
3. Read the summary:
   - `person not found`: retry with the exact Wikipedia title, another `--langs` order, or the Wikidata Q-id's label.
   - `no free photo found`: the article has only non-free images. Say so; do **not** fall back to a Google Images scrape.
   - `notes` containing `ambiguous` or `disambiguation`: check `description` in `manifest.json` to confirm it is the right person. If it is wrong, rerun with a more specific name (for example `"Ali Koç (iş insanı)"`).
   - `not a human`: the name resolved to a band, film or similar. Be more specific.
4. Tell the user where the files are, and **always give the license/author credits** (`ATTRIBUTION.md`). Most images are CC BY or CC BY-SA, which require attribution.

## Rules
- Keep `--workers` ≤ 8, and don't loop the script quickly over thousands of names. Wikimedia blocks abusive clients.
- Only free-licensed images are used: the article image comes from `pilicense=free`, and Wikidata P18 is always on Commons.
- Real people's photos may also carry personality and privacy rights beyond copyright. Mention this if the use is commercial or advertising.
- If the network blocks `*.wikipedia.org`, `www.wikidata.org`, `commons.wikimedia.org` or `upload.wikimedia.org`, the script cannot work. Ask the user to allow those hosts.
