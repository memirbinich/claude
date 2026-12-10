#!/usr/bin/env bash
# MES Pilates — stok görüntü + Türkçe AI seslendirme ile 9:16 demo video.
# Görüntüler: Mixkit (ücretsiz lisans, ticari kullanım serbest). Ses: edge-tts (tr-TR-EmelNeural).
# Kullanım: ./stok-demo.sh   → mes-pilates-stok-demo.mp4
set -euo pipefail
cd "$(dirname "$0")"
W=$(mktemp -d); trap 'rm -rf "$W"' EXIT
FONT="DejaVu Sans"
PUAN="4.9"; IG="@mes.pilatess"; SEMT="Erzene"   # görüşmeden önce doğrulayın
CIKTI="mes-pilates-stok-demo.mp4"

# satır | mixkit klip id | başlangıç sn | kırpma merkezi (0-1) | ekran yazısı (sahnenin ilk satırında)
SAHNELER=(
"Tez yazan, masa başında çalışan herkes bunu kaydetsin.|49482|3.5|0.58|masa başı çalışanlar\\Nkaydet ↓"
"Altı ayda boynum beton oldu.|9117|3.0|0.75|boyun: beton"
"YouTube'dan egzersiz denedim, iki gün sürdü.|9117|6.0|0.75|"
"Kampüsün dibinde bir stüdyo buldum.|48556|1.0|0.25|$SEMT · küçük grup"
"Grup küçük, eğitmen tek tek düzeltiyor.|48548|3.0|0.76|"
"Sadece esneme sanıyordum, bacaklarım titredi.|48552|1.0|0.30|sadece esneme sanıyordum"
"Ama ertesi sabah boynum ilk defa hafifti.|48555|4.0|0.40|"
"Yorumlara baktım, herkes aynı şeyi söylüyor.|48562|4.0|0.72|★ $PUAN · 4. hafta"
"Duşu da var, dersten çıkıp direkt işe.|48561|3.0|0.45|$SEMT · $IG"
"Bornova'daysan bir deneme dersine git.|48567|1.0|0.30|"
)
GAP=0.25; SON_EK=1.2

tts() { SSL_CERT_FILE=${SSL_CERT_FILE:-/root/.ccr/ca-bundle.crt} python3 - "$1" "$2" <<'PY'
import sys, asyncio, os, certifi
ca=os.environ.get("SSL_CERT_FILE")
if ca and os.path.exists(ca): certifi.where=lambda: ca
import edge_tts
asyncio.run(edge_tts.Communicate(sys.argv[1],"tr-TR-EmelNeural",rate="+12%").save(sys.argv[2]))
PY
}
klip() { local id=$1 f="$W/v$1.mp4"; [[ -f $f ]] && return
  curl -sf -m 180 -o "$f" "https://assets.mixkit.co/videos/$id/$id-1080.mp4" || curl -sf -m 180 -o "$f" "https://assets.mixkit.co/videos/$id/$id-720.mp4"; }

