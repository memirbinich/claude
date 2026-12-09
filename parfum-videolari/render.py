#!/usr/bin/env python3
"""Yüzsüz parfüm videoları için otomatik render pipeline'ı.

scripts/<video_id>.json dosyalarını okuyup output/<video_id>.mp4 üretir.
Kullanım:
    python3 render.py M1 A2         # belirli videolar
    python3 render.py --all         # scripts/ içindeki tüm videolar
"""
import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import urllib.error
import urllib.request
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent
SCRIPTS_DIR = ROOT / "scripts"
CLIPS_DIR = ROOT / "clips"
AUDIO_VO_DIR = ROOT / "audio" / "vo"
AUDIO_MUSIC_DIR = ROOT / "audio" / "music"
FONTS_DIR = ROOT / "fonts"
OUTPUT_DIR = ROOT / "output"
TMP_ROOT = ROOT / ".tmp"
STAGE_BG = ROOT / "assets" / "bg" / "stage_bg.png"
CUTOUTS_DIR = ROOT / "assets" / "products" / "cutouts"
ICONS_DIR = ROOT / "assets" / "icons"
INGREDIENTS_DIR = ROOT / "assets" / "ingredients"

WIDTH, HEIGHT, FPS = 1080, 1920, 30
WORDS_PER_SEC = 2.5
MIN_SCENE_DUR = 1.2
SCENE_GAP = 0.12  # sahneler arası küçük nefes payı (sn)
SPEECH_SPEEDUP = 1.12  # video "yavaş" geri bildirimi üzerine: tüm VO sesi bu kadar hızlandırılır (pitch korunur, atempo)
SPEEDUP_ENGINES = {"gtts", "edge-tts"}  # Piper/OpenAI zaten doğal tempoda; üstüne hızlandırma eklemek "akıcılığı" bozuyordu

DEFAULT_VOICE = "tr-TR-AhmetNeural"
TTS_RATE = "+8%"

PIPER_MODEL = ROOT / ".tts_models" / "tr_TR-dfki-medium.onnx"
PIPER_CONFIG = ROOT / ".tts_models" / "tr_TR-dfki-medium.onnx.json"

FONT_NAME = "Montserrat ExtraBold"
SAFE_RIGHT_PX = 140          # altyazı bu şeride girmesin
SAFE_BOTTOM_FRAC = 0.20      # altyazı ekranın alt %20'sine girmesin
CAPTION_MARGIN_R = SAFE_RIGHT_PX + 40
CAPTION_MARGIN_L = 60
CAPTION_MARGIN_V_FROM_BOTTOM = int(HEIGHT * SAFE_BOTTOM_FRAC) + 40


def run(cmd, **kw):
    kw.setdefault("check", True)
    kw.setdefault("stdout", subprocess.PIPE)
    kw.setdefault("stderr", subprocess.STDOUT)
    return subprocess.run(cmd, **kw)


def ffprobe_duration(path: Path) -> float:
    out = run([
        "ffprobe", "-v", "error", "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1", str(path),
    ]).stdout.decode().strip()
    return float(out)


def escape_ass(text: str) -> str:
    return text.replace("\\", "\\\\").replace("\n", "\\N")


PLACEHOLDER_RE = re.compile(r"\s*[·•]?\s*\[[^\]\n]+\]\s*(?:TL)?")


def strip_placeholders(text):
    """Script henüz [FİYAT] gibi doldurulmamış köşeli parantezli bir yer tutucu
    içeriyorsa, bunu ekranda kırık görünen ham metin olarak göstermek yerine
    temizler (ör. 'TATLI · KHAMRAH · [FİYAT] TL' -> 'TATLI · KHAMRAH').
    Sonuç boşsa None döner."""
    if not text:
        return text
    cleaned = PLACEHOLDER_RE.sub("", text)
    cleaned = re.sub(r"^\s*[·•]\s*|\s*[·•]\s*$", "", cleaned)
    cleaned = re.sub(r"\s{2,}", " ", cleaned).strip()
    return cleaned or None


SRT_TIME_RE = re.compile(r"(\d+):(\d+):(\d+)[,.](\d+)")


def _srt_time_to_sec(ts: str) -> float:
    m = SRT_TIME_RE.match(ts.strip())
    h, mi, s, ms = m.groups()
    return int(h) * 3600 + int(mi) * 60 + int(s) + int(ms) / (10 ** len(ms))


def parse_srt_word_boundaries(srt_path: Path):
    """edge-tts'in --write-subtitles çıktısından kelime kelime zamanlama döndürür."""
    text = srt_path.read_text(encoding="utf-8")
    blocks = re.split(r"\r?\n\r?\n", text.strip())
    words = []
    for block in blocks:
        lines = [l for l in block.splitlines() if l.strip()]
        if len(lines) < 2:
            continue
        time_line = None
        content_lines = []
        for i, line in enumerate(lines):
            if "-->" in line:
                time_line = line
                content_lines = lines[i + 1:]
                break
        if time_line is None:
            continue
        start_s, end_s = [p.strip() for p in time_line.split("-->")]
        start = _srt_time_to_sec(start_s)
        end = _srt_time_to_sec(end_s)
        content = " ".join(content_lines).strip()
        if content:
            words.append((start, end, content))
    return words


def estimate_word_boundaries(text: str, duration: float):
    tokens = text.split()
    if not tokens:
        return []
    per = duration / len(tokens)
    out = []
    for i, tok in enumerate(tokens):
        out.append((i * per, (i + 1) * per, tok))
    return out


PUNCT_CHUNK_RE = re.compile(r"[^.,:;?!]+[.,:;?!]|[^.,:;?!]+$")


def split_into_punct_chunks(text: str):
    """Metni nokta/virgül/iki nokta/soru/ünlem gibi işaretlerden böler.
    Speechma gibi bir TTS her işaretten sonra kısa bir duraklama yapar;
    bu da ses dosyasındaki gerçek sessizlik aralıklarıyla eşleştirilecek
    'doğal' metin parçalarını verir."""
    return [p.strip() for p in PUNCT_CHUNK_RE.findall(text) if p.strip()]


def detect_silence_gaps(path: Path, noise_db: float = -30.0, min_dur: float = 0.08):
    """ffmpeg silencedetect ile sessizlik aralıklarını (start, end) olarak döner."""
    try:
        out = run([
            "ffmpeg", "-i", str(path),
            "-af", f"silencedetect=noise={noise_db}dB:d={min_dur}",
            "-f", "null", "-",
        ], check=False).stdout.decode(errors="ignore")
    except Exception:  # noqa: BLE001
        return []
    starts = [float(m) for m in re.findall(r"silence_start:\s*(-?[0-9.]+)", out)]
    end_dur_pairs = re.findall(r"silence_end:\s*(-?[0-9.]+)\s*\|\s*silence_duration:\s*(-?[0-9.]+)", out)
    ends = [float(e) for e, _d in end_dur_pairs]
    return list(zip(starts, ends))


