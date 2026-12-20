"""Küçük yerel besin tablosu ve serbest metin ayrıştırıcı.

Değerler 100 g başına yaklaşık değerlerdir (kcal, protein, karbonhidrat, yağ).
Kendi besinlerini eklemek / değerleri düzeltmek için FOODS listesini düzenleyebilirsin.

Her besinin bir veya iki "hal"i olabilir (örn. çiğ / pişmiş). İki hali olan bir besin
metinde hal belirtilmeden yazılırsa varsayılan hal seçilir ve kullanıcıya sorulur.
"""
import re

COOKED = "pişmiş"
RAW = "çiğ"
DRY = "kuru"


def _o(state, kcal, p, c, f, kind):
    return {"state": state, "kind": kind, "per100": {"kcal": kcal, "protein": p, "carb": c, "fat": f}}


def cooked(kcal, p, c, f, label=COOKED):
    return _o(label, kcal, p, c, f, "cooked")


def raw(kcal, p, c, f, label=RAW):
    return _o(label, kcal, p, c, f, "raw")


def single(kcal, p, c, f):
    return [_o("", kcal, p, c, f, "any")]


# name, aliases, options, default option index, gram per piece (adet) or None
FOODS = [
    ("Tavuk göğsü", ["tavuk göğsü", "tavuk gogus", "tavuk fileto", "piliç göğsü"],
     [raw(120, 22.5, 0, 2.6), cooked(165, 31, 0, 3.6)], 0, None),
    ("Tavuk but (derisiz)", ["tavuk but", "tavuk baget", "tavuk pirzola"],
     [raw(119, 19.7, 0, 4.3), cooked(176, 24.6, 0, 8.4)], 0, None),
    ("Tavuk (genel)", ["tavuk", "piliç"],
     [raw(120, 21, 0, 3.5), cooked(170, 29, 0, 5.5)], 0, None),
    ("Hindi göğsü", ["hindi göğsü", "hindi"],
     [raw(114, 23.7, 0, 1.5), cooked(147, 30, 0, 2)], 0, None),
    ("Dana kıyma (%15-20 yağlı)", ["kıyma", "dana kıyma"],
     [raw(250, 17.2, 0, 20), cooked(270, 25.6, 0, 17.6)], 0, None),
    ("Yağsız kıyma (%5)", ["yağsız kıyma", "az yağlı kıyma"],
     [raw(137, 21.4, 0, 5), cooked(175, 26, 0, 7)], 0, None),
    ("Dana et (kuşbaşı/bonfile)", ["dana eti", "dana et", "kuşbaşı", "bonfile", "biftek", "antrikot", "et"],
     [raw(158, 21, 0, 8), cooked(217, 29, 0, 11)], 0, None),
    ("Köfte (ızgara)", ["köfte"], single(250, 20, 6, 16), 0, 30),
    ("Sucuk", ["sucuk"], single(452, 22, 2, 40), 0, None),
    ("Somon", ["somon"], [raw(208, 20, 0, 13), cooked(206, 22, 0, 12.4)], 0, None),
    ("Ton balığı (suda, süzülmüş)", ["ton balığı", "ton baligi", "ton"], single(116, 25.5, 0, 0.8), 0, None),
    ("Yumurta akı", ["yumurta akı", "yumurta aki", "yumurta beyazı"], single(52, 10.9, 0.7, 0.2), 0, 33),
    ("Yumurta", ["yumurta"], single(143, 12.6, 0.7, 9.5), 0, 55),
    ("Makarna", ["makarna", "spagetti", "penne", "erişte"],
     [cooked(158, 5.8, 31, 0.9), raw(371, 13, 75, 1.5, label=DRY)], 0, None),
    ("Pirinç", ["pirinç", "pirinc"],
     [cooked(130, 2.7, 28, 0.3), raw(365, 7.1, 80, 0.7)], 0, None),
    ("Pirinç pilavı (tereyağlı)", ["pirinç pilavı", "pilav"], single(160, 2.8, 28, 4), 0, None),
    ("Bulgur pilavı", ["bulgur pilavı"], single(120, 3.2, 21, 2.8), 0, None),
    ("Bulgur", ["bulgur"], [cooked(83, 3.1, 18.6, 0.2), raw(342, 12.3, 76, 1.3)], 0, None),
    ("Yulaf ezmesi (kuru)", ["yulaf"], single(379, 13.2, 67.7, 6.5), 0, None),
    ("Patates kızartması", ["patates kızartması", "kızarmış patates"], single(312, 3.4, 41, 15), 0, None),
    ("Tatlı patates", ["tatlı patates"], [cooked(90, 2, 20.7, 0.2), raw(86, 1.6, 20, 0.1)], 0, None),
    ("Patates", ["patates"], [cooked(87, 1.9, 20, 0.1, label="haşlanmış"), raw(77, 2, 17.5, 0.1)], 0, 170),
    ("Kırmızı mercimek", ["mercimek"], [cooked(116, 9, 20, 0.4), raw(358, 24, 60, 2.2, label=DRY)], 0, None),
    ("Nohut", ["nohut"], [cooked(164, 8.9, 27.4, 2.6), raw(364, 19, 61, 6, label=DRY)], 0, None),
    ("Kuru fasulye", ["kuru fasulye", "fasulye"], [cooked(127, 8.7, 22.8, 0.5), raw(333, 23.6, 60, 0.8, label=DRY)], 0, None),
    ("Tam buğday ekmeği", ["tam buğday ekmeği", "tam bugday", "çavdar ekmeği"], single(247, 13, 41, 3.4), 0, 30),
    ("Ekmek (beyaz)", ["ekmek"], single(265, 9, 49, 3.2), 0, 30),
    ("Lavaş", ["lavaş", "lavas", "tortilla", "dürüm ekmeği"], single(275, 9, 55, 1.5), 0, 60),
    ("Lor peyniri", ["lor"], single(96, 12, 3.5, 4), 0, None),
    ("Beyaz peynir", ["beyaz peynir", "peynir"], single(264, 14, 4, 21), 0, None),
    ("Kaşar peyniri", ["kaşar"], single(370, 26, 1.5, 29), 0, None),
    ("Süzme yoğurt", ["süzme yoğurt", "yunan yoğurdu", "greek yogurt"], single(97, 9, 4, 5), 0, None),
    ("Yoğurt (tam yağlı)", ["yoğurt", "yogurt"], single(61, 3.5, 4.7, 3.3), 0, None),
    ("Süt (tam yağlı)", ["süt"], single(61, 3.2, 4.8, 3.3), 0, None),
    ("Kefir", ["kefir"], single(55, 3.3, 4.5, 2.5), 0, None),
    ("Whey protein tozu", ["whey", "protein tozu"], single(400, 80, 8, 6), 0, 30),
    ("Muz", ["muz"], single(89, 1.1, 22.8, 0.3), 0, 120),
    ("Elma", ["elma"], single(52, 0.3, 13.8, 0.2), 0, 180),
    ("Portakal", ["portakal"], single(47, 0.9, 11.8, 0.1), 0, 150),
    ("Çilek", ["çilek"], single(32, 0.7, 7.7, 0.3), 0, None),
    ("Hurma", ["hurma"], single(282, 2.5, 75, 0.4), 0, 8),
    ("Fıstık ezmesi", ["fıstık ezmesi", "fistik ezmesi"], single(588, 25, 20, 50), 0, None),
    ("Ceviz", ["ceviz"], single(654, 15, 14, 65), 0, None),
    ("Badem", ["badem"], single(579, 21, 22, 50), 0, None),
    ("Fındık", ["fındık"], single(628, 15, 17, 61), 0, None),
    ("Zeytinyağı", ["zeytinyağı", "zeytin yağı"], single(884, 0, 0, 100), 0, None),
    ("Tereyağı", ["tereyağı", "tereyag"], single(717, 0.9, 0.1, 81), 0, None),
    ("Zeytin", ["zeytin"], single(145, 1, 3.8, 15), 0, 4),
    ("Bal", ["bal"], single(304, 0.3, 82, 0), 0, None),
    ("Avokado", ["avokado"], single(160, 2, 8.5, 14.7), 0, None),
    ("Domates", ["domates"], single(18, 0.9, 3.9, 0.2), 0, 120),
    ("Salatalık", ["salatalık", "hıyar"], single(15, 0.7, 3.6, 0.1), 0, 150),
    ("Brokoli", ["brokoli"], single(34, 2.8, 7, 0.4), 0, None),
    ("Granola", ["granola"], single(471, 10, 64, 20), 0, None),
    ("Mısır gevreği", ["mısır gevreği", "corn flakes"], single(357, 7.5, 84, 0.4), 0, None),
    ("Bitter çikolata (%70)", ["bitter çikolata", "bitter"], single(598, 7.8, 46, 43), 0, None),
]