t=0; n=0; ASS_EV=""; : > "$W/liste.txt"
ats() { python3 -c "s=$1;print(f'{int(s//3600)}:{int(s%3600//60):02d}:{s%60:05.2f}')"; }
for s in "${SAHNELER[@]}"; do
  IFS='|' read -r metin id ss cx yazi <<<"$s"; n=$((n+1))
  tts "$metin" "$W/l$n.mp3"
  ffmpeg -v error -y -i "$W/l$n.mp3" -af "silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,apad=pad_dur=$GAP" -ar 48000 -ac 2 "$W/a$n.wav"
  d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$W/a$n.wav")
  [[ $n -eq ${#SAHNELER[@]} ]] && d=$(python3 -c "print($d+$SON_EK)")
  klip "$id"
  # el kamerası hissi: hafif titreme + yavaş zoom
  ffmpeg -v error -y -ss "$ss" -i "$W/v$id.mp4" -t "$d" -an -vf "scale=-2:2040,crop=1080:1920:x='min(max(iw*$cx-540+9*sin(2*PI*t*0.8)+5*sin(2*PI*t*2.1),0),iw-1080)':y='60+8*sin(2*PI*t*0.6)+4*sin(2*PI*t*1.7)',fps=30,setsar=1,eq=saturation=0.95:contrast=1.03,noise=alls=3:allf=t" \
    -c:v libx264 -preset fast -crf 18 -pix_fmt yuv420p "$W/s$n.mp4"
  echo "file '$W/s$n.mp4'" >> "$W/liste.txt"; echo "file '$W/a$n.wav'" >> "$W/aliste.txt"
  bas=$(ats "$t"); t=$(python3 -c "print($t+$d)"); bit=$(ats "$t")
  ASS_EV+="Dialogue: 1,$bas,$bit,Konusma,,0,0,0,,$metin"$'\n'
  [[ -n $yazi ]] && { ASS_EV+="YAZI|$bas|$yazi"$'\n'; }
  echo "sahne $n: $d sn"
done
# ekran yazıları bir sonraki ekran yazısına kadar kalsın
python3 - "$W/yazilar.ass" "$t" <<PY
import sys
ev=r"""$ASS_EV""".strip().splitlines()
out,total=sys.argv[1],float(sys.argv[2])
def sec(s):h,m,x=s.split(':');return int(h)*3600+int(m)*60+float(x)
def ts(s):return f"{int(s//3600)}:{int(s%3600//60):02d}:{s%60:05.2f}"
y=[e.split('|',2) for e in ev if e.startswith('YAZI|')]
d=[e for e in ev if not e.startswith('YAZI|')]
lines=[]
for i,(_,b,txt) in enumerate(y):
    end=sec(y[i+1][1]) if i+1<len(y) else total
    lines.append(f"Dialogue: 0,{b},{ts(end)},Ekran,,0,0,0,,{txt}")
lines.append(f"Dialogue: 0,{ts(total-1.6)},{ts(total)},Etiket,,0,0,0,,#reklam")
hdr="""[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Ekran,$FONT,76,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,1,0,0,0,100,100,0,0,1,6,0,8,80,80,250,1
Style: Konusma,$FONT,56,&H00FFFFFF,&H00FFFFFF,&H00000000,&H64000000,1,0,0,0,100,100,0,0,1,5,1,2,90,90,500,1
Style: Etiket,$FONT,38,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,1,0,0,0,100,100,0,0,1,3,0,9,40,40,60,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
open(out,'w',encoding='utf-8').write(hdr+"\n".join(lines+d)+"\n")
PY
ffmpeg -v error -y -f concat -safe 0 -i "$W/liste.txt" -c copy "$W/video.mp4"
ffmpeg -v error -y -f concat -safe 0 -i "$W/aliste.txt" -c:a pcm_s16le "$W/ses.wav"
MUZIK="$W/muzik.mp3"; curl -sf -m 60 -o "$MUZIK" "https://assets.mixkit.co/music/839/839.mp3" || MUZIK=""
if [[ -n $MUZIK ]]; then
  ffmpeg -v error -y -i "$W/video.mp4" -i "$W/ses.wav" -ss 8 -i "$MUZIK" -filter_complex \
   "[0:v]ass=$W/yazilar.ass[v];[2:a]volume=0.12,afade=t=out:st=$(python3 -c "print($t-1.5)"):d=1.5[m];[1:a]volume=1.6[s];[s][m]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95[a]" \
   -map "[v]" -map "[a]" -t "$t" -c:v libx264 -preset medium -crf 23 -maxrate 6M -bufsize 12M -c:a aac -b:a 160k -movflags +faststart "$CIKTI"
else
  ffmpeg -v error -y -i "$W/video.mp4" -i "$W/ses.wav" -vf "ass=$W/yazilar.ass" -map 0:v -map 1:a -c:v libx264 -crf 23 -maxrate 6M -bufsize 12M -c:a aac -b:a 160k -movflags +faststart "$CIKTI"
fi
echo "Hazır: $(pwd)/$CIKTI ($t sn)"
