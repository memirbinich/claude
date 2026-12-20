#!/usr/bin/env bash
# macOS / Linux: ./baslat.sh
set -e
cd "$(dirname "$0")"
if [ ! -d .venv ]; then
  echo "İlk kurulum yapılıyor..."
  python3 -m venv .venv
  .venv/bin/pip install -q -r requirements.txt
fi
if [ ! -f .env ]; then
  cp .env.example .env
  echo ".env oluşturuldu. APP_PIN ve ANTHROPIC_API_KEY değerlerini düzenleyip tekrar çalıştır."
  exit 1
fi
exec .venv/bin/python run.py
