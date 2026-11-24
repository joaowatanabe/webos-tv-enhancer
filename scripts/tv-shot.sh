#!/usr/bin/env bash
# Print da tela da TV (vídeo + interface) em ./shots/<data>.jpg; imprime o caminho.
# Precisa de root (capture service + scp). IP e chave vêm do device do ares (DEVICE, padrão lgc1) ou de TV_IP / TV_KEY.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
[ -f "$ROOT/.env" ] && . "$ROOT/.env"
read -r ARES_IP ARES_KEY < <(python3 -c '
import json, os, sys
try:
    d = [e for e in json.load(open(os.path.expanduser("~/.webos/tv/novacom-devices.json"))) if e["name"] == sys.argv[1]][0]
    print(d["host"], (d.get("privateKey") or {}).get("openSsh", ""))
except Exception:
    print("", "")
' "${DEVICE:-lgc1}")
IP="${TV_IP:-$ARES_IP}"
KEY="${TV_KEY:-$HOME/.ssh/$ARES_KEY}"
node "$ROOT/scripts/tv-root.mjs" 'rm -f /tmp/fmtv-shot.jpg; luna-send -n 1 -w 8000 luna://com.webos.service.capture/executeOneShot "{\"path\":\"/tmp/fmtv-shot.jpg\",\"method\":\"DISPLAY\",\"width\":960,\"height\":540,\"format\":\"JPEG\"}"' >/dev/null
mkdir -p "$ROOT/shots"
OUT="$ROOT/shots/$(date +%Y%m%d-%H%M%S).jpg"
scp -q -i "$KEY" "root@$IP:/tmp/fmtv-shot.jpg" "$OUT" 2>/dev/null
echo "$OUT"
