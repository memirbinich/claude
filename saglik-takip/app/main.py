"""Kişisel beslenme / uyku / antrenman takip uygulaması — FastAPI sunucusu."""
import base64
import hashlib
import hmac
import os
import secrets
import time
from datetime import date, datetime, timedelta
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

from fastapi import FastAPI, HTTPException, Request  # noqa: E402
from fastapi.responses import FileResponse, JSONResponse  # noqa: E402
from fastapi.staticfiles import StaticFiles  # noqa: E402
from pydantic import BaseModel, Field  # noqa: E402

from . import ai, db, foods  # noqa: E402

STATIC_DIR = Path(__file__).resolve().parent / "static"
MEALS = ["Kahvaltı", "Öğle", "Akşam", "Ara öğün"]
STIM_KINDS = ["kahve", "enerji", "nikotin"]
CAFFEINE = ("kahve", "enerji")
LATE_CAFFEINE_HOUR = 14  # haftalık özette "14:00 sonrası kafein" ayrımı için

app = FastAPI(title="Takip", docs_url=None, redoc_url=None, openapi_url=None)
db.init_db()


# ---------------------------------------------------------------- kimlik doğrulama
def _secret() -> bytes:
    s = os.getenv("SECRET_KEY")
    if s:
        return s.encode()
    f = db.DATA_DIR / ".secret"
    if not f.exists():
        f.write_text(secrets.token_hex(32))
    return f.read_text().strip().encode()


SECRET = _secret()
PIN = os.getenv("APP_PIN", "")
COOKIE = "takip_oturum"
_fails: dict[str, list[float]] = {}


def _token() -> str:
    # PIN değişirse eski oturumlar da geçersiz olur
    return hmac.new(SECRET, ("ok:" + PIN).encode(), hashlib.sha256).hexdigest()


@app.middleware("http")
async def auth_mw(request: Request, call_next):
    path = request.url.path
    if path.startswith("/api/") and path != "/api/login":
        tok = request.cookies.get(COOKIE, "")
        if not PIN or not hmac.compare_digest(tok, _token()):
            return JSONResponse({"detail": "Giriş gerekli"}, status_code=401)
    return await call_next(request)


class LoginIn(BaseModel):
    pin: str


@app.post("/api/login")
def login(body: LoginIn, request: Request):
    if not PIN:
        raise HTTPException(500, "APP_PIN .env içinde tanımlı değil")
    ip = request.client.host if request.client else "?"
    now = time.time()
    recent = [t for t in _fails.get(ip, []) if now - t < 300]
    if len(recent) >= 5:
        raise HTTPException(429, "Çok fazla hatalı deneme. 5 dakika sonra tekrar dene.")
    if not hmac.compare_digest(body.pin.strip(), PIN):
        recent.append(now)
        _fails[ip] = recent
        raise HTTPException(401, "PIN hatalı")
    _fails.pop(ip, None)
    resp = JSONResponse({"ok": True})
    resp.set_cookie(COOKIE, _token(), max_age=60 * 60 * 24 * 365, httponly=True, samesite="strict")
    return resp


@app.post("/api/logout")
def logout():
    resp = JSONResponse({"ok": True})
    resp.delete_cookie(COOKIE)
    return resp


# ---------------------------------------------------------------- yardımcılar
def _d(s: str | None) -> date:
    if not s:
        return date.today()
    try:
        return date.fromisoformat(s)
    except ValueError:
        raise HTTPException(400, "Geçersiz tarih")


def _r(x, n=1):
    return round(x, n) if x is not None else None


def _avg(xs):
    xs = [x for x in xs if x is not None]
    return sum(xs) / len(xs) if xs else None


def _food_totals(con, day: str) -> dict:
    r = con.execute(
        "SELECT COALESCE(SUM(kcal),0) k, COALESCE(SUM(protein),0) p, COALESCE(SUM(carb),0) c, "
        "COALESCE(SUM(fat),0) f, COUNT(*) n FROM food_entries WHERE date=?", (day,)).fetchone()
    return {"kcal": r["k"], "protein": r["p"], "carb": r["c"], "fat": r["f"], "count": r["n"]}


