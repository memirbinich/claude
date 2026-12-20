"""Tek komutla başlat:  python run.py"""
import os
import socket
import sys
from pathlib import Path

from dotenv import load_dotenv

BASE = Path(__file__).resolve().parent
load_dotenv(BASE / ".env")


def local_ip() -> str:
    # UDP "connect" paket göndermez; sadece hangi ağ arayüzünün kullanılacağını öğrenir.
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("10.255.255.255", 1))
        return s.getsockname()[0]
    except OSError:
        return "127.0.0.1"
    finally:
        s.close()


def main():
    if not os.getenv("APP_PIN"):
        print("HATA: .env dosyasında APP_PIN tanımlı değil. .env.example dosyasını .env olarak kopyalayıp düzenle.")
        sys.exit(1)
    port = int(os.getenv("PORT", "8000"))
    ip = local_ip()
    print("=" * 56)
    print("  Takip uygulaması çalışıyor")
    print(f"  Bu bilgisayardan : http://localhost:{port}")
    print(f"  Telefondan       : http://{ip}:{port}")
    print("  (Telefon aynı Wi-Fi ağında olmalı)")
    print(f"  Claude API       : {'tanımlı' if os.getenv('ANTHROPIC_API_KEY') else 'TANIMLI DEĞİL (foto analizi kapalı)'}")
    print("=" * 56, flush=True)

    import uvicorn
    os.chdir(BASE)
    uvicorn.run("app.main:app", host="0.0.0.0", port=port, log_level="warning")


if __name__ == "__main__":
    main()