def build_timings_from_silence(prerecorded: Path, scenes, total_dur: float):
    """Sahne/kelime zamanlamasını, mp3'teki gerçek sessizlik aralıklarını
    metnin noktalama-parçalarıyla eşleştirerek kurar (oranlı/tahmini bölme
    yerine). Uygun değilse (sessizlik sayısı metinle uyuşmuyorsa) None döner,
    çağıran taraf oranlı tahmine düşer."""
    chunk_meta = []  # (scene_index, chunk_text)
    for i, scene in enumerate(scenes):
        chunks = split_into_punct_chunks(scene["vo"])
        if not chunks:
            chunks = [scene["vo"]]
        for c in chunks:
            chunk_meta.append((i, c))

    if len(chunk_meta) < 2:
        return None

    raw_gaps = detect_silence_gaps(prerecorded)
    interior = [(s, e) for s, e in raw_gaps if s > 0.05 and e < total_dur - 0.05]
    interior.sort(key=lambda g: g[0])

    needed = len(chunk_meta) - 1
    found = len(interior)

    if found > needed:
        # en kısa (muhtemelen gürültü) aralıkları at, zamana göre sırala
        interior.sort(key=lambda g: g[1] - g[0], reverse=True)
        interior = interior[:needed]
        interior.sort(key=lambda g: g[0])
    elif found < needed:
        # eksik aralıkları, aynı sahne içindeki en küçük komşu parçaları
        # birleştirerek telafi et (sahne sınırlarını asla birleştirme)
        deficit = needed - found
        if deficit > 2:
            return None  # fark çok büyük, güvenli tahmine düş
        merges_done = 0
        guard = 0
        while merges_done < deficit and guard < 50:
            guard += 1
            best_idx = None
            best_len = None
            for i in range(len(chunk_meta) - 1):
                si, ti = chunk_meta[i]
                sj, tj = chunk_meta[i + 1]
                if si != sj:
                    continue  # sahne sınırını koru
                total_len = len(ti) + len(tj)
                if best_len is None or total_len < best_len:
                    best_len = total_len
                    best_idx = i
            if best_idx is None:
                return None  # birleştirilecek aynı-sahne komşu kalmadı
            si, ti = chunk_meta[best_idx]
            _sj, tj = chunk_meta[best_idx + 1]
            chunk_meta[best_idx:best_idx + 2] = [(si, f"{ti} {tj}")]
            merges_done += 1
        needed = len(chunk_meta) - 1
        if needed != found:
            return None

    # Sınır noktaları: her aralığın orta noktası
    edges = [0.0] + [(s + e) / 2.0 for s, e in interior] + [total_dur]
    if len(edges) != len(chunk_meta) + 1:
        return None

    scene_chunks = {}
    for idx, (scene_idx, chunk_text) in enumerate(chunk_meta):
        seg_start, seg_end = edges[idx], edges[idx + 1]
        scene_chunks.setdefault(scene_idx, []).append((seg_start, seg_end, chunk_text))

    timings = []
    for i, scene in enumerate(scenes):
        chunks = scene_chunks.get(i)
        if not chunks:
            return None
        scene_start = chunks[0][0]
        scene_end = chunks[-1][1]
        words = []
        for seg_start, seg_end, chunk_text in chunks:
            chunk_dur = max(seg_end - seg_start, 0.01)
            rel_offset = seg_start - scene_start
            for a, b, w in estimate_word_boundaries(chunk_text, chunk_dur):
                words.append((rel_offset + a, rel_offset + b, w))
        timings.append(SceneTiming(scene, i, scene_start, scene_end - scene_start, words))
    return timings


OPENAI_TTS_URL = "https://api.openai.com/v1/audio/speech"
OPENAI_TTS_MODEL = "tts-1"
OPENAI_TTS_VOICE = "onyx"


