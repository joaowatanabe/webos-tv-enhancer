#!/usr/bin/env bash
# Reaplica a limpeza da LG C1 (webOS 6) de forma idempotente, sem mexer em partições somente leitura.
# Uso: ./scripts/limpeza-tv.sh
# Variáveis opcionais: TV_IP (padrão: IP do device lgc1 do ares), SSH_KEY (padrão ~/.ssh/lgc1_root)
# Pré-requisito: launcher org.webos.freemytv aberto na memória (para chamadas Luna via scripts/tv-root.mjs).

set -euo pipefail

# O IP muda pelo DHCP: sem TV_IP, usa o do device do ares (o mesmo que o tv-root.mjs lê).
TV_IP="${TV_IP:-$(python3 -c 'import json,os,sys;d=json.load(open(os.path.expanduser("~/.webos/tv/novacom-devices.json")));print(next(x["host"] for x in d if x.get("name")==os.environ.get("DEVICE","lgc1")))' 2>/dev/null)}"
[ -n "$TV_IP" ] || { echo "Sem IP da TV: defina TV_IP ou cadastre o device com ares-setup-device." >&2; exit 1; }
SSH_KEY="${SSH_KEY:-$HOME/.ssh/lgc1_root}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TV_ROOT="$SCRIPT_DIR/tv-root.mjs"

if [ ! -f "$TV_ROOT" ]; then
    echo "Erro: $TV_ROOT não encontrado." >&2
    exit 1
fi

run_luna() {
    TV_IP="$TV_IP" node "$TV_ROOT" "$1"
}

run_ssh() {
    ssh -i "$SSH_KEY" "root@$TV_IP" "$1"
}

echo "=== [1/5] Medição ANTES ==="
run_ssh 'free -m'
run_luna 'luna-send -n 1 luna://com.webos.memorymanager/getCurrentMemState "{}"'

echo ""
echo "=== [2/5] Garantindo remoção dos 3 apps de fábrica (Gaming Portal, Mercado Play, Apple Music) ==="
INSTALLED_JSON="$(run_luna 'luna-send -n 1 luna://com.webos.applicationManager/listLaunchPoints "{}"')"
for app_id in com.twin.app.gamingportal com.mercadolibre.mercadoplay com.apple.applemusic; do
    if printf '%s' "$INSTALLED_JSON" | grep -q "\"id\":\"$app_id\""; then
        echo "Removendo $app_id..."
        run_luna "luna-send -n 1 luna://com.webos.appInstallService/remove '{\"id\":\"$app_id\"}'"
    else
        echo "Já removido: $app_id"
    fi
done

echo ""
echo "=== [3/5] Aplicando configurações Luna de privacidade, ACR e telemetria ==="
# Preserva explicitamente generalTermsAllowed, networkAllowed, voiceAllowed e voice2Allowed como true.
run_luna 'luna-send -n 1 luna://com.webos.settingsservice/setSystemSettings "{\"settings\":{\"eulaStatus\":{\"additional3Allowed\":false,\"additionalDataAllowed\":false,\"takeOnAllowed\":false,\"additional2Allowed\":false,\"additional1Allowed\":false,\"marketingOnAllowed\":false,\"generalTermsAllowed\":true,\"chpAllowed\":false,\"customAdAllowed\":false,\"remoteDiagAllowed\":false,\"acrOnAllowed\":false,\"thirdPartySharingAllowed\":false,\"networkAllowed\":true,\"shoppingOnAllowed\":false,\"cookiesAllowed\":false,\"customadsAllowed\":false,\"additional5Allowed\":false,\"acrAllowed\":false,\"voice2Allowed\":true,\"voiceAllowed\":true,\"additional4Allowed\":false,\"acrGdprAllowed\":false,\"acrAdAllowed\":false}}}"'

run_luna 'luna-send -n 1 luna://com.webos.settingsservice/setSystemSettings "{\"category\":\"option\",\"settings\":{\"livePlus\":\"off\",\"livePromotion\":\"off\",\"promotionStreamer\":\"off\",\"webOSPromotionVideo\":\"off\",\"channelplusPopup\":\"off\",\"faultLogUpload\":false,\"dbgLogUpload\":false,\"watchedListCollection\":\"off\",\"hbbTvDeviceId\":\"off\",\"hbbTvDnt\":\"on\",\"channelplus\":\"off\"}}"'

run_luna 'luna-send -n 1 luna://com.webos.settingsservice/setSystemSettings "{\"category\":\"general\",\"settings\":{\"homePromotion\":\"off\",\"screenSaverAd\":\"off\",\"customizedAd\":\"off\",\"aiNudge\":\"off\",\"aiChannel\":\"off\",\"lmt\":\"on\",\"doNotSellMyPersonalInformation\":\"on\"}}"'

# Garante adCookie="off" após alterar lmt/doNotSellMyPersonalInformation (webOS pode reativar adCookie ao salvar lmt).
run_luna 'luna-send -n 1 luna://com.webos.settingsservice/setSystemSettings "{\"category\":\"general\",\"settings\":{\"adCookie\":\"off\"}}"'

echo ""
echo "=== [4/5] Parando daemons de telemetria/anúncios/preload (runtime) e fechando LG Channels ==="
run_ssh 'systemctl stop rdxd.service uploadd.service nudge.service remotelogger.service lgchannelurl.service preload-manager.service 2>/dev/null || true; pkill -x admanager 2>/dev/null || true'

# Fecha apenas com.webos.app.lgchannels; NÃO fecha airplay (uso via Mac) nem com.webos.app.home (observado pelo fmtvd).
RUNNING_JSON="$(run_luna 'luna-send -n 1 luna://com.webos.applicationManager/running "{}"')"
if printf '%s' "$RUNNING_JSON" | grep -q '"id":"com.webos.app.lgchannels"'; then
    echo "Fechando com.webos.app.lgchannels..."
    run_luna 'luna-send -n 1 luna://com.webos.applicationManager/closeByAppId "{\"id\":\"com.webos.app.lgchannels\"}"'
else
    echo "Já fechado: com.webos.app.lgchannels"
fi

echo ""
echo "=== [5/5] Medição DEPOIS ==="
sleep 1
run_ssh 'free -m'
run_luna 'luna-send -n 1 luna://com.webos.memorymanager/getCurrentMemState "{}"'