# ---------------------------------------------------------------- ayarlar
@app.get("/api/settings")
def get_settings():
    with db.connect() as con:
        s = db.get_settings(con)
    s["ai_available"] = ai.available()
    s["meals"] = MEALS
    return s


class SettingsIn(BaseModel):
    kcal_goal: float = Field(gt=0)
    protein_goal: float = Field(ge=0)
    carb_goal: float = Field(ge=0)
    fat_goal: float = Field(ge=0)
    workout_days: list[str]
    supplements: list[str]


@app.put("/api/settings")
def put_settings(body: SettingsIn):
    vals = {
        "kcal_goal": str(body.kcal_goal), "protein_goal": str(body.protein_goal),
        "carb_goal": str(body.carb_goal), "fat_goal": str(body.fat_goal),
        "workout_days": ",".join(d.strip().replace(",", " ") for d in body.workout_days if d.strip()),
        "supplements": ",".join(d.strip().replace(",", " ") for d in body.supplements if d.strip()),
    }
    with db.connect() as con:
        for k, v in vals.items():
            con.execute("INSERT OR REPLACE INTO settings(key, value) VALUES (?, ?)", (k, v))
    return get_settings()


# ---------------------------------------------------------------- yemek
@app.get("/api/food/{day}")
def food_day(day: str):
    d = _d(day).isoformat()
    with db.connect() as con:
        entries = db.rows(con, "SELECT * FROM food_entries WHERE date=? ORDER BY id", (d,))
        totals = _food_totals(con, d)
        goals = db.get_settings(con)
    by_meal = {m: [] for m in MEALS}
    for e in entries:
        by_meal.setdefault(e["meal"], []).append(e)
    meals = []
    for m, es in by_meal.items():
        if es or m in MEALS:
            meals.append({
                "meal": m, "entries": es,
                "kcal": sum(e["kcal"] for e in es), "protein": sum(e["protein"] for e in es),
                "carb": sum(e["carb"] for e in es), "fat": sum(e["fat"] for e in es),
            })
    return {"date": d, "meals": meals, "totals": totals, "goals": {
        k: goals[k] for k in ("kcal_goal", "protein_goal", "carb_goal", "fat_goal")}}


class ParseIn(BaseModel):
    text: str = Field(min_length=1, max_length=2000)


@app.post("/api/food/parse")
def food_parse(body: ParseIn):
    items = foods.parse_text(body.text)
    missing = [i for i, it in enumerate(items) if it["source"] == "bulunamadı"]
    ai_error = None
    if missing:
        if ai.available():
            try:
                ai_items = ai.parse_foods([items[i]["input"] for i in missing])
                for i, ai_it in zip(missing, ai_items):
                    items[i] = ai_it
            except ai.AIError as e:
                ai_error = str(e)
        else:
            ai_error = "Bazı besinler yerel tabloda yok ve API anahtarı tanımlı değil. Değerleri elle girebilirsin."
    return {"items": items, "ai_error": ai_error}


class PhotoIn(BaseModel):
    image: str  # data URL (istemci tarafında küçültülmüş JPEG)
    note: str = ""


@app.post("/api/food/photo")
def food_photo(body: PhotoIn):
    if not body.image.startswith("data:image/") or ";base64," not in body.image:
        raise HTTPException(400, "Geçersiz görsel")
    header, b64 = body.image.split(",", 1)
    media_type = header[5:].split(";")[0]
    if media_type not in ("image/jpeg", "image/png", "image/webp", "image/gif"):
        raise HTTPException(400, "Desteklenmeyen görsel türü")
    if len(b64) > 7_000_000:
        raise HTTPException(413, "Görsel çok büyük")
    try:
        base64.b64decode(b64, validate=True)
    except Exception:
        raise HTTPException(400, "Görsel çözümlenemedi")
    try:
        return ai.analyze_photo(b64, media_type, body.note.strip()[:500])
    except ai.AIError as e:
        raise HTTPException(502, str(e))


