#!/usr/bin/env bash
# MES Pilates UGC demo kurgusu
# Kullanım: klipleri klipler/s1.mp4 ... s6.mp4 olarak koyun, sonra ./kurgu.sh
# İsteğe bağlı: aynı klasöre muzik.mp3 koyun (telifsiz olmalı).
set -euo pipefail
cd "$(dirname "$0")"

# --- Görüşmeden önce doğrulayın ---
PUAN="4.9"            # Google/pilatesrehberi puanı — doğrulayın
INSTAGRAM="@mes.pilatess"
SEMT="Erzene"
# -----------------------------------

SURELER=(3 4 6 5 3 3)     # sahne süreleri (sn) — altyazi.srt ile uyumlu, toplam 24
CIKTI="mes-pilates-demo.mp4"
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT

for i in 1 2 3 4 5 6; do
  klip="klipler/s$i.mp4"; d=${SURELER[$((i-1))]}
  [[ -f $klip ]] || { echo "Eksik: $klip"; exit 1; }
  vf="scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=30,setsar=1,tpad=stop_mode=clone:stop_duration=$d"
  if ffprobe -v error -select_streams a -show_entries stream=index -of csv=p=0 "$klip" | grep -q .; then
    ffmpeg -v error -y -i "$klip" -t "$d" -vf "$vf" -af "aresample=48000,apad" \
      -c:v libx264 -preset fast -crf 18 -c:a aac -ar 48000 -ac 2 "$TMP/p$i.mp4"
  else
    ffmpeg -v error -y -i "$klip" -f lavfi -i anullsrc=r=48000:cl=stereo -t "$d" -vf "$vf" \
      -map 0:v -map 1:a -c:v libx264 -preset fast -crf 18 -c:a aac -ac 2 "$TMP/p$i.mp4"
  fi
done

printf "file '%s'\n" "$TMP"/p{1..6}.mp4 > "$TMP/liste.txt"
ffmpeg -v error -y -f concat -safe 0 -i "$TMP/liste.txt" -c copy "$TMP/ham.mp4"

# Ekran yazıları (üstte, büyük) + konuşma altyazısı (alt-orta) — ASS
cat > "$TMP/yazilar.ass" <<ASS
[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Ekran,DejaVu Sans,78,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,1,0,0,0,100,100,0,0,1,6,0,8,80,80,260,1
Style: Konusma,DejaVu Sans,58,&H00FFFFFF,&H00FFFFFF,&H00000000,&H80000000,1,0,0,0,100,100,0,0,1,5,0,2,90,90,520,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
Dialogue: 0,0:00:00.00,0:00:03.00,Ekran,,0,0,0,,masa başı çalışanlar\\Nkaydet ↓
Dialogue: 0,0:00:03.00,0:00:07.00,Ekran,,0,0,0,,boyun: beton
Dialogue: 0,0:00:07.00,0:00:13.00,Ekran,,0,0,0,,$SEMT · küçük grup
Dialogue: 0,0:00:13.00,0:00:18.00,Ekran,,0,0,0,,sadece esneme sanıyordum
Dialogue: 0,0:00:18.00,0:00:21.00,Ekran,,0,0,0,,★ $PUAN · 4. hafta
Dialogue: 0,0:00:21.00,0:00:24.00,Ekran,,0,0,0,,$SEMT · $INSTAGRAM\\N{\\fs44}#reklam
ASS
# SRT'yi Konusma stiline çevirip ekle
python3 - "$TMP/yazilar.ass" altyazi.srt <<'PY'
import re,sys
ass,srt=sys.argv[1],sys.argv[2]
blocks=open(srt,encoding='utf-8').read().strip().split('\n\n')
def t(x):
    h,m,s=x.replace(',', '.').split(':'); return f"{int(h)}:{m}:{float(s):05.2f}"
with open(ass,'a',encoding='utf-8') as f:
    for b in blocks:
        l=b.splitlines(); a,z=l[1].split(' --> ')
        f.write(f"Dialogue: 1,{t(a)},{t(z)},Konusma,,0,0,0,,{'\\N'.join(l[2:])}\n")
PY

if [[ -f muzik.mp3 ]]; then
  ffmpeg -v error -y -i "$TMP/ham.mp4" -stream_loop -1 -i muzik.mp3 \
    -filter_complex "[0:v]ass=$TMP/yazilar.ass[v];[1:a]volume=-18dB[m];[0:a][m]amix=inputs=2:duration=first:normalize=0[a]" \
    -map "[v]" -map "[a]" -c:v libx264 -preset medium -crf 20 -c:a aac -b:a 160k -movflags +faststart "$CIKTI"
else
  ffmpeg -v error -y -i "$TMP/ham.mp4" -vf "ass=$TMP/yazilar.ass" \
    -c:v libx264 -preset medium -crf 20 -c:a aac -b:a 160k -movflags +faststart "$CIKTI"
fi
echo "Hazır: $(pwd)/$CIKTI"