COOKED_WORDS = ["pişmiş", "haşlanmış", "haşlama", "ızgara", "fırında", "fırın", "kızarmış", "pişirilmiş", "kavrulmuş"]
RAW_WORDS = ["çiğ", "pişmemiş", "kuru"]
PIECE_WORDS = ["adet", "tane", "dilim"]


def fold(s: str) -> str:
    """Küçük harf + Türkçe karakterleri sadeleştir (eşleştirme için)."""
    s = s.replace("I", "ı").replace("İ", "i").lower()
    return s.translate(str.maketrans("çğıöşüâî", "cgiosuai"))


_INDEX = []
for _idx, (_name, _aliases, _opts, _default, _piece) in enumerate(FOODS):
    for _a in _aliases:
        _INDEX.append((fold(_a), _idx))
_INDEX.sort(key=lambda t: -len(t[0]))  # en uzun eşleşme önce

AMOUNT_RE = re.compile(
    r"(\d+(?:[.,]\d+)?)\s*(kg|kilo|gram|gr|g|ml|lt|litre|l|adet|tane|dilim)?(?![a-zçğıöşü])",
    re.IGNORECASE,
)


def split_items(text: str) -> list[str]:
    parts = re.split(r"[,;\n+]|\s+ve\s+|\s+ile\s+", text, flags=re.IGNORECASE)
    return [p.strip() for p in parts if p.strip()]