def synthesize_with_openai(text: str, out_mp3: Path) -> bool:
    """OpenAI TTS (düz HTTPS, edge-tts'in websocket'inin aksine bu ortamın
    proxy'sinden geçer). OPENAI_API_KEY yoksa veya istek başarısız olursa
    False döner."""
    api_key = os.environ.get("OPENAI_API_KEY")
    if not api_key:
        return False
    payload = json.dumps({
        "model": OPENAI_TTS_MODEL,
        "voice": OPENAI_TTS_VOICE,
        "input": text,
    }).encode("utf-8")
    req = urllib.request.Request(
        OPENAI_TTS_URL, data=payload, method="POST",
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            out_mp3.write_bytes(resp.read())
        return out_mp3.exists() and out_mp3.stat().st_size > 0
    except Exception as e:  # noqa: BLE001 - TTS ağ hatası, fallback'e düş
        print(f"  [uyarı] OpenAI TTS başarısız oldu ({e})")
        return False


def synthesize_with_piper(text: str, out_mp3: Path) -> bool:
    """Yerel Piper TTS (tr_TR-dfki-medium, erkek ses). Ağ gerektirmez, API
    maliyeti yok. "Sesi erkek yap" geri bildirimi üzerine gTTS'in (kadın,
    tek ses) önüne, birincil motor olarak eklendi."""
    if not PIPER_MODEL.exists() or not PIPER_CONFIG.exists():
        return False
    out_wav = out_mp3.with_suffix(".piper.wav")
    try:
        run([
            "piper", "-m", str(PIPER_MODEL), "-c", str(PIPER_CONFIG),
            "--sentence-silence", "0.35",
            "-f", str(out_wav),
        ], input=text.encode("utf-8"), timeout=60)
        run(["ffmpeg", "-y", "-i", str(out_wav), str(out_mp3)])
        return out_mp3.exists() and out_mp3.stat().st_size > 0
    except Exception as e:  # noqa: BLE001 - TTS hatası, fallback'e düş
        print(f"  [uyarı] Piper TTS başarısız oldu ({e})")
        return False
    finally:
        out_wav.unlink(missing_ok=True)


def synthesize_with_gtts(text: str, out_mp3: Path) -> bool:
    """Ücretsiz Google Translate TTS (gTTS kütüphanesi). API key gerektirmez,
    düz HTTPS kullanır (edge-tts'in websocket'inin aksine bu ortamda çalışır)."""
    try:
        from gtts import gTTS
        gTTS(text=text, lang="tr").save(str(out_mp3))
        return out_mp3.exists() and out_mp3.stat().st_size > 0
    except Exception as e:  # noqa: BLE001 - TTS ağ hatası, fallback'e düş
        print(f"  [uyarı] gTTS başarısız oldu ({e})")
        return False


def synthesize_scene_vo(text: str, out_mp3: Path, out_srt: Path, voice: str):
    """Seslendirme üretir. Sırayla: yerel Piper (erkek ses, ücretsiz, ağ
    gerektirmez) -> OpenAI TTS (OPENAI_API_KEY varsa) -> ücretsiz gTTS (kadın
    ses, yalnızca Piper de yoksa) -> edge-tts (normal internetli ortamda).
    (ok, has_word_timing) döner — has_word_timing yalnızca edge-tts'in
    kelime-kelime zamanlı SRT çıktısı olduğunda True'dur. Üçüncü değer
    (engine) hangi motorun seslendirdiğini söyler — Piper ve OpenAI zaten
    doğal tempoda konuştuğu için SPEECH_SPEEDUP yalnızca gTTS/edge-tts'e
    uygulanır (bkz. build_scene_audio_and_timing)."""
    if synthesize_with_piper(text, out_mp3):
        return True, False, "piper"
    if synthesize_with_openai(text, out_mp3):
        return True, False, "openai"
    if synthesize_with_gtts(text, out_mp3):
        return True, False, "gtts"
    try:
        run([
            "edge-tts", "--voice", voice, "--rate", TTS_RATE,
            "--text", text,
            "--write-media", str(out_mp3),
            "--write-subtitles", str(out_srt),
        ], timeout=60)
        if out_mp3.exists() and out_mp3.stat().st_size > 0:
            return True, True, "edge-tts"
    except Exception as e:  # noqa: BLE001 - TTS ağ hatası, offline fallback'a düş
        print(f"  [uyarı] edge-tts başarısız oldu ({e})")
    print("  [uyarı] seslendirme üretilemedi; sessiz/sahte süre ile devam ediliyor.")
    return False, False, None


def speed_up_audio(path: Path, factor: float):
    """Verilen ses dosyasını, perdeyi bozmadan (atempo) factor kadar hızlandırıp
    yerine yazar. "Video çok yavaş" geri bildirimi üzerine eklendi — TTS motoru
    ne olursa olsun (gTTS'in sabit bir hız parametresi yok) konuşma hızını
    aynı şekilde artırmak için burada, süre/zamanlama hesaplanmadan ÖNCE
    uygulanır, böylece tüm sahne süreleri zaten hızlandırılmış sesten çıkar."""
    if factor == 1.0:
        return
    tmp_out = path.with_suffix(".sped.mp3")
    run([
        "ffmpeg", "-y", "-i", str(path),
        "-filter:a", f"atempo={factor:.4f}",
        str(tmp_out),
    ])
    tmp_out.replace(path)


def make_silence(out_path: Path, duration: float):
    run([
        "ffmpeg", "-y", "-f", "lavfi",
        "-i", f"anullsrc=r=44100:cl=mono",
        "-t", f"{duration:.3f}",
        "-q:a", "9", str(out_path),
    ])


def load_scripts(ids):
    if ids:
        paths = []
        for vid in ids:
            p = SCRIPTS_DIR / f"{vid}.json"
            if not p.exists():
                print(f"[hata] {p} bulunamadı, atlanıyor.")
                continue
            paths.append(p)
        return paths
    return sorted(SCRIPTS_DIR.glob("*.json"))


class SceneTiming:
    def __init__(self, scene, index, start, duration, words):
        self.scene = scene
        self.index = index
        self.start = start
        self.duration = duration
        self.end = start + duration
        self.words = words  # list of (rel_start, rel_end, text)


def build_scene_audio_and_timing(video_id: str, data: dict, tmp_dir: Path):
    """VO sesini hazırlar, her sahne için global zamanlama ve kelime sınırlarını döner.
    Döndürür: (vo_full_path, list[SceneTiming])
    """
    scenes = data["scenes"]
    prerecorded = AUDIO_VO_DIR / f"{video_id}.mp3"

    if prerecorded.exists():
        print(f"  Mevcut seslendirme kullanılıyor: {prerecorded}")
        total_dur = ffprobe_duration(prerecorded)

        timings = build_timings_from_silence(prerecorded, scenes, total_dur)
        if timings is not None:
            print("  (sahne/kelime zamanlaması mp3'teki gerçek duraklamalara göre hizalandı)")
            return prerecorded, timings

        print("  [uyarı] duraklama hizalaması tutmadı, oranlı tahmine düşülüyor.")
        word_counts = [max(len(s["vo"].split()), 1) for s in scenes]
        total_words = sum(word_counts)
        timings = []
        cursor = 0.0
        for i, scene in enumerate(scenes):
            dur = total_dur * (word_counts[i] / total_words)
            dur = max(dur, MIN_SCENE_DUR * 0.5)
            words = estimate_word_boundaries(scene["vo"], dur)
            timings.append(SceneTiming(scene, i, cursor, dur, words))
            cursor += dur
        # son sahnenin bitişini tam süreye eşitle (yuvarlama payı)
        if timings:
            timings[-1].duration += max(total_dur - cursor, 0.0)
            timings[-1].end = timings[-1].start + timings[-1].duration
        return prerecorded, timings

    # Sahne bazlı TTS üretimi
    scene_files = []
    for i, scene in enumerate(scenes):
        text = scene["vo"]
        voice = data.get("voice", DEFAULT_VOICE)
        out_mp3 = tmp_dir / f"vo_scene{i:02d}.mp3"
        out_srt = tmp_dir / f"vo_scene{i:02d}.srt"
        ok, has_word_timing, engine = synthesize_scene_vo(text, out_mp3, out_srt, voice)
        if ok:
            factor = SPEECH_SPEEDUP if engine in SPEEDUP_ENGINES else 1.0
            speed_up_audio(out_mp3, factor)
            dur = ffprobe_duration(out_mp3)
            words = parse_srt_word_boundaries(out_srt) if has_word_timing else []
            if words:
                words = [(a / factor, b / factor, w) for a, b, w in words]
            else:
                words = estimate_word_boundaries(text, dur)
        else:
            word_count = max(len(text.split()), 1)
            dur = max(word_count / WORDS_PER_SEC, MIN_SCENE_DUR) / SPEECH_SPEEDUP
            make_silence(out_mp3, dur)
            words = estimate_word_boundaries(text, dur)
        scene_files.append((out_mp3, dur, words))

    # Sahneleri küçük bir boşlukla birleştir, global zamanlamayı hesapla
    timings = []
    cursor = 0.0
    concat_inputs = []
    for i, (path, dur, words) in enumerate(scene_files):
        timings.append(SceneTiming(scenes[i], i, cursor, dur, words))
        concat_inputs.append(("file", path))
        cursor += dur
        if i < len(scene_files) - 1:
            concat_inputs.append(("gap", SCENE_GAP))
            cursor += SCENE_GAP

    vo_full = tmp_dir / "vo_full.mp3"
    cmd = ["ffmpeg", "-y"]
    filter_parts = []
    n = 0
    for kind, val in concat_inputs:
        if kind == "file":
            cmd += ["-i", str(val)]
        else:
            cmd += ["-f", "lavfi", "-i", f"anullsrc=r=44100:cl=mono:d={val:.3f}"]
        filter_parts.append(f"[{n}:a]")
        n += 1
    filter_complex = "".join(filter_parts) + f"concat=n={n}:v=0:a=1[aout]"
    cmd += ["-filter_complex", filter_complex, "-map", "[aout]", str(vo_full)]
    run(cmd)

    return vo_full, timings


def fit_product_wh(path: Path, target_w: int, max_h: int) -> tuple:
    """Ürün kesiminin gerçek piksel boyutuna bakıp, hem hedef genişliğe HEM de
    (dikey bobbing animasyonunun ortalandığı noktaya göre) izin verilen azami
    yüksekliğe sığacak şekilde en-boy oranını koruyarak ölçekler. Önceki sabit
    'genişliğe göre ölçekle, yükseklik ne çıkarsa çıksın' yaklaşımı, dior_sauvage
    gibi alışılmadık dar/uzun şişelerde kapağın kare dışına taşmasına yol
    açıyordu; bu artık her kesim için (sabit en-boy oranlı eski kesimler dahil)
    aynı sonucu verip sadece aşırı uzun olanları küçültüyor."""
    with Image.open(path) as im:
        src_w, src_h = im.size
    scale = min(target_w / src_w, max_h / src_h)
    w = max(2, int(round(src_w * scale)))
    h = max(2, int(round(src_h * scale)))
    return w, h


TILT_MAX_DEG = 2.2   # ürün gerçek 3D döndüremediğimiz için: yavaş, küçük açılı sallanma
TILT_PERIOD_S = 5.0  # bir tam gidiş-dönüş kaç saniyede


def _tilt_chain(label_in: str, label_out: str) -> str:
    """Tek bir ürün/malzeme görseli katmanına, "3D döndürüyor" hissi veren
    ucuz ama gerçekçi bir yaklaşım olarak yavaş, küçük açılı bir sallanma
    (±TILT_MAX_DEG, sinüs ile) uygular. Kullanıcı 'parfümün 3d dönmesi'
    isteği üzerine eklendi — gerçek çoklu açı fotoğrafımız olmadığı için
    tam bir döner-tabla (turntable) efekti yerine bu yaklaşım kullanılıyor."""
    return (
        f"[{label_in}]format=rgba,"
        f"rotate='{TILT_MAX_DEG}*PI/180*sin(2*PI*t/{TILT_PERIOD_S})':"
        f"fillcolor=none:ow=iw:oh=ih[{label_out}]"
    )


# Tek/çift ürün sahnelerinde dikey bobbing animasyonunun ortalandığı nokta
# (H*PRODUCT_ANCHOR_Y_FRAC) ve bob genliği + üstten güvenlik payı düşülerek
# hesaplanan azami ürün yüksekliği: kapağın kare dışına taşmasını engeller.
PRODUCT_ANCHOR_Y_FRAC = 0.27
PRODUCT_MAX_H = int(HEIGHT * PRODUCT_ANCHOR_Y_FRAC * 2 - 80)


def build_stage_scene_video(product_name, duration, out_path):
    """Klip yoksa: koyu spotlight/stage arka planı + (varsa) ürün kesimi (PNG,
    şeffaf arka plan) ile 'yüzsüz motion graphic' sahnesi üretir. Arka plan
    yavaşça yakınlaşır (zoompan); ürün hafifçe yüzer (sinüs ile y bobbing).
    product_name bir liste/tuple ise (örn. [muadil, orijinal]) iki ürün
    yan yana gösterilir (karşılaştırma/"muadili" sahnesi için)."""
    nframes = max(int(round(duration * FPS)), 1)
    cmd = ["ffmpeg", "-y", "-loop", "1", "-i", str(STAGE_BG)]

    names = list(product_name) if isinstance(product_name, (list, tuple)) else ([product_name] if product_name else [])
    paths = [CUTOUTS_DIR / f"{n}.png" for n in names if n]
    paths = [p for p in paths if p.exists()]

    bg_chain = (
        f"[0:v]scale={WIDTH}:{HEIGHT},"
        f"zoompan=z='min(zoom+0.0006,1.07)':d={nframes}:s={WIDTH}x{HEIGHT}:fps={FPS}[bg]"
    )

    if len(paths) >= 2:
        p1, p2 = paths[0], paths[1]
        cmd += ["-loop", "1", "-i", str(p1), "-loop", "1", "-i", str(p2)]
        w1, h1 = fit_product_wh(p1, int(WIDTH * 0.40), PRODUCT_MAX_H)
        w2, h2 = fit_product_wh(p2, int(WIDTH * 0.40), PRODUCT_MAX_H)
        filter_complex = (
            f"{bg_chain};"
            f"[1:v]scale={w1}:{h1}[prod1s];"
            f"[2:v]scale={w2}:{h2}[prod2s];"
            f"{_tilt_chain('prod1s', 'prod1')};"
            f"{_tilt_chain('prod2s', 'prod2')};"
            f"[bg][prod1]overlay=x='(W*0.27-w/2)':y='(H*0.27-h/2)'[bg1];"
            f"[bg1][prod2]overlay=x='(W*0.73-w/2)':y='(H*0.27-h/2)'[v]"
        )
        map_out = "[v]"
    elif len(paths) == 1:
        cmd += ["-loop", "1", "-i", str(paths[0])]
        w, h = fit_product_wh(paths[0], int(WIDTH * 0.62), PRODUCT_MAX_H)
        filter_complex = (
            f"{bg_chain};"
            f"[1:v]scale={w}:{h}[prods];"
            f"{_tilt_chain('prods', 'prod')};"
            f"[bg][prod]overlay=x='(W-w)/2':y='(H*0.27-h/2)'[v]"
        )
        map_out = "[v]"
    else:
        filter_complex = bg_chain
        map_out = "[bg]"

    cmd += [
        "-filter_complex", filter_complex, "-map", map_out,
        "-t", f"{duration:.3f}", "-r", str(FPS), "-an",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
        str(out_path),
    ]
    run(cmd)


def build_clip_bg_with_product(clip_path, product_name, duration, out_path):
    """Gerçek bir video arka plan (nota/ingredient b-roll: narenciye, lavanta,
    odun, kahve vb.) üzerine, varsa ürün kesimini (PNG) bindirir. Arka plan
    biraz koyultulup/yumuşatılır ki ürün ve yazılar öne çıksın; ürünü kaybetmeden
    sahneye gerçek görsel doku ekler (sadece düz klip ya da sadece statik stage
    arasında seçmek zorunda kalmadan)."""
    src_dur = ffprobe_duration(clip_path)
    if src_dur >= duration:
        cmd = ["ffmpeg", "-y", "-i", str(clip_path)]
        bg_vf = (
            f"scale={WIDTH}:{HEIGHT}:force_original_aspect_ratio=increase,"
            f"crop={WIDTH}:{HEIGHT},fps={FPS},trim=duration={duration:.3f}"
        )
    else:
        cmd = ["ffmpeg", "-y", "-stream_loop", "-1", "-i", str(clip_path)]
        bg_vf = f"scale={WIDTH}:{HEIGHT}:force_original_aspect_ratio=increase,crop={WIDTH}:{HEIGHT},fps={FPS}"

    bg_chain = f"[0:v]{bg_vf},eq=brightness=-0.12:saturation=0.75,boxblur=3:1[bg]"

    names = list(product_name) if isinstance(product_name, (list, tuple)) else ([product_name] if product_name else [])
    paths = [CUTOUTS_DIR / f"{n}.png" for n in names if n]
    paths = [p for p in paths if p.exists()]

    if len(paths) >= 2:
        p1, p2 = paths[0], paths[1]
        cmd += ["-loop", "1", "-i", str(p1), "-loop", "1", "-i", str(p2)]
        w1, h1 = fit_product_wh(p1, int(WIDTH * 0.40), PRODUCT_MAX_H)
        w2, h2 = fit_product_wh(p2, int(WIDTH * 0.40), PRODUCT_MAX_H)
        filter_complex = (
            f"{bg_chain};"
            f"[1:v]scale={w1}:{h1}[prod1s];"
            f"[2:v]scale={w2}:{h2}[prod2s];"
            f"{_tilt_chain('prod1s', 'prod1')};"
            f"{_tilt_chain('prod2s', 'prod2')};"
            f"[bg][prod1]overlay=x='(W*0.27-w/2)':y='(H*0.27-h/2)'[bg1];"
            f"[bg1][prod2]overlay=x='(W*0.73-w/2)':y='(H*0.27-h/2)'[v]"
        )
        map_out = "[v]"
    elif len(paths) == 1:
        cmd += ["-loop", "1", "-i", str(paths[0])]
        w, h = fit_product_wh(paths[0], int(WIDTH * 0.62), PRODUCT_MAX_H)
        filter_complex = (
            f"{bg_chain};"
            f"[1:v]scale={w}:{h}[prods];"
            f"{_tilt_chain('prods', 'prod')};"
            f"[bg][prod]overlay=x='(W-w)/2':y='(H*0.27-h/2)'[v]"
        )
        map_out = "[v]"
    else:
        filter_complex = bg_chain
        map_out = "[bg]"

    cmd += [
        "-filter_complex", filter_complex, "-map", map_out,
        "-t", f"{duration:.3f}", "-r", str(FPS), "-an",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
        str(out_path),
    ]
    run(cmd)


def build_icon_scene_video(icon_name, duration, out_path):
    """Nota/ingredient anlatımı için düz ikon sahnesi (referans videodaki elma/
    lavanta/mum gibi sade vektör ikon dili): koyu stage arka planı üstüne,
    assets/icons/<icon_name>.png ikonu hafif yüzen (bobbing) bir animasyonla
    ve yumuşak bir fade-in ile bindirilir. Gerçek stok görüntü yerine, hiçbir
    telif sorunu olmayan kendi çizdiğimiz ikonları kullanır."""
    nframes = max(int(round(duration * FPS)), 1)
    icon_path = ICONS_DIR / f"{icon_name}.png"
    cmd = ["ffmpeg", "-y", "-loop", "1", "-i", str(STAGE_BG)]
    bg_chain = (
        f"[0:v]scale={WIDTH}:{HEIGHT},"
        f"zoompan=z='min(zoom+0.0006,1.07)':d={nframes}:s={WIDTH}x{HEIGHT}:fps={FPS}[bg]"
    )
    if icon_path.exists():
        cmd += ["-loop", "1", "-i", str(icon_path)]
        filter_complex = (
            f"{bg_chain};"
            f"[1:v]scale={int(WIDTH * 0.42)}:-1[icon];"
            f"[bg][icon]overlay=x='(W-w)/2':y='(H*0.38-h/2)'[v1];"
            f"[v1]fade=t=in:st=0:d=0.4[v]"
        )
        map_out = "[v]"
    else:
        filter_complex = bg_chain
        map_out = "[bg]"
    cmd += [
        "-filter_complex", filter_complex, "-map", map_out,
        "-t", f"{duration:.3f}", "-r", str(FPS), "-an",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
        str(out_path),
    ]
    run(cmd)


def build_timeline_scene_video(duration, out_path):
    """Kalıcılık/yayılım sahnesi: düz bir metin kartı yerine, soldan sağa
    ilerleyen bir zaman çizelgesi üzerinde hareket eden bir imleç gösterir
    (açılış -> kalp -> dip nota evrelerini temsil eden 3 durak). Gerçek metin
    (zaman aralıkları + [KENDİ TESTİM YAKINDA] placeholder'ı) script'in
    on_screen alanından, mevcut OnScreen ASS stiliyle gelir; bu fonksiyon
    sadece arka plan animasyonunu üretir, hiçbir kalıcılık rakamı içermez."""
    nframes = max(int(round(duration * FPS)), 1)
    track_y = int(HEIGHT * 0.46)
    x0, x1 = 160, WIDTH - 160
    marker = 28
    # drawbox'ın bu ffmpeg sürümünde 'eval' seçeneği yok; hareketli imleci
    # (zamanla kayan nokta) statik bir renk kaynağını overlay ile animasyonlu
    # x konumunda bindirerek elde ediyoruz (overlay eval=frame destekliyor).
    cmd = [
        "ffmpeg", "-y", "-loop", "1", "-i", str(STAGE_BG),
        "-f", "lavfi", "-i", f"color=c=0x14D4FF:s={marker}x{marker}:d={duration:.3f}:r={FPS}",
    ]
    bg_chain = (
        f"[0:v]scale={WIDTH}:{HEIGHT},"
        f"zoompan=z='min(zoom+0.0006,1.07)':d={nframes}:s={WIDTH}x{HEIGHT}:fps={FPS}[bg]"
    )
    filter_complex = (
        f"{bg_chain};"
        f"[bg]drawbox=x={x0}:y={track_y - 3}:w={x1 - x0}:h=6:color=white@0.45:t=fill[t1];"
        f"[t1]drawbox=x={x0 + int(0.18 * (x1 - x0))}:y={track_y - 22}:w=5:h=44:color=white@0.7:t=fill[t2];"
        f"[t2]drawbox=x={x0 + int(0.62 * (x1 - x0))}:y={track_y - 22}:w=5:h=44:color=white@0.7:t=fill[t3];"
        f"[t3][1:v]overlay="
        f"x='{x0}+({x1 - x0})*t/{duration:.3f}-{marker // 2}':"
        f"y={track_y - marker // 2}:eval=frame:shortest=1[v]"
    )
    cmd += [
        "-filter_complex", filter_complex, "-map", "[v]",
        "-t", f"{duration:.3f}", "-r", str(FPS), "-an",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
        str(out_path),
    ]
    run(cmd)


DRAWTEXT_FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"  # Türkçe karakterleri (ç,ş,ı,ğ,ü,ö) düzgün çizer


def _drawtext_escape(text: str) -> str:
    return (
        text.replace("\\", "\\\\\\\\")
        .replace("'", "’")
        .replace(":", "\\:")
        .replace(",", "\\,")
    )


def build_nota_recap_scene_video(stages, duration, out_path):
    """Nota piramidi özet sahnesi: üst nota -> kalp notası -> dip nota
    arasında kendi Türkçe adlandırmamızı (literal 'top/middle/base' değil)
    koruyarak soldan kaydırmalı (slide) geçiş yapan 3 kart. `stages`:
    [(etiket, nota_metni), ...] — script'teki ilgili sahnelerin on_screen
    metninden türetilir, burada yeni bir kalıcılık/nota iddiası ÜRETİLMEZ,
    sadece daha önce script'te zaten var olan nota listesini tekrar özetler."""
    overlap = 0.35
    n = max(len(stages), 1)
    seg_len = duration / n + overlap
    nframes = max(int(round(seg_len * FPS)), 1)

    cmd = ["ffmpeg", "-y"]
    for _ in stages:
        cmd += ["-loop", "1", "-i", str(STAGE_BG)]

    seg_outs = []
    filter_parts = []
    for i, (label, notes) in enumerate(stages):
        label_e = _drawtext_escape(label)
        notes_e = _drawtext_escape(notes)
        bgc = (
            f"[{i}:v]scale={WIDTH}:{HEIGHT},"
            f"zoompan=z='min(zoom+0.0006,1.07)':d={nframes}:s={WIDTH}x{HEIGHT}:fps={FPS}[bgi{i}]"
        )
        txt = (
            f"[bgi{i}]drawtext=fontfile={DRAWTEXT_FONT}:text='{label_e}':"
            f"fontcolor=0x33C8FF:fontsize=70:x=(w-text_w)/2:y=h*0.42-80,"
            f"drawtext=fontfile={DRAWTEXT_FONT}:text='{notes_e}':"
            f"fontcolor=white:fontsize=42:x=(w-text_w)/2:y=h*0.42+30[seg{i}]"
        )
        filter_parts.append(f"{bgc};{txt}")
        seg_outs.append(f"[seg{i}]")

    xfade_chain = []
    cur_label = seg_outs[0]
    cur_total = seg_len
    for i in range(1, len(seg_outs)):
        offset = cur_total - overlap
        out_label = f"[x{i}]" if i < len(seg_outs) - 1 else "[v]"
        xfade_chain.append(
            f"{cur_label}{seg_outs[i]}xfade=transition=slideleft:duration={overlap:.3f}:offset={offset:.3f}{out_label}"
        )
        cur_total = cur_total + seg_len - overlap
        cur_label = out_label

    if len(seg_outs) == 1:
        filter_complex = ";".join(filter_parts) + f";{seg_outs[0]}copy[v]"
    else:
        filter_complex = ";".join(filter_parts) + ";" + ";".join(xfade_chain)

    cmd += [
        "-filter_complex", filter_complex, "-map", "[v]",
        "-t", f"{duration:.3f}", "-r", str(FPS), "-an",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
        str(out_path),
    ]
    run(cmd)


def build_headline_scene_video(text, duration, out_path):
    """Yıl ya da rakip marka adı gibi tek kelime/sayı vurguları için koca,
    kalın, tam ekran ortalanmış başlık kartı (referans videodaki "2017" /
    "Aventus" anları gibi) — rekabet/karşılaştırma sahnelerinde rakip marka
    adını vurgulamak için kullanılıyor."""
    nframes = max(int(round(duration * FPS)), 1)
    text_e = _drawtext_escape(text)
    fontsize = 150 if len(text) <= 8 else max(80, int(1500 / max(len(text), 1)))
    cmd = ["ffmpeg", "-y", "-loop", "1", "-i", str(STAGE_BG)]
    filter_complex = (
        f"[0:v]scale={WIDTH}:{HEIGHT},"
        f"zoompan=z='min(zoom+0.0006,1.07)':d={nframes}:s={WIDTH}x{HEIGHT}:fps={FPS}[bg];"
        f"[bg]drawtext=fontfile={DRAWTEXT_FONT}:text='{text_e}':"
        f"fontcolor=white:fontsize={fontsize}:x=(w-text_w)/2:y=(h-text_h)/2[v]"
    )
    cmd += [
        "-filter_complex", filter_complex, "-map", "[v]",
        "-t", f"{duration:.3f}", "-r", str(FPS), "-an",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
        str(out_path),
    ]
    run(cmd)


NOTE_CIRCLE_DIAM = int(WIDTH * 0.34)       # "pair" stilinde her malzeme dairesinin çapı
NOTE_SATELLITE_DIAM = int(WIDTH * 0.30)    # "satellite" stilinde tek malzeme baloncuğunun çapı


def build_note_images_scene_video(images, style, duration, out_path, product_image=None):
    """Nota/malzeme fotoğrafları sahnesi (referans videodaki ananas/greyfurt
    ve kuru-odun/meşe-yosunu anları gibi) — ikon yerine gerçek, isim
    etiketli malzeme fotoğrafları (assets/ingredients/) kullanır.
    `images`: [{"image": "ananas", "label": "ANANAS"}, ...]
    `style`: "pair" (üst nota — şişesiz, 2 malzeme yan yana) veya
    "satellite" (kalp/dip nota — şişenin yanında tek malzeme baloncuğu)."""
    nframes = max(int(round(duration * FPS)), 1)
    cmd = ["ffmpeg", "-y", "-loop", "1", "-i", str(STAGE_BG)]
    bg_chain = (
        f"[0:v]scale={WIDTH}:{HEIGHT},"
        f"zoompan=z='min(zoom+0.0006,1.07)':d={nframes}:s={WIDTH}x{HEIGHT}:fps={FPS}[bg]"
    )
    parts = [bg_chain]
    cur = "bg"
    idx = 1
    labels = []  # (x_expr, y, text)

    if style == "satellite":
        names = (
            list(product_image) if isinstance(product_image, (list, tuple))
            else ([product_image] if product_image else [])
        )
        prod_paths = [p for p in (CUTOUTS_DIR / f"{n}.png" for n in names if n) if p.exists()]
        if prod_paths:
            p = prod_paths[0]
            w, h = fit_product_wh(p, int(WIDTH * 0.40), int(PRODUCT_MAX_H * 0.75))
            cmd += ["-loop", "1", "-i", str(p)]
            parts.append(f"[{idx}:v]scale={w}:{h}[prods]")
            parts.append(_tilt_chain("prods", "prod"))
            parts.append(f"[{cur}][prod]overlay=x='(W-w)/2':y='(H*0.30-h/2)'[bgp]")
            cur = "bgp"
            idx += 1

        img = images[0] if images else None
        if img:
            ip = INGREDIENTS_DIR / f"{img['image']}.png"
            if ip.exists():
                d = NOTE_SATELLITE_DIAM
                cx, cy = int(WIDTH * 0.22), int(HEIGHT * 0.30)
                cmd += ["-loop", "1", "-i", str(ip)]
                parts.append(f"[{idx}:v]scale={d}:{d}[sats]")
                parts.append(_tilt_chain("sats", "sat"))
                parts.append(f"[{cur}][sat]overlay=x={cx - d // 2}:y={cy - d // 2}[bgs]")
                cur = "bgs"
                idx += 1
                labels.append((f"{cx}-text_w/2", cy + d // 2 + 24, img["label"]))
    else:  # "pair"
        n = min(len(images), 2)
        xs = [0.27, 0.73] if n == 2 else [0.5]
        d = NOTE_CIRCLE_DIAM
        for i in range(n):
            img = images[i]
            ip = INGREDIENTS_DIR / f"{img['image']}.png"
            if not ip.exists():
                continue
            cx, cy = int(WIDTH * xs[i]), int(HEIGHT * 0.32)
            cmd += ["-loop", "1", "-i", str(ip)]
            parts.append(f"[{idx}:v]scale={d}:{d}[im{i}s]")
            parts.append(_tilt_chain(f"im{i}s", f"im{i}"))
            out_lbl = f"bgi{i}"
            parts.append(f"[{cur}][im{i}]overlay=x={cx - d // 2}:y={cy - d // 2}[{out_lbl}]")
            cur = out_lbl
            idx += 1
            labels.append((f"{cx}-text_w/2", cy + d // 2 + 24, img["label"]))

    for i, (x_expr, y, text) in enumerate(labels):
        text_e = _drawtext_escape(text)
        out_lbl = f"lbl{i}"
        parts.append(
            f"[{cur}]drawtext=fontfile={DRAWTEXT_FONT}:text='{text_e}':"
            f"fontcolor=white:fontsize=30:box=1:boxcolor=0x1a0a0a66:boxborderw=14:"
            f"x={x_expr}:y={y}[{out_lbl}]"
        )
        cur = out_lbl

    filter_complex = ";".join(parts)
    cmd += [
        "-filter_complex", filter_complex, "-map", f"[{cur}]",
        "-t", f"{duration:.3f}", "-r", str(FPS), "-an",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
        str(out_path),
    ]
    run(cmd)


def build_scene_video(clip_path, duration, out_path, product_image=None, note_icon=None, timeline=False, nota_recap=None, headline=None, note_images=None, note_images_style="pair"):
    if nota_recap:
        build_nota_recap_scene_video(nota_recap, duration, out_path)
        return
    if headline:
        build_headline_scene_video(headline, duration, out_path)
        return
    if note_images:
        build_note_images_scene_video(note_images, note_images_style, duration, out_path, product_image)
        return
    if timeline:
        build_timeline_scene_video(duration, out_path)
        return
    if note_icon:
        build_icon_scene_video(note_icon, duration, out_path)
        return
    if clip_path and clip_path.exists():
        if product_image:
            build_clip_bg_with_product(clip_path, product_image, duration, out_path)
            return
        src_dur = ffprobe_duration(clip_path)
        if src_dur >= duration:
            vf = f"scale={WIDTH}:{HEIGHT}:force_original_aspect_ratio=increase,crop={WIDTH}:{HEIGHT},fps={FPS}"
            cmd = [
                "ffmpeg", "-y", "-i", str(clip_path), "-t", f"{duration:.3f}",
                "-vf", vf, "-an",
                "-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
                str(out_path),
            ]
        else:
            vf = (
                f"scale={WIDTH}:{HEIGHT}:force_original_aspect_ratio=increase,"
                f"crop={WIDTH}:{HEIGHT},"
                f"zoompan=z='min(zoom+0.0015,1.08)':d=1:s={WIDTH}x{HEIGHT}:fps={FPS}"
            )
            cmd = [
                "ffmpeg", "-y", "-stream_loop", "-1", "-i", str(clip_path),
                "-t", f"{duration:.3f}", "-vf", vf, "-an",
                "-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
                str(out_path),
            ]
        run(cmd)
    elif STAGE_BG.exists():
        # Gerçek klip yok: yüzsüz "spotlight/stage" motion-graphic şablonunu kullan
        # (koyu arka plan + varsa ürün kesimi, hafif zoom/bobbing animasyonlu).
        build_stage_scene_video(product_image, duration, out_path)
    else:
        label = clip_path.name if clip_path else "klip yok"
        text = f"KLİP EKSİK\n{label}".replace("'", "")
        # Altyazıların bindiği dikey orta bölgeyi boş bırak (y ~ %32)
        vf = (
            f"drawtext=text='{text}':fontcolor=0x8A6A4A:fontsize=36:"
            f"x=(w-text_w)/2:y=h*0.32:line_spacing=14"
        )
        cmd = [
            "ffmpeg", "-y", "-f", "lavfi",
            "-i", f"color=c=0x3B2415:s={WIDTH}x{HEIGHT}:d={duration:.3f}:r={FPS}",
            "-vf", vf,
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
            str(out_path),
        ]
        run(cmd)


def ass_header() -> str:
    on_screen_marginv = int(HEIGHT * 0.12)  # kutu y ~ %12'den başlar
    return f"""[Script Info]
ScriptType: v4.00+
PlayResX: {WIDTH}
PlayResY: {HEIGHT}
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Caption,{FONT_NAME},62,&H00FFFFFF,&H00999999,&H00000000,&H00000000,1,0,0,0,100,100,0,0,1,4,0,2,{CAPTION_MARGIN_L},{CAPTION_MARGIN_R},{CAPTION_MARGIN_V_FROM_BOTTOM},1
Style: OnScreen,{FONT_NAME},56,&H00FFFFFF,&H000000FF,&H80000000,&H00000000,1,0,0,0,100,100,0,0,3,20,0,8,60,60,{on_screen_marginv},1
Style: Hook,{FONT_NAME},78,&H0033C8FF,&H000000FF,&H00101018,&H00000000,1,0,0,0,100,100,0,0,1,6,2,5,60,{CAPTION_MARGIN_R},0,1
Style: PriceTag,{FONT_NAME},44,&H00102030,&H000000FF,&H1400D4FF,&H00000000,1,0,0,0,100,100,0,0,3,18,0,7,40,40,140,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""


def fmt_ass_time(t: float) -> str:
    if t < 0:
        t = 0.0
    h = int(t // 3600)
    m = int((t % 3600) // 60)
    s = t % 60
    cs = int(round((s - int(s)) * 100))
    return f"{h:d}:{m:02d}:{int(s):02d}.{cs:02d}"


CAPTION_CHUNK_END_CHARS = ".,:;?!…"


def _group_words_into_phrases(words):
    """Kelime listesini (rel_start, rel_end, word), tek tek kelime yerine
    noktalama işaretiyle biten 'bağlam/cümle' parçalarına gruplar — tıpkı
    build_timings_from_silence'ın ses hizalaması için kullandığı aynı
    noktalama mantığı (PUNCT_CHUNK_RE). Böylece altyazı, sesteki doğal
    duraklamalarla aynı yerde değişir."""
    groups = []
    current = []
    for w in words:
        current.append(w)
        text = w[2].rstrip()
        if text and text[-1] in CAPTION_CHUNK_END_CHARS:
            groups.append(current)
            current = []
    if current:
        groups.append(current)
    return groups


def build_caption_events(timings, hook_end: float = 0.0):
    """Karaoke tarzı altyazı (referans videodaki gibi): cümle/bağlam parçasının
    tamamı baştan ekranda durur, ama henüz söylenmemiş kelimeler soluk
    (SecondaryColour/gri), söylenmiş kelimeler parlak (PrimaryColour/beyaz)
    olur. Bu, ASS'nin yerleşik \\k (karaoke) etiketiyle yapılır: her kelimeye,
    gerçek ses zamanlamasından hesaplanan bir süre (santisaniye) verilir ve
    libass o süre dolana kadar kelimeyi Secondary, sonra Primary renkte çizer.
    hook_end > 0 ise: büyük kanca yazısı ekranda olduğu sürece (0..hook_end)
    o bölgeye denk gelen altyazı bastırılır (çakışmayı önler)."""
    events = []
    for st in timings:
        words = st.words
        if not words:
            continue
        for group in _group_words_into_phrases(words):
            start = st.start + group[0][0]
            end = st.start + group[-1][1]
            if start < hook_end:
                continue  # kanca yazısıyla çakışmasın
            if end <= start:
                end = start + 0.05
            group_end_rel = group[-1][1]
            parts = []
            for i, (rel_s, _rel_e, word) in enumerate(group):
                if i < len(group) - 1:
                    dur = group[i + 1][0] - rel_s
                else:
                    dur = group_end_rel - rel_s
                cs = max(int(round(dur * 100)), 1)
                parts.append(f"{{\\k{cs}}}{escape_ass(word)}")
            line_text = " ".join(parts)
            events.append(
                f"Dialogue: 0,{fmt_ass_time(start)},{fmt_ass_time(end)},Caption,,0,0,0,,{line_text}"
            )
    return events


def build_onscreen_events(timings):
    events = []
    for st in timings:
        on_screen = st.scene.get("on_screen")
        if not on_screen:
            continue
        text = escape_ass(on_screen)
        events.append(
            f"Dialogue: 0,{fmt_ass_time(st.start)},{fmt_ass_time(st.end)},OnScreen,,0,0,0,,{text}"
        )
    return events


def build_hook_event(data, timings):
    """Büyük kanca yazısını döner: (events, hook_end).
    hook_end, kelime kelime altyazının bastırılacağı süreyi belirtir."""
    hook_text = data.get("hook_text")
    if not hook_text or not timings:
        return [], 0.0
    first_on_screen = timings[0].scene.get("on_screen")
    if hook_text == first_on_screen:
        return [], 0.0  # zaten ilk sahnenin ekran yazısıyla aynı, tekrar gösterme
    end = min(3.0, timings[0].end)
    text = escape_ass(hook_text)
    event = f"Dialogue: 1,{fmt_ass_time(0)},{fmt_ass_time(end)},Hook,,0,0,0,,{{\\blur2}}{text}"
    return [event], end


def build_price_tag_events(timings):
    """Fiyat etiketi. Sahnede "original_price" de varsa (ör. orijinal ürünün
    fiyatı), referans videodaki gibi üstü çizili eski fiyatın altında daha
    büyük/vurgulu yeni (muadil) fiyatı gösteren iki satırlık çarpıcı bir
    karşılaştırma üretir; yoksa eskisi gibi tek satır fiyat gösterir."""
    events = []
    for st in timings:
        price = st.scene.get("price_tag")
        original_price = st.scene.get("original_price")
        if not price:
            continue
        start = st.start + 0.3
        end = st.end
        if end <= start:
            continue
        move = r"{\an7\move(1120,120,780,120,0,300)}"
        if original_price:
            orig_text = escape_ass(original_price)
            new_text = escape_ass(price)
            text = (
                f"{{\\bord8\\shad2\\fs24\\c&H00445566&\\s1}}{orig_text}{{\\s0}}"
                f"\\N\\N{{\\fs50\\c&H001400D4FF&\\bord10\\shad3}}{new_text}"
            )
        else:
            text = escape_ass(price)
        events.append(
            f"Dialogue: 2,{fmt_ass_time(start)},{fmt_ass_time(end)},PriceTag,,0,0,0,,{move}{text}"
        )
    return events


def build_ass_file(data, timings, out_path: Path):
    hook_events, hook_end = build_hook_event(data, timings)
    lines = [ass_header()]
    lines += hook_events
    lines += build_onscreen_events(timings)
    lines += build_caption_events(timings, hook_end)
    lines += build_price_tag_events(timings)
    out_path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def make_pop_sfx(out_path: Path):
    """Fiyat etiketi için kısa 'pop' efekti üretir (telifsiz, sentetik)."""
    run([
        "ffmpeg", "-y", "-f", "lavfi",
        "-i", "sine=frequency=1400:duration=0.09",
        "-f", "lavfi", "-i", "sine=frequency=800:duration=0.07",
        "-filter_complex",
        "[0:a]afade=t=in:d=0.005,afade=t=out:st=0.05:d=0.04[a0];"
        "[1:a]adelay=70|70,afade=t=in:d=0.005,afade=t=out:st=0.04:d=0.03[a1];"
        "[a0][a1]amix=inputs=2:duration=longest[aout]",
        "-map", "[aout]", str(out_path),
    ])


def build_audio_mix(vo_full: Path, data: dict, timings, total_duration: float, tmp_dir: Path) -> Path:
    music_rel = data.get("music")
    music_path = (ROOT / music_rel) if music_rel else None
    pop_path = tmp_dir / "pop.mp3"
    make_pop_sfx(pop_path)

    price_tag_times = [st.start + 0.3 for st in timings if st.scene.get("price_tag")]

    cmd = ["ffmpeg", "-y", "-i", str(vo_full)]
    inputs_meta = ["vo"]

    have_music = bool(music_path and music_path.exists())
    if have_music:
        cmd += ["-stream_loop", "-1", "-i", str(music_path)]
        inputs_meta.append("music")
    else:
        if music_rel:
            print(f"  [uyarı] müzik dosyası bulunamadı: {music_path}, müziksiz devam ediliyor.")

    for _ in price_tag_times:
        cmd += ["-i", str(pop_path)]
        inputs_meta.append("pop")

    filter_chunks = []
    mix_labels = ["0:a"]

    if have_music:
        fade_start = max(total_duration - 1.0, 0.0)
        # sidechaincompress 2. girişi "ana" sinyal olarak kabul eder; VO'yu referans vermek için asplit kullan
        filter_chunks.append(f"[0:a]asplit=2[vo_main][vo_ref];")
        filter_chunks.append(f"[1:a]volume=-20dB[music_pre];")
        filter_chunks.append(
            f"[music_pre][vo_ref]sidechaincompress=threshold=0.04:ratio=10:attack=5:release=250:makeup=1[music_duck];"
        )
        filter_chunks.append(
            f"[music_duck]afade=t=out:st={fade_start:.3f}:d=1.0[music_final];"
        )
        mix_labels = ["vo_main", "music_final"]
    else:
        filter_chunks.append(f"[0:a]anull[vo_main];")
        mix_labels = ["vo_main"]

    pop_idx_base = 2 if have_music else 1
    for i, t in enumerate(price_tag_times):
        delay_ms = int(max(t, 0.0) * 1000)
        in_idx = pop_idx_base + i
        label = f"pop{i}"
        filter_chunks.append(
            f"[{in_idx}:a]volume=-12dB,adelay={delay_ms}|{delay_ms}[{label}];"
        )
        mix_labels.append(label)

    mix_inputs = "".join(f"[{lbl}]" for lbl in mix_labels)
    filter_chunks.append(
        f"{mix_inputs}amix=inputs={len(mix_labels)}:duration=longest:dropout_transition=0,"
        f"atrim=0:{total_duration:.3f}[final]"
    )

    filter_complex = "".join(filter_chunks)
    out_path = tmp_dir / "audio_mix.m4a"
    cmd += [
        "-filter_complex", filter_complex, "-map", "[final]",
        "-c:a", "aac", "-ar", "44100", "-b:a", "192k",
        str(out_path),
    ]
    run(cmd)
    return out_path


def render_video(video_id: str, json_path: Path):
    print(f"\n== {video_id} render ediliyor ({json_path.name}) ==")
    data = json.loads(json_path.read_text(encoding="utf-8"))
    for scene in data["scenes"]:
        scene["on_screen"] = strip_placeholders(scene.get("on_screen"))
        scene["price_tag"] = strip_placeholders(scene.get("price_tag"))
        scene["original_price"] = strip_placeholders(scene.get("original_price"))
    tmp_dir = TMP_ROOT / video_id
    if tmp_dir.exists():
        shutil.rmtree(tmp_dir)
    tmp_dir.mkdir(parents=True)

    try:
        vo_full, timings = build_scene_audio_and_timing(video_id, data, tmp_dir)
        total_duration = ffprobe_duration(vo_full)

        clips_dir = CLIPS_DIR / video_id
        scene_video_paths = []
        for st in timings:
            clip_name = st.scene.get("clip")
            clip_path = (clips_dir / clip_name) if clip_name else None
            product_image = st.scene.get("product_image")
            note_icon = st.scene.get("note_icon")
            timeline = bool(st.scene.get("timeline"))
            nota_recap = st.scene.get("nota_recap")
            headline = st.scene.get("headline")
            note_images = st.scene.get("note_images")
            note_images_style = st.scene.get("note_images_style", "pair")
            seg_path = tmp_dir / f"scene_{st.index:02d}.mp4"
            build_scene_video(clip_path, st.duration, seg_path, product_image=product_image, note_icon=note_icon, timeline=timeline, nota_recap=nota_recap, headline=headline, note_images=note_images, note_images_style=note_images_style)
            scene_video_paths.append(seg_path)

        concat_list = tmp_dir / "concat.txt"
        concat_list.write_text(
            "\n".join(f"file '{p.resolve()}'" for p in scene_video_paths) + "\n",
            encoding="utf-8",
        )
        base_video = tmp_dir / "base_video.mp4"
        run([
            "ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", str(concat_list),
            "-c", "copy", str(base_video),
        ])

        ass_path = tmp_dir / "captions.ass"
        build_ass_file(data, timings, ass_path)

        overlaid_video = tmp_dir / "video_overlaid.mp4"
        ass_filter_path = str(ass_path).replace("\\", "/").replace(":", "\\:")
        fonts_filter_path = str(FONTS_DIR).replace("\\", "/").replace(":", "\\:")
        vf = f"ass={ass_filter_path}:fontsdir={fonts_filter_path}"
        run([
            "ffmpeg", "-y", "-i", str(base_video), "-vf", vf,
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
            "-r", str(FPS),
            str(overlaid_video),
        ])

        audio_mix = build_audio_mix(vo_full, data, timings, total_duration, tmp_dir)

        OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
        out_path = OUTPUT_DIR / f"{video_id}.mp4"
        run([
            "ffmpeg", "-y", "-i", str(overlaid_video), "-i", str(audio_mix),
            "-map", "0:v:0", "-map", "1:a:0",
            "-c:v", "copy", "-c:a", "aac", "-ar", "44100",
            "-t", f"{total_duration:.3f}",
            str(out_path),
        ])
        print(f"  -> {out_path}")

        caption_path = OUTPUT_DIR / f"{video_id}_caption.txt"
        hashtags = " ".join(data.get("hashtags", []))
        caption_path.write_text(
            f"{data.get('caption', '')}\n\n{hashtags}\n", encoding="utf-8"
        )
        print(f"  -> {caption_path}")
    except subprocess.CalledProcessError as e:
        print(f"[HATA] {video_id} render edilemedi:")
        print(e.stdout.decode(errors="replace") if e.stdout else "")
        raise
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)


def main():
    parser = argparse.ArgumentParser(description="Parfüm videoları render pipeline'ı")
    parser.add_argument("ids", nargs="*", help="Render edilecek video id'leri (ör. M1 A2)")
    parser.add_argument("--all", action="store_true", help="scripts/ içindeki tüm videoları render et")
    args = parser.parse_args()

    if not args.all and not args.ids:
        parser.print_help()
        sys.exit(1)

    json_paths = load_scripts(None if args.all else args.ids)
    if not json_paths:
        print("Render edilecek script bulunamadı.")
        sys.exit(1)

    failures = []
    for p in json_paths:
        video_id = p.stem
        try:
            render_video(video_id, p)
        except Exception as e:  # noqa: BLE001
            print(f"[HATA] {video_id}: {e}")
            failures.append(video_id)

    if failures:
        print(f"\nBaşarısız videolar: {', '.join(failures)}")
        sys.exit(1)
    print("\nTüm videolar tamamlandı.")


if __name__ == "__main__":
    main()
