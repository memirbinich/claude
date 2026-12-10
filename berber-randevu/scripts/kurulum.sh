#!/usr/bin/env bash
# Berber Randevu – tek komutla sunucu kurulumu (Ubuntu 22.04 / 24.04: Google Cloud, Hetzner, Oracle vb.)
#
# Kullanım (sunucuya SSH ile bağlandıktan sonra):
#   curl -fsSL https://raw.githubusercontent.com/memirbinich/claude/claude/hopeful-pascal-u669u6/berber-randevu/scripts/kurulum.sh | bash
#
# Yaptıkları: güvenlik duvarında 80/443'ü açar, Docker'ı kurar, kodu indirir, .env dosyasını
# sorularınıza göre oluşturur, siteyi HTTPS ile başlatır, ilk işletmeyi ve "berber-guncelle" komutunu ekler.
# Tekrar çalıştırmak güvenlidir (mevcut ayarlar ve veriler korunur).
set -euo pipefail

REPO="https://github.com/memirbinich/claude.git"
BRANCH="${BRANCH:-claude/hopeful-pascal-u669u6}"
DIR="/opt/berber"
APP="$DIR/berber-randevu"

say()  { printf '\n\033[1;36m▶ %s\033[0m\n' "$*"; }
ok()   { printf '\033[1;32m✓ %s\033[0m\n' "$*"; }
warn() { printf '\033[1;33m! %s\033[0m\n' "$*"; }
die()  { printf '\033[1;31m✗ %s\033[0m\n' "$*" >&2; exit 1; }
# Questions read from the terminal even when the script itself arrives through a pipe.
ask()  { local __v; read -r -p "$2" __v </dev/tty; printf -v "$1" '%s' "$__v"; }
asks() { local __v; read -r -s -p "$2" __v </dev/tty; echo; printf -v "$1" '%s' "$__v"; }

[ -r /dev/tty ] || die "Bu betik etkileşimli çalışır; lütfen SSH ile bağlı bir terminalde çalıştırın."
command -v apt-get >/dev/null || die "Bu betik Ubuntu/Debian içindir."
SUDO=""; [ "$(id -u)" -eq 0 ] || SUDO="sudo"

say "Berber Randevu sunucu kurulumu"

# ---------- 1. Sorular ----------
if [ -f "$APP/.env" ]; then
  ok "Mevcut kurulum bulundu; ayarlar korunacak ($APP/.env)."
  EXISTING=1
