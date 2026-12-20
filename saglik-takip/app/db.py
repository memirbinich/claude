"""SQLite veri katmanı. Tek dosya: data/takip.db"""
import sqlite3
from contextlib import contextmanager
from pathlib import Path

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
DB_PATH = DATA_DIR / "takip.db"

DEFAULT_SETTINGS = {
    "kcal_goal": "2250",
    "protein_goal": "170",
    "carb_goal": "235",
    "fat_goal": "70",
    "workout_days": "Üst A,Alt A,Üst B,Alt B",
    "supplements": "Creatine,D3K2,Multivitamin,Çinko",
}

SCHEMA = """
CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS food_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    meal TEXT NOT NULL,
    name TEXT NOT NULL,
    grams REAL,
    kcal REAL NOT NULL DEFAULT 0,
    protein REAL NOT NULL DEFAULT 0,
    carb REAL NOT NULL DEFAULT 0,
    fat REAL NOT NULL DEFAULT 0,
    source TEXT NOT NULL DEFAULT 'manuel',
    note TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);
CREATE INDEX IF NOT EXISTS idx_food_date ON food_entries(date);
CREATE TABLE IF NOT EXISTS favorites (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    grams REAL,
    kcal REAL NOT NULL DEFAULT 0,
    protein REAL NOT NULL DEFAULT 0,
    carb REAL NOT NULL DEFAULT 0,
    fat REAL NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS sleep (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    wake_date TEXT NOT NULL UNIQUE,
    bed_at TEXT NOT NULL,
    wake_at TEXT NOT NULL,
    minutes INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS exercises (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    days TEXT NOT NULL DEFAULT '',
    active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS workout_sets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    day_name TEXT NOT NULL,
    exercise_id INTEGER NOT NULL REFERENCES exercises(id),
    set_no INTEGER NOT NULL,
    reps INTEGER NOT NULL,
    weight REAL NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);
CREATE INDEX IF NOT EXISTS idx_sets_date ON workout_sets(date);
CREATE INDEX IF NOT EXISTS idx_sets_ex ON workout_sets(exercise_id, date);
CREATE TABLE IF NOT EXISTS body_weight (
    date TEXT PRIMARY KEY,
    kg REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS supplement_log (
    date TEXT NOT NULL,
    name TEXT NOT NULL,
    PRIMARY KEY (date, name)
);
CREATE TABLE IF NOT EXISTS stimulants (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    time TEXT NOT NULL,
    kind TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_stim_date ON stimulants(date);
"""


def init_db() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    with connect() as con:
        con.executescript(SCHEMA)
        for k, v in DEFAULT_SETTINGS.items():
            con.execute("INSERT OR IGNORE INTO settings(key, value) VALUES (?, ?)", (k, v))


@contextmanager
def connect():
    con = sqlite3.connect(DB_PATH)
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA foreign_keys = ON")
    try:
        yield con
        con.commit()
    finally:
        con.close()


def rows(con, sql, params=()):
    return [dict(r) for r in con.execute(sql, params).fetchall()]


def get_settings(con) -> dict:
    s = {r["key"]: r["value"] for r in con.execute("SELECT key, value FROM settings")}
    return {
        "kcal_goal": float(s["kcal_goal"]),
        "protein_goal": float(s["protein_goal"]),
        "carb_goal": float(s["carb_goal"]),
        "fat_goal": float(s["fat_goal"]),
        "workout_days": [d.strip() for d in s["workout_days"].split(",") if d.strip()],
        "supplements": [d.strip() for d in s["supplements"].split(",") if d.strip()],
    }