def _find_food(name_folded: str):
    for alias, idx in _INDEX:
        if re.search(r"(^|[^a-z])" + re.escape(alias) + r"($|[^a-z])", name_folded):
            return idx, alias
    return None, None


def _detect_kind(text_folded: str):
    words = set(re.findall(r"[a-z]+", text_folded))
    if any(fold(w) in words for w in COOKED_WORDS):
        return "cooked"
    if any(fold(w) in words for w in RAW_WORDS):
        return "raw"
    return None


def parse_line(chunk: str) -> dict:
    """Tek bir parçayı ('250 g tavuk göğsü') çözümlemeye çalış."""
    m = AMOUNT_RE.search(chunk)
    qty, unit = None, None
    name_part = chunk
    if m:
        qty = float(m.group(1).replace(",", "."))
        unit = (m.group(2) or "").lower()
        name_part = (chunk[: m.start()] + " " + chunk[m.end():]).strip()
    folded = fold(name_part)
    idx, alias = _find_food(folded)
    result = {"input": chunk, "name": name_part, "grams": None, "options": [], "selected": 0,
              "ask": False, "assumption": "", "source": "bulunamadı"}
    if idx is None:
        return result

    fname, _aliases, opts, default, piece_g = FOODS[idx]
    result.update(name=fname, options=opts, selected=default, source="tablo")

    notes = []
    if qty is not None:
        if unit in ("kg", "kilo"):
            result["grams"] = qty * 1000
        elif unit in ("lt", "litre", "l"):
            result["grams"] = qty * 1000
            notes.append("1 ml ≈ 1 g kabul edildi")
        elif unit in ("adet", "tane", "dilim") or (not unit and qty < 20):
            if piece_g:
                result["grams"] = qty * piece_g
                notes.append(f"1 adet ≈ {piece_g:g} g varsayıldı")
            else:
                result["source"] = "bulunamadı"  # adet ağırlığı bilinmiyor -> AI'ya bırak
                return result
        else:
            result["grams"] = qty
            if unit == "ml":
                notes.append("1 ml ≈ 1 g kabul edildi")
    else:
        if piece_g:
            result["grams"] = piece_g
            notes.append(f"miktar yok, 1 adet ≈ {piece_g:g} g varsayıldı")
        else:
            result["source"] = "bulunamadı"
            return result

    if len(opts) > 1:
        kind = _detect_kind(fold(chunk).replace(alias, " "))
        if kind:
            for i, o in enumerate(opts):
                if o["kind"] == kind:
                    result["selected"] = i
        else:
            result["ask"] = True
            states = " / ".join(o["state"] for o in opts)
            notes.append(f"Hal belirtilmedi: '{opts[default]['state']}' varsayıldı ({states}) — lütfen seç")
    result["assumption"] = "; ".join(notes)
    return result


def parse_text(text: str) -> list[dict]:
    return [parse_line(c) for c in split_items(text)]