else
  EXISTING=0
  echo "Birkaç bilgi soracağım. Şifreler yazarken ekranda görünmez, bu normaldir."
  ask DOMAIN   "1) Sitenin adresi (ör. ornekberber.duckdns.org): "
  DOMAIN="${DOMAIN#https://}"; DOMAIN="${DOMAIN#http://}"; DOMAIN="${DOMAIN%%/*}"
  [[ "$DOMAIN" =~ ^[A-Za-z0-9.-]+\.[A-Za-z]{2,}$ ]] || die "Adres geçersiz: $DOMAIN"
  ask DUCKTOKEN "2) DuckDNS token (duckdns.org sayfasının üstünde; yoksa boş bırakın): "
  ask GMAIL    "3) Gmail adresiniz (mailler bu adresten gider): "
  [[ "$GMAIL" == *@*.* ]] || die "E-posta geçersiz: $GMAIL"
  asks GPASS   "4) Gmail uygulama şifresi (16 harf): "
  GPASS="${GPASS// /}"
  [ ${#GPASS} -ge 16 ] || warn "Uygulama şifresi genelde 16 harftir; yanlışsa sonra .env dosyasından düzeltebilirsiniz."
  ask BIZNAME  "5) İlk işletmenin adı (ör. Ali Usta Berber): "
  [ -n "$BIZNAME" ] || die "İşletme adı boş olamaz."
  while true; do
    asks PANELPW "6) Panel şifresi (en az 10 karakter, harf + rakam): "
    asks PANELPW2 "   Panel şifresi (tekrar): "
    [ "$PANELPW" = "$PANELPW2" ] || { warn "Şifreler eşleşmedi, tekrar deneyin."; continue; }
    [ ${#PANELPW} -ge 10 ] && [[ "$PANELPW" =~ [0-9] ]] && [[ "$PANELPW" =~ [A-Za-z] ]] && break
    warn "Şifre en az 10 karakter olmalı ve harf + rakam içermeli."
  done
fi

# ---------- 2. Güvenlik duvarı (Oracle Ubuntu imajı 80/443'ü varsayılan olarak kapatır) ----------
say "Güvenlik duvarı: 80 ve 443 açılıyor"
if command -v iptables >/dev/null; then
  for p in 80 443; do
    $SUDO iptables -C INPUT -p tcp --dport "$p" -m state --state NEW -j ACCEPT 2>/dev/null \
      || $SUDO iptables -I INPUT 5 -p tcp --dport "$p" -m state --state NEW -j ACCEPT
  done
  if command -v netfilter-persistent >/dev/null; then $SUDO netfilter-persistent save >/dev/null 2>&1 || true; fi
fi
if command -v ufw >/dev/null && $SUDO ufw status 2>/dev/null | grep -q "Status: active"; then
  $SUDO ufw allow 80/tcp >/dev/null; $SUDO ufw allow 443/tcp >/dev/null
fi
ok "Portlar açık (bulut panelinde de HTTP/HTTPS izni açık olmalı)."

# ---------- 3. Paketler ----------
say "Gerekli programlar kuruluyor (birkaç dakika sürebilir)"
$SUDO apt-get update -qq
$SUDO DEBIAN_FRONTEND=noninteractive apt-get install -y -qq git curl ca-certificates openssl >/dev/null
if ! command -v docker >/dev/null; then
  curl -fsSL https://get.docker.com | $SUDO sh >/dev/null
fi
$SUDO systemctl enable --now docker >/dev/null 2>&1 || true
ok "Docker $($SUDO docker --version | awk '{print $3}' | tr -d ,) hazır."

# Small servers (1 GB RAM) need swap to build the image comfortably.
if [ "$(awk '/MemTotal/ {print int($2/1024)}' /proc/meminfo)" -lt 2000 ] && ! $SUDO swapon --show | grep -q .; then
  say "Az bellek tespit edildi, 2 GB takas alanı ekleniyor"
  $SUDO fallocate -l 2G /swapfile && $SUDO chmod 600 /swapfile && $SUDO mkswap /swapfile >/dev/null && $SUDO swapon /swapfile
  grep -q '/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' | $SUDO tee -a /etc/fstab >/dev/null
  ok "Takas alanı eklendi."
fi

# ---------- 4. Kod ----------
say "Kod indiriliyor"
if [ -d "$DIR/.git" ]; then
  $SUDO git -C "$DIR" fetch -q origin "$BRANCH" && $SUDO git -C "$DIR" checkout -q "$BRANCH" && $SUDO git -C "$DIR" pull -q --ff-only origin "$BRANCH"
else
  $SUDO git clone -q -b "$BRANCH" "$REPO" "$DIR"
fi
ok "Kod: $APP"

# ---------- 5. Ayarlar ----------
if [ "$EXISTING" -eq 0 ]; then
  say "Ayar dosyası oluşturuluyor"
  SECRET="$(openssl rand -hex 32)"
  $SUDO tee "$APP/.env" >/dev/null <<EOF
# Kurulum betiği tarafından oluşturuldu: $(date -u +%Y-%m-%d)
DOMAIN=$DOMAIN
BASE_URL=https://$DOMAIN
SESSION_SECRET=$SECRET
TRUST_PROXY=1
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=$GMAIL
SMTP_PASS=$GPASS
MAIL_FROM=$GMAIL
EOF
  $SUDO chmod 600 "$APP/.env"
  ok "Ayarlar kaydedildi (sadece yönetici okuyabilir)."
else
  DOMAIN="$($SUDO grep -E '^DOMAIN=' "$APP/.env" | cut -d= -f2-)"
  [ -n "$DOMAIN" ] || die "$APP/.env içinde DOMAIN= satırı yok. Ekleyip tekrar çalıştırın."
fi

# ---------- 6. DuckDNS ----------
PUBLIC_IP="$(curl -fsS --max-time 10 https://api.ipify.org || true)"
if [ "$EXISTING" -eq 0 ] && [ -n "${DUCKTOKEN:-}" ] && [[ "$DOMAIN" == *.duckdns.org ]]; then
  say "DuckDNS adresi bu sunucuya yönlendiriliyor"
  SUB="${DOMAIN%.duckdns.org}"
  if [ "$(curl -fsS --max-time 15 "https://www.duckdns.org/update?domains=$SUB&token=$DUCKTOKEN&ip=$PUBLIC_IP")" = "OK" ]; then
    ok "$DOMAIN → $PUBLIC_IP"
  else
    warn "DuckDNS güncellenemedi; duckdns.org sayfasında IP'yi ($PUBLIC_IP) elle yazın."
  fi
  # Keep the address pointing here even if the cloud provider changes the public IP after a restart.
  echo "url=https://www.duckdns.org/update?domains=$SUB&token=$DUCKTOKEN&ip=" | $SUDO tee /etc/duckdns.conf >/dev/null
  $SUDO chmod 600 /etc/duckdns.conf
  echo '*/5 * * * * root curl -fsS --max-time 15 -K /etc/duckdns.conf -o /dev/null' | $SUDO tee /etc/cron.d/duckdns >/dev/null
  ok "DuckDNS her 5 dakikada otomatik güncellenecek."
fi
DNS_IP="$(getent ahostsv4 "$DOMAIN" | awk 'NR==1{print $1}' || true)"
if [ -n "$PUBLIC_IP" ] && [ "$DNS_IP" != "$PUBLIC_IP" ]; then
  warn "$DOMAIN şu an '$DNS_IP' adresini gösteriyor, bu sunucu ise $PUBLIC_IP. HTTPS sertifikası için ikisinin aynı olması gerekir."
  warn "DNS ayarını düzeltin; site birkaç dakika içinde kendiliğinden HTTPS alır."
fi

# ---------- 7. Başlat ----------
say "Site derleniyor ve başlatılıyor (ilk seferde 5-10 dakika sürebilir)"
cd "$APP"
$SUDO docker compose up -d --build
for i in $(seq 1 60); do
  if $SUDO docker compose exec -T app node -e "fetch('http://127.0.0.1:3000/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" 2>/dev/null; then
    ok "Uygulama çalışıyor."; break
  fi
  [ "$i" -eq 60 ] && die "Uygulama başlamadı. Kayıtlar: sudo docker compose -f $APP/docker-compose.yml logs app"
  sleep 3
done

# ---------- 8. İlk işletme ----------
if [ "$EXISTING" -eq 0 ]; then
  say "İlk işletme oluşturuluyor"
  OUT="$($SUDO docker compose exec -T app npm run -s new-business -- --name "$BIZNAME" --password "$PANELPW" --email "$GMAIL" 2>&1 || true)"
  echo "$OUT"
  SLUG="$(echo "$OUT" | sed -n 's/^Oluşturuldu → \/\([^ ]*\).*/\1/p')"
  if [ -z "$SLUG" ]; then
    warn "İşletme oluşturulamadı (yukarıdaki mesaja bakın). Site çalışıyor; işletmeyi şu komutla ekleyebilirsiniz:"
    warn "cd $APP && sudo docker compose exec app npm run new-business -- --name \"$BIZNAME\" --password \"YeniGucluSifre2026\""
  fi
fi

# ---------- 9. Güncelleme komutu ----------
$SUDO tee /usr/local/bin/berber-guncelle >/dev/null <<EOF
#!/usr/bin/env bash
# Kodu günceller ve siteyi yeniden başlatır. Veriler korunur.
set -e
cd "$APP"
sudo git -C "$DIR" pull --ff-only origin "$BRANCH"
sudo docker compose up -d --build
sudo docker image prune -f >/dev/null
echo "Güncellendi."
EOF
$SUDO chmod +x /usr/local/bin/berber-guncelle

# ---------- 10. HTTPS kontrolü ----------
say "HTTPS kontrol ediliyor"
HTTPS_OK=0
for i in $(seq 1 24); do
  if curl -fsS --max-time 10 "https://$DOMAIN/healthz" >/dev/null 2>&1; then HTTPS_OK=1; break; fi
  sleep 5
done
[ "$HTTPS_OK" -eq 1 ] && ok "https://$DOMAIN çalışıyor." \
  || warn "HTTPS henüz hazır değil. DNS ve Oracle Security List (80/443) ayarlarını kontrol edin; düzelince kendiliğinden açılır."

cat <<EOF

────────────────────────────────────────────────────────
  Kurulum tamamlandı 🎉

  Müşteri sayfası : https://$DOMAIN/${SLUG:-<isletme-adresi>}
  İşletme paneli  : https://$DOMAIN/admin
  Panel girişi    : işletme adresi "${SLUG:-<isletme-adresi>}" + belirlediğiniz şifre

  Güncellemek için      : berber-guncelle
  Kayıtları görmek için : cd $APP && sudo docker compose logs -f app
  Yeni berber eklemek   : cd $APP && sudo docker compose exec app npm run new-business -- --name "..." --password "..."
────────────────────────────────────────────────────────
EOF