class EntryIn(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    grams: float | None = None
    kcal: float = Field(ge=0)
    protein: float = Field(ge=0)
    carb: float = Field(ge=0)
    fat: float = Field(ge=0)
    source: str = "manuel"
    note: str | None = None


class EntriesIn(BaseModel):
    date: str
    meal: str
    items: list[EntryIn]


@app.post("/api/food/entries")
def add_entries(body: EntriesIn):
    d = _d(body.date).isoformat()
    with db.connect() as con:
        for it in body.items:
            con.execute(
                "INSERT INTO food_entries(date, meal, name, grams, kcal, protein, carb, fat, source, note) "
                "VALUES (?,?,?,?,?,?,?,?,?,?)",
                (d, body.meal, it.name.strip(), it.grams, it.kcal, it.protein, it.carb, it.fat,
                 it.source, it.note))
    return {"ok": True}


class EntryUpdate(EntryIn):
    meal: str


@app.put("/api/food/entries/{eid}")
def update_entry(eid: int, body: EntryUpdate):
    with db.connect() as con:
        con.execute(
            "UPDATE food_entries SET meal=?, name=?, grams=?, kcal=?, protein=?, carb=?, fat=?, note=? WHERE id=?",
            (body.meal, body.name, body.grams, body.kcal, body.protein, body.carb, body.fat, body.note, eid))
    return {"ok": True}


@app.delete("/api/food/entries/{eid}")
def delete_entry(eid: int):
    with db.connect() as con:
        con.execute("DELETE FROM food_entries WHERE id=?", (eid,))
    return {"ok": True}


# ---------------------------------------------------------------- favoriler
@app.get("/api/favorites")
def list_favorites():
    with db.connect() as con:
        return db.rows(con, "SELECT * FROM favorites ORDER BY name COLLATE NOCASE")


@app.post("/api/favorites")
def add_favorite(body: EntryIn):
    with db.connect() as con:
        con.execute("INSERT INTO favorites(name, grams, kcal, protein, carb, fat) VALUES (?,?,?,?,?,?)",
                    (body.name.strip(), body.grams, body.kcal, body.protein, body.carb, body.fat))
    return {"ok": True}


@app.delete("/api/favorites/{fid}")
def delete_favorite(fid: int):
    with db.connect() as con:
        con.execute("DELETE FROM favorites WHERE id=?", (fid,))
    return {"ok": True}


class FavAddIn(BaseModel):
    date: str
    meal: str


@app.post("/api/favorites/{fid}/add")
def favorite_to_day(fid: int, body: FavAddIn):
    d = _d(body.date).isoformat()
    with db.connect() as con:
        f = con.execute("SELECT * FROM favorites WHERE id=?", (fid,)).fetchone()
        if not f:
            raise HTTPException(404, "Favori bulunamadı")
        con.execute(
            "INSERT INTO food_entries(date, meal, name, grams, kcal, protein, carb, fat, source) "
            "VALUES (?,?,?,?,?,?,?,?, 'favori')",
            (d, body.meal, f["name"], f["grams"], f["kcal"], f["protein"], f["carb"], f["fat"]))
    return {"ok": True}


# ---------------------------------------------------------------- uyku
class SleepIn(BaseModel):
    wake_date: str
    bed: str   # "23:30"
    wake: str  # "07:15"


def _hm(s: str):
    try:
        h, m = s.split(":")[:2]
        return int(h), int(m)
    except Exception:
        raise HTTPException(400, "Saat biçimi SS:DD olmalı")


@app.post("/api/sleep")
def add_sleep(body: SleepIn):
    wd = _d(body.wake_date)
    bh, bm = _hm(body.bed)
    wh, wm = _hm(body.wake)
    wake_dt = datetime(wd.year, wd.month, wd.day, wh, wm)
    bed_dt = datetime(wd.year, wd.month, wd.day, bh, bm)
    if bed_dt >= wake_dt:
        bed_dt -= timedelta(days=1)
    minutes = int((wake_dt - bed_dt).total_seconds() // 60)
    with db.connect() as con:
        con.execute(
            "INSERT INTO sleep(wake_date, bed_at, wake_at, minutes) VALUES (?,?,?,?) "
            "ON CONFLICT(wake_date) DO UPDATE SET bed_at=excluded.bed_at, wake_at=excluded.wake_at, "
            "minutes=excluded.minutes",
            (wd.isoformat(), bed_dt.isoformat(timespec="minutes"), wake_dt.isoformat(timespec="minutes"), minutes))
    return {"ok": True, "minutes": minutes}


@app.get("/api/sleep")
def list_sleep(date: str | None = None):
    end = _d(date)
    start7 = end - timedelta(days=6)
    with db.connect() as con:
        recent = db.rows(con, "SELECT * FROM sleep WHERE wake_date<=? ORDER BY wake_date DESC LIMIT 30",
                         (end.isoformat(),))
    by_date = {r["wake_date"]: r for r in recent}
    last7 = []
    for i in range(7):
        d = (start7 + timedelta(days=i)).isoformat()
        last7.append({"date": d, "minutes": by_date[d]["minutes"] if d in by_date else None})
    return {"entries": recent, "last7": last7, "avg7": _avg([x["minutes"] for x in last7])}


@app.delete("/api/sleep/{sid}")
def delete_sleep(sid: int):
    with db.connect() as con:
        con.execute("DELETE FROM sleep WHERE id=?", (sid,))
    return {"ok": True}


# ---------------------------------------------------------------- hareketler & antrenman
class ExerciseIn(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    days: list[str] = []


@app.get("/api/exercises")
def list_exercises():
    with db.connect() as con:
        ex = db.rows(con, "SELECT * FROM exercises WHERE active=1 ORDER BY name COLLATE NOCASE")
    for e in ex:
        e["days"] = [d for d in e["days"].split(",") if d]
    return ex


@app.post("/api/exercises")
def add_exercise(body: ExerciseIn):
    with db.connect() as con:
        con.execute("INSERT INTO exercises(name, days) VALUES (?, ?)",
                    (body.name.strip(), ",".join(body.days)))
    return {"ok": True}


@app.put("/api/exercises/{xid}")
def update_exercise(xid: int, body: ExerciseIn):
    with db.connect() as con:
        con.execute("UPDATE exercises SET name=?, days=? WHERE id=?",
                    (body.name.strip(), ",".join(body.days), xid))
    return {"ok": True}


@app.delete("/api/exercises/{xid}")
def delete_exercise(xid: int):
    # Geçmiş kayıtlar korunsun diye sadece gizlenir
    with db.connect() as con:
        con.execute("UPDATE exercises SET active=0 WHERE id=?", (xid,))
    return {"ok": True}


def _compare(cur: list[dict], prev: list[dict]) -> dict:
    sets = []
    for i, s in enumerate(cur):
        p = prev[i] if i < len(prev) else None
        sets.append({**s, "prev": p,
                     "d_weight": (s["weight"] - p["weight"]) if p else None,
                     "d_reps": (s["reps"] - p["reps"]) if p else None})
    vol = sum(s["weight"] * s["reps"] for s in cur)
    pvol = sum(s["weight"] * s["reps"] for s in prev) if prev else None
    best = max(cur, key=lambda s: (s["weight"], s["reps"])) if cur else None
    pbest = max(prev, key=lambda s: (s["weight"], s["reps"])) if prev else None
    return {
        "sets": sets, "volume": vol, "prev_volume": pvol,
        "d_volume": (vol - pvol) if pvol is not None else None,
        "best": best, "prev_best": pbest,
        "d_best_weight": (best["weight"] - pbest["weight"]) if best and pbest else None,
        "d_best_reps": (best["reps"] - pbest["reps"]) if best and pbest else None,
    }


@app.get("/api/workout/{day}")
def workout_day(day: str):
    d = _d(day).isoformat()
    with db.connect() as con:
        cur = db.rows(con,
                      "SELECT s.*, e.name AS exercise FROM workout_sets s JOIN exercises e ON e.id=s.exercise_id "
                      "WHERE s.date=? ORDER BY s.id", (d,))
        groups: dict[int, dict] = {}
        for s in cur:
            g = groups.setdefault(s["exercise_id"], {"exercise_id": s["exercise_id"], "exercise": s["exercise"],
                                                     "day_name": s["day_name"], "cur": []})
            g["cur"].append(s)
        out = []
        for xid, g in groups.items():
            g["cur"].sort(key=lambda s: (s["set_no"], s["id"]))
            prow = con.execute("SELECT MAX(date) d FROM workout_sets WHERE exercise_id=? AND date<?",
                               (xid, d)).fetchone()
            prev_date = prow["d"]
            prev = db.rows(con, "SELECT * FROM workout_sets WHERE exercise_id=? AND date=? ORDER BY set_no, id",
                           (xid, prev_date)) if prev_date else []
            out.append({"exercise_id": xid, "exercise": g["exercise"], "day_name": g["day_name"],
                        "prev_date": prev_date, **_compare(g["cur"], prev)})
        day_names = sorted({s["day_name"] for s in cur})
    return {"date": d, "day_names": day_names, "exercises": out}


@app.get("/api/workout/last/{xid}")
def last_for_exercise(xid: int, before: str | None = None):
    """Hareketin son seansı — set girerken önceki değerleri göstermek için."""
    b = _d(before).isoformat()
    with db.connect() as con:
        prow = con.execute("SELECT MAX(date) d FROM workout_sets WHERE exercise_id=? AND date<?",
                           (xid, b)).fetchone()
        if not prow["d"]:
            return {"date": None, "sets": []}
        return {"date": prow["d"], "sets": db.rows(
            con, "SELECT set_no, reps, weight FROM workout_sets WHERE exercise_id=? AND date=? ORDER BY set_no, id",
            (xid, prow["d"]))}


class SetIn(BaseModel):
    date: str
    day_name: str = Field(min_length=1)
    exercise_id: int
    reps: int = Field(ge=0, le=1000)
    weight: float = Field(ge=0, le=2000)


@app.post("/api/workout/sets")
def add_set(body: SetIn):
    d = _d(body.date).isoformat()
    with db.connect() as con:
        n = con.execute("SELECT COALESCE(MAX(set_no),0)+1 n FROM workout_sets WHERE date=? AND exercise_id=?",
                        (d, body.exercise_id)).fetchone()["n"]
        con.execute("INSERT INTO workout_sets(date, day_name, exercise_id, set_no, reps, weight) "
                    "VALUES (?,?,?,?,?,?)", (d, body.day_name, body.exercise_id, n, body.reps, body.weight))
    return {"ok": True}


class SetUpdate(BaseModel):
    reps: int = Field(ge=0, le=1000)
    weight: float = Field(ge=0, le=2000)


@app.put("/api/workout/sets/{sid}")
def update_set(sid: int, body: SetUpdate):
    with db.connect() as con:
        con.execute("UPDATE workout_sets SET reps=?, weight=? WHERE id=?", (body.reps, body.weight, sid))
    return {"ok": True}


@app.delete("/api/workout/sets/{sid}")
def delete_set(sid: int):
    with db.connect() as con:
        row = con.execute("SELECT date, exercise_id FROM workout_sets WHERE id=?", (sid,)).fetchone()
        con.execute("DELETE FROM workout_sets WHERE id=?", (sid,))
        if row:  # set numaralarını yeniden sırala
            ids = [r["id"] for r in con.execute(
                "SELECT id FROM workout_sets WHERE date=? AND exercise_id=? ORDER BY set_no, id",
                (row["date"], row["exercise_id"]))]
            for i, x in enumerate(ids, 1):
                con.execute("UPDATE workout_sets SET set_no=? WHERE id=?", (i, x))
    return {"ok": True}


# ---------------------------------------------------------------- kilo
class WeightIn(BaseModel):
    kg: float = Field(gt=20, lt=400)


def _weight_stats(con, end: date) -> dict:
    start = end - timedelta(days=13)
    ws = db.rows(con, "SELECT date, kg FROM body_weight WHERE date BETWEEN ? AND ?",
                 (start.isoformat(), end.isoformat()))
    cut = (end - timedelta(days=6)).isoformat()
    this7 = [w["kg"] for w in ws if w["date"] >= cut]
    prev7 = [w["kg"] for w in ws if w["date"] < cut]
    a, b = _avg(this7), _avg(prev7)
    return {"avg7": _r(a, 2), "prev_avg7": _r(b, 2), "weekly_change": _r(a - b, 2) if a and b else None,
            "n7": len(this7)}


@app.get("/api/weight")
def list_weight(date: str | None = None):
    end = _d(date)
    with db.connect() as con:
        entries = db.rows(con, "SELECT date, kg FROM body_weight WHERE date<=? ORDER BY date DESC LIMIT 60",
                          (end.isoformat(),))
        stats = _weight_stats(con, end)
    return {"entries": entries, **stats}


@app.put("/api/weight/{day}")
def put_weight(day: str, body: WeightIn):
    d = _d(day).isoformat()
    with db.connect() as con:
        con.execute("INSERT OR REPLACE INTO body_weight(date, kg) VALUES (?, ?)", (d, body.kg))
    return {"ok": True}


@app.delete("/api/weight/{day}")
def delete_weight(day: str):
    with db.connect() as con:
        con.execute("DELETE FROM body_weight WHERE date=?", (_d(day).isoformat(),))
    return {"ok": True}


# ---------------------------------------------------------------- supplement
class SuppIn(BaseModel):
    date: str
    name: str


@app.get("/api/supplements/{day}")
def supp_day(day: str):
    d = _d(day).isoformat()
    with db.connect() as con:
        names = db.get_settings(con)["supplements"]
        taken = {r["name"] for r in con.execute("SELECT name FROM supplement_log WHERE date=?", (d,))}
    return [{"name": n, "taken": n in taken} for n in names]


@app.post("/api/supplements/toggle")
def supp_toggle(body: SuppIn):
    d = _d(body.date).isoformat()
    with db.connect() as con:
        cur = con.execute("DELETE FROM supplement_log WHERE date=? AND name=?", (d, body.name))
        if cur.rowcount == 0:
            con.execute("INSERT INTO supplement_log(date, name) VALUES (?, ?)", (d, body.name))
    return supp_day(d)


# ---------------------------------------------------------------- kahve / enerji / nikotin
class StimIn(BaseModel):
    date: str
    kind: str
    time: str | None = None


@app.get("/api/stimulants/{day}")
def stim_day(day: str):
    d = _d(day).isoformat()
    with db.connect() as con:
        return db.rows(con, "SELECT * FROM stimulants WHERE date=? ORDER BY time", (d,))


@app.post("/api/stimulants")
def add_stim(body: StimIn):
    if body.kind not in STIM_KINDS:
        raise HTTPException(400, "Geçersiz tür")
    d = _d(body.date).isoformat()
    t = body.time or datetime.now().strftime("%H:%M")
    h, m = _hm(t)
    with db.connect() as con:
        con.execute("INSERT INTO stimulants(date, time, kind) VALUES (?,?,?)", (d, f"{h:02d}:{m:02d}", body.kind))
    return stim_day(d)


@app.delete("/api/stimulants/{sid}")
def delete_stim(sid: int):
    with db.connect() as con:
        con.execute("DELETE FROM stimulants WHERE id=?", (sid,))
    return {"ok": True}


# ---------------------------------------------------------------- özet
@app.get("/api/summary")
def summary(date: str | None = None):
    today = _d(date)
    t = today.isoformat()
    week = [(today - timedelta(days=i)).isoformat() for i in range(6, -1, -1)]
    with db.connect() as con:
        goals = db.get_settings(con)
        tot = _food_totals(con, t)
        sl = con.execute("SELECT * FROM sleep WHERE wake_date=?", (t,)).fetchone()
        wo = db.rows(con, "SELECT s.day_name, e.name AS exercise FROM workout_sets s "
                          "JOIN exercises e ON e.id=s.exercise_id WHERE s.date=?", (t,))
        supp_taken = {r["name"] for r in con.execute("SELECT name FROM supplement_log WHERE date=?", (t,))}
        stim_today = db.rows(con, "SELECT * FROM stimulants WHERE date=? ORDER BY time", (t,))
        wt = con.execute("SELECT kg FROM body_weight WHERE date=?", (t,)).fetchone()

        # haftalık
        food_days = []
        for d in week:
            ft = _food_totals(con, d)
            if ft["count"]:
                food_days.append(ft)
        sleep_rows = {r["wake_date"]: r for r in db.rows(
            con, "SELECT * FROM sleep WHERE wake_date BETWEEN ? AND ?", (week[0], week[-1]))}
        wo_days = [r["date"] for r in con.execute(
            "SELECT DISTINCT date FROM workout_sets WHERE date BETWEEN ? AND ? ORDER BY date", (week[0], week[-1]))]
        wstats = _weight_stats(con, today)
        weights = {r["date"]: r["kg"] for r in con.execute(
            "SELECT date, kg FROM body_weight WHERE date BETWEEN ? AND ?", (week[0], week[-1]))}

        # uyaran -> o geceki uyku (uyanış tarihi = ertesi gün)
        nights = []
        for k in range(7, 0, -1):  # son 7 gece: uyaranın günü d, uyanış d+1 (en son: dün gece -> bugün)
            d = (today - timedelta(days=k)).isoformat()
            wake = (today - timedelta(days=k - 1)).isoformat()
            st = db.rows(con, "SELECT * FROM stimulants WHERE date=? ORDER BY time", (d,))
            s = con.execute("SELECT * FROM sleep WHERE wake_date=?", (wake,)).fetchone()
            caf = [x for x in st if x["kind"] in CAFFEINE]
            last_caf = caf[-1]["time"] if caf else None
            gap = None
            if last_caf and s:
                lc = datetime.fromisoformat(f"{d}T{last_caf}")
                gap = round((datetime.fromisoformat(s["bed_at"]) - lc).total_seconds() / 3600, 1)
            nights.append({
                "date": d, "caffeine": len(caf), "nicotine": sum(1 for x in st if x["kind"] == "nikotin"),
                "last_caffeine": last_caf, "last_nicotine": next(
                    (x["time"] for x in reversed(st) if x["kind"] == "nikotin"), None),
                "sleep_minutes": s["minutes"] if s else None, "bed_at": s["bed_at"][11:16] if s else None,
                "caffeine_to_bed_h": gap,
            })

    late = [n["sleep_minutes"] for n in nights
            if n["last_caffeine"] and int(n["last_caffeine"][:2]) >= LATE_CAFFEINE_HOUR]
    not_late = [n["sleep_minutes"] for n in nights
                if not (n["last_caffeine"] and int(n["last_caffeine"][:2]) >= LATE_CAFFEINE_HOUR)]
    sleep_week = [sleep_rows[d]["minutes"] for d in week if d in sleep_rows]
    return {
        "date": t,
        "today": {
            "kcal": tot["kcal"], "protein": tot["protein"], "carb": tot["carb"], "fat": tot["fat"],
            "kcal_left": goals["kcal_goal"] - tot["kcal"], "protein_left": goals["protein_goal"] - tot["protein"],
            "goals": {k: goals[k] for k in ("kcal_goal", "protein_goal", "carb_goal", "fat_goal")},
            "sleep": dict(sl) if sl else None,
            "workout": {"day_names": sorted({w["day_name"] for w in wo}),
                        "exercises": len({w["exercise"] for w in wo}), "sets": len(wo)},
            "supplements": [{"name": n, "taken": n in supp_taken} for n in goals["supplements"]],
            "stimulants": stim_today,
            "weight": wt["kg"] if wt else None,
        },
        "week": {
            "from": week[0], "to": week[-1],
            "avg_kcal": _r(_avg([f["kcal"] for f in food_days]), 0),
            "avg_protein": _r(_avg([f["protein"] for f in food_days]), 0),
            "food_days": len(food_days),
            "avg_sleep": _r(_avg(sleep_week), 0), "sleep_days": len(sleep_week),
            "workouts": len(wo_days), "workout_dates": wo_days,
            "weight": wstats, "weights": [{"date": d, "kg": weights.get(d)} for d in week],
            "nights": nights,
            "late_caffeine_hour": LATE_CAFFEINE_HOUR,
            "sleep_after_late_caffeine": _r(_avg(late), 0), "n_late": len([x for x in late if x is not None]),
            "sleep_other": _r(_avg(not_late), 0), "n_other": len([x for x in not_late if x is not None]),
        },
    }


# ---------------------------------------------------------------- statik dosyalar
@app.get("/")
def index():
    return FileResponse(STATIC_DIR / "index.html", headers={"Cache-Control": "no-cache"})


app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")
