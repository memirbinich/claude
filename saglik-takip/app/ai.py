"""Anthropic API çağrıları. Anahtar .env içindeki ANTHROPIC_API_KEY'den okunur."""
import json
import os

import anthropic

MODEL = os.getenv("ANTHROPIC_MODEL", "claude-opus-5-5")

_client = None


def available() -> bool:
    return bool(os.getenv("ANTHROPIC_API_KEY"))


def client() -> anthropic.Anthropic:
    global _client
    if _client is None:
        _client = anthropic.Anthropic(api_key=os.getenv("ANTHROPIC_API_KEY"), timeout=120)
    return _client


class AIError(Exception):
    pass


_MACRO = {
    "type": "object",
    "properties": {
        "kcal": {"type": "number"},
        "protein": {"type": "number"},
        "carb": {"type": "number"},
        "fat": {"type": "number"},
    },
    "required": ["kcal", "protein", "carb", "fat"],
    "additionalProperties": False,
}

_RANGE = {
    "type": "object",
    "properties": {"min": {"type": "number"}, "max": {"type": "number"}},
    "required": ["min", "max"],
    "additionalProperties": False,
}

TEXT_SCHEMA = {
    "type": "object",
    "properties": {
        "items": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "input": {"type": "string"},
                    "name": {"type": "string"},
                    "grams": {"type": "number"},
                    "state": {"type": "string"},
                    "state_ambiguous": {"type": "boolean"},
                    "per100": _MACRO,
                    "alt_state": {"type": "string"},
                    "alt_per100": _MACRO,
                    "note": {"type": "string"},
                },
                "required": ["input", "name", "grams", "state", "state_ambiguous",
                             "per100", "alt_state", "alt_per100", "note"],
                "additionalProperties": False,
            },
        }
    },
    "required": ["items"],
    "additionalProperties": False,
}

PHOTO_SCHEMA = {
    "type": "object",
    "properties": {
        "is_food": {"type": "boolean"},
        "items": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "name": {"type": "string"},
                    "grams": {"type": "number"},
                    "kcal": {"type": "number"},
                    "protein": {"type": "number"},
                    "carb": {"type": "number"},
                    "fat": {"type": "number"},
                },
                "required": ["name", "grams", "kcal", "protein", "carb", "fat"],
                "additionalProperties": False,
            },
        },
        "kcal_range": _RANGE,
        "protein_range": _RANGE,
        "carb_range": _RANGE,
        "fat_range": _RANGE,
        "assumptions": {"type": "array", "items": {"type": "string"}},
        "questions": {"type": "array", "items": {"type": "string"}},
    },
    "required": ["is_food", "items", "kcal_range", "protein_range", "carb_range",
                 "fat_range", "assumptions", "questions"],
    "additionalProperties": False,
}

TEXT_SYSTEM = (
    "Sen bir besin değeri veri asistanısın. Kullanıcı yediği besinleri Türkçe serbest metinle yazar. "
    "Her parça için Türkçe besin adını, gram miktarını ve 100 g başına yaklaşık kcal/protein/karbonhidrat/yağ "
    "değerlerini ver. Miktar adet/porsiyon olarak verildiyse makul bir gram tahmini yap ve bunu note alanına yaz. "
    "Besin hem çiğ/kuru hem pişmiş tartılabilecek bir şeyse (et, tavuk, makarna, pirinç, bakliyat vb.) ve metinde hal "
    "belirtilmemişse state_ambiguous=true yap, state'e varsayımını ('pişmiş' veya 'çiğ'/'kuru'), alt_state'e diğer hali, "
    "alt_per100'e diğer halin değerlerini yaz. Hal belirtilmişse veya anlamlı değilse alt_state boş string ve "
    "alt_per100 sıfır olsun. Sağlık tavsiyesi verme; sadece veri döndür. Notlar Türkçe ve kısa olsun."
)

