#!/usr/bin/env bash
# Vuelve a encender todo lo que se apagó (conserva el número de instancias).
set -euo pipefail
cd "$(dirname "$0")/.."
docker compose start
echo "✅ Sistema restaurado. El lag de Kafka debería bajar a 0 en segundos."
