#!/usr/bin/env bash
# Apaga un microservicio para la demo de tolerancia a fallos.
#   ./chaos/caer.sh catalogo          # escenario 1: el cotizador usa la caché
#   ./chaos/caer.sh notificaciones    # escenario 2: las 2 instancias (lag crece)
#   ./chaos/caer.sh notificaciones-1  # escenario 3: una instancia (rebalanceo)
#   ./chaos/caer.sh agenda            # escenario 4: el agente pide horario y escala
#   ./chaos/caer.sh crm               # escenario 5: leads en cola, se reintentan
set -euo pipefail
cd "$(dirname "$0")/.."

objetivo="${1:?Indica el servicio: catalogo | cotizador | crm | agenda | notificaciones | notificaciones-N}"
if [[ "$objetivo" =~ ^notificaciones-[0-9]+$ ]]; then
  contenedor="$(docker compose ps -q notificaciones | sed -n "${objetivo##*-}p")"
  [[ -n "$contenedor" ]] || { echo "No existe la instancia $objetivo"; exit 1; }
  docker stop "$contenedor" >/dev/null
else
  docker compose stop "$objetivo"
fi
echo "💥 $objetivo apagado. Mira el panel: http://localhost:8080/panel.html"