PHOTO_SYSTEM = (
    "Sen bir besin değeri tahmin asistanısın. Fotoğraftaki tabakta/öğünde görünen yiyecekleri tanı, her birinin "
    "porsiyonunu gram olarak tahmin et ve toplam kcal, protein, karbonhidrat, yağ değerlerini hesapla. "
    "Tabak boyutu, çatal/kaşık gibi referans nesneleri kullan. Her makro için gerçekçi bir belirsizlik aralığı ver "
    "(min-max, toplam öğün için). Varsayımlarını (pişirme yöntemi, yağ miktarı, sos, çiğ/pişmiş vb.) assumptions "
    "listesine kısa Türkçe cümlelerle yaz. Tahmini önemli ölçüde değiştirecek belirsizlikler varsa (örn. kızartma mı "
    "ızgara mı, tam yağlı mı) kullanıcıya sorulacak kısa soruları questions listesine yaz. Fotoğrafta yiyecek yoksa "
    "is_food=false ve items boş dön. Sağlık tavsiyesi verme; sadece veri döndür. Tüm metinler Türkçe olsun."
)


def _call(system: str, content, schema: dict) -> dict:
    if not available():
        raise AIError("ANTHROPIC_API_KEY .env içinde tanımlı değil.")
    try:
        resp = client().beta.messages.create(
            model=MODEL,
            max_tokens=16000,
            system=system,
            messages=[{"role": "user", "content": content}],
            output_config={"effort": "medium", "format": {"type": "json_schema", "schema": schema}},
            # Güvenlik filtresi isteği reddederse sunucu tarafında uygun modele düş.
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",
        )
    except anthropic.AuthenticationError:
        raise AIError("API anahtarı geçersiz (.env içindeki ANTHROPIC_API_KEY).")
    except anthropic.RateLimitError:
        raise AIError("API hız sınırına takıldı, biraz sonra tekrar dene.")
    except anthropic.APIConnectionError:
        raise AIError("Anthropic API'ye bağlanılamadı (internet bağlantısını kontrol et).")
    except anthropic.APIStatusError as e:
        raise AIError(f"API hatası ({e.status_code}): {e.message}")

    if resp.stop_reason == "refusal":
        raise AIError("Model bu isteği yanıtlamadı.")
    if resp.stop_reason == "max_tokens":
        raise AIError("Yanıt yarıda kesildi, tekrar dene.")
    text = next((b.text for b in resp.content if b.type == "text"), None)
    if not text:
        raise AIError("Modelden boş yanıt geldi.")
    return json.loads(text)


def parse_foods(chunks: list[str]) -> list[dict]:
    """Yerel tabloda bulunamayan parçaları API ile çözümle; foods.parse_line ile aynı biçimde döner."""
    data = _call(TEXT_SYSTEM, "Besinler (her satır bir parça):\n" + "\n".join(chunks), TEXT_SCHEMA)
    out = []
    for it in data["items"]:
        options = [{"state": it["state"] if it["state_ambiguous"] or it["alt_state"] else "",
                    "kind": "ai", "per100": it["per100"]}]
        if it["alt_state"]:
            options.append({"state": it["alt_state"], "kind": "ai", "per100": it["alt_per100"]})
        notes = [it["note"]] if it["note"] else []
        if it["state_ambiguous"]:
            notes.append(f"Hal belirtilmedi: '{it['state']}' varsayıldı — lütfen seç")
        out.append({
            "input": it["input"], "name": it["name"], "grams": it["grams"],
            "options": options, "selected": 0, "ask": bool(it["state_ambiguous"]),
            "assumption": "; ".join(notes), "source": "ai",
        })
    return out


def analyze_photo(b64: str, media_type: str, note: str = "") -> dict:
    content = [
        {"type": "image", "source": {"type": "base64", "media_type": media_type, "data": b64}},
        {"type": "text", "text": "Bu öğünü analiz et." + (f" Kullanıcının notu: {note}" if note else "")},
    ]
    return _call(PHOTO_SYSTEM, content, PHOTO_SCHEMA)
