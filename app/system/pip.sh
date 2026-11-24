#!/bin/sh
# pip.sh — parte root do PIP (chamado pelo launcher via hbchannel exec). Cada comando imprime uma linha JSON.
#   prep <porta>                    fecha o app de HDMI da LG (senão o HDMI dentro da página fica preto)
#   hdmi-sub <porta> <x> <y> <w> <h> abre o HDMI e liga na saída secundária (SUB0), no retângulo dado
#                                   -> {ok, context, signal} (signal:false = porta sem aparelho ligado)
#   move <x> <y> <w> <h>            reposiciona o HDMI da SUB0
#   audio                           estado do som (audio/UMI/getStatus)
#   audio-on <pipelineId> <adec> <streamType>  liga o som de um pipeline (umilivetv = HDMI, umimedia = stream)
#                                   na saída principal; os sons se misturam
#   vol <pipelineId> <streamType> <0-100>
#   sub-on                          mostra a SUB0 (antes de pôr um vídeo nela; o stop a esconde)
#   stop                            fecha o HDMI da SUB0 e esconde a SUB0 (pode repetir)
#   hide-if-idle                    esconde a SUB0 se nenhuma página de PIP estiver usando (fmtvd chama)
#   signal <porta>                  {ok, signal}: o HDMI no grande tem imagem? (largura 0 = porta sem aparelho)
# Coordenadas sempre em 1920x1080 (o videooutput/getStatus mostra em 4K, mas o setDisplayWindow usa 1920x1080).

LUNA=${LUNA:-luna-send}
PIP_TMP=${PIP_TMP:-/tmp}
PIP_WAIT=${PIP_WAIT:-2}
PIP_APP=${PIP_APP:-org.webos.freemytv}
PIDF=$PIP_TMP/fmtv-pip.pid
CTXF=$PIP_TMP/fmtv-pip.ctx
OPENF=$PIP_TMP/fmtv-pip.open
ACTIVE=$PIP_TMP/fmtv-pip.active   # existe = a página de PIP está usando a SUB0
LOCK=$PIP_TMP/fmtv-pip.lock
PIP_FG=${PIP_FG:-/tmp/fmtv-foreground}  # app na frente (o fmtvd grava)
LOG=$PIP_TMP/fmtv-pip.log
VO=luna://com.webos.service.videooutput
UMI=luna://com.webos.service.audio/UMI
FULL='{"x":0,"y":0,"width":1920,"height":1080}'

log() { echo "$(date '+%F %T') $*" >> "$LOG"; }
call() { $LUNA -n 1 -w 4000 "$1" "$2" 2>/dev/null; }
nap() { usleep 100000 2>/dev/null || sleep 0.1 2>/dev/null || sleep 1; }
ok() { echo '{"ok":true}'; }
fail() { log "erro: $1"; echo "{\"ok\":false,\"error\":\"$1\"}"; }

close_hdmi() {
    # Desliga a SUB0 enquanto o context ainda vale: se o pipeline morre antes, a SUB0 fica congelada na última imagem.
    # O sink é obrigatório: sem ele a TV recusa e a SUB0 fica presa (preta ou congelada) depois que o pipeline morre.
    if [ -s "$CTXF" ]; then call $VO/disconnect "{\"context\":\"$(cat "$CTXF")\",\"sink\":\"SUB0\"}" >/dev/null; fi
    if [ -f "$PIDF" ]; then
        pid=$(cat "$PIDF")
        # Só mata se o pid ainda for o open (o número pode ter sido reaproveitado por outro processo root).
        if [ ! -r "/proc/$pid/cmdline" ] || tr '\0' ' ' < "/proc/$pid/cmdline" | grep -q 'extinputs/open'; then kill "$pid" 2>/dev/null; fi
    fi
    # Órfãos (o pid file se perdeu): o open deste app seguraria o HDMI até o reboot.
    pkill -f "extinputs/open.*\"appId\":\"$PIP_APP\"" 2>/dev/null
    rm -f "$PIDF" "$CTXF" "$OPENF"
}

# Uma chamada por vez (a página manda stop por vários caminhos e o fmtvd manda hide-if-idle).
# Trava velha (processo morto no meio) é quebrada depois de ~45 s, mais que o pior caso do hdmi-sub.
lock() {
    n=0
    until mkdir "$LOCK" 2>/dev/null; do
        n=$((n + 1))
        if [ $n -gt 450 ]; then rm -rf "$LOCK"; n=0; fi
        nap
    done
    trap 'rmdir "$LOCK" 2>/dev/null' EXIT INT TERM
}

# Camadas: a SUB0 sempre por cima da MAIN (a MAIN por cima deixa a tela cinza). Opacidade 0 esconde a SUB0.
compose() { call $VO/display/setCompositing "{\"composeOrder\":[{\"sink\":\"MAIN\",\"opacity\":255,\"zOrder\":0},{\"sink\":\"SUB0\",\"opacity\":$1,\"zOrder\":1}]}" >/dev/null; }
sub_on() { touch "$ACTIVE"; compose 255; call $VO/blankVideo '{"sink":"SUB0","blank":false}' >/dev/null; }
sub_hide() { call $VO/blankVideo '{"sink":"SUB0","blank":true}' >/dev/null; compose 0; }

# SUB0 presa: "connected" sem nenhum client nela (o pipeline morreu antes do disconnect, ex.: outro app tomou o HDMI).
# Ela reaparece preta quando a TV reinicia as camadas. Solta com um context temporário.
sub0_stale() {
    st=$(call $VO/getStatus '{}')
    echo "$st" | grep -q '"sinkName":"SUB0"' && return 1
    i=$(echo "$st" | grep -o '"sink":"[A-Z0-9]*"' | cut -d'"' -f4 | grep -n '^SUB0$' | cut -d: -f1)
    [ -n "$i" ] || return 1
    [ "$(echo "$st" | grep -o '"connected":[a-z]*' | cut -d: -f2 | sed -n "${i}p")" = "true" ]
}
free_sub0() {
    sub0_stale || return 0
    t='"context":"fmtvpipfree"'
    call $VO/register "{$t,\"appId\":\"$PIP_APP\"}" >/dev/null
    call $VO/connect "{$t,\"source\":\"VDEC\",\"sourcePort\":3,\"sink\":\"SUB0\",\"outputMode\":\"DISPLAY\"}" >/dev/null
    call $VO/disconnect "{$t,\"sink\":\"SUB0\"}" >/dev/null
    call $VO/unregister "{$t}" >/dev/null
    log "SUB0 presa solta"
}

window() { # context x y w h
    call $VO/display/setDisplayWindow "{\"context\":\"$1\",\"fullScreen\":false,\"originalInput\":$FULL,\"sourceInput\":$FULL,\"displayOutput\":{\"x\":$2,\"y\":$3,\"width\":$4,\"height\":$5}}" >/dev/null
}

hdmi_context() {
    call $VO/getStatus '{}' | grep -o "\"clientId\":\"[^\"]*\",\"appId\":\"$PIP_APP\",\"sinkName\":\"[A-Z0-9]*\",\"sourceName\":\"HDMI\"" | head -1 | cut -d'"' -f4
}

cmd_hdmi_sub() {
    port=$1; x=$2; y=$3; w=$4; h=$5
    close_hdmi
    # A conexão do open precisa ficar aberta (-i): se o luna-send sai, a TV fecha o pipeline do HDMI.
    nohup $LUNA -i luna://com.webos.service.utp.extinputs/open \
        "{\"inputSourceType\":\"HDMI\",\"options\":{\"appId\":\"$PIP_APP\",\"windowType\":\"NoWindow\"}}" > "$OPENF" 2>&1 &
    echo $! > "$PIDF"
    i=0; pipeline=""
    while [ $i -lt 50 ]; do
        pipeline=$(grep -o '"pipelineId":"[^"]*"' "$OPENF" 2>/dev/null | head -1 | cut -d'"' -f4)
        [ -n "$pipeline" ] && break
        nap; i=$((i + 1))
    done
    if [ -z "$pipeline" ]; then close_hdmi; fail open-falhou; return; fi
    call luna://com.webos.service.utp.extinputs/switchExternalInput "{\"pipelineId\":\"$pipeline\",\"portId\":$port}" >/dev/null
    # O HDMI entra na MAIN; o client dele aparece no videooutput depois que o sinal trava.
    i=0; ctx=""
    while [ $i -lt 3 ]; do
        sleep "$PIP_WAIT"
        ctx=$(hdmi_context)
        [ -n "$ctx" ] && break
        i=$((i + 1))
    done
    if [ -z "$ctx" ]; then close_hdmi; fail sem-contexto; return; fi
    call $VO/connect "{\"context\":\"$ctx\",\"source\":\"HDMI\",\"sourcePort\":3,\"sink\":\"SUB0\",\"outputMode\":\"DISPLAY\"}" >/dev/null
    window "$ctx" "$x" "$y" "$w" "$h"
    sub_on
    echo "$ctx" > "$CTXF"
    # Sem nada ligado na porta a TV cria o client mesmo assim: avisa, mas deixa montado
    # (se o aparelho ligar depois, a imagem aparece sozinha). O estado começa "unknown" por um instante.
    signal=true; i=0
    while [ $i -lt 3 ]; do
        st=$(call luna://com.webos.service.utp.extinputs/getSignalState "{\"pipelineId\":\"$pipeline\"}" | grep -o '"videoSignalState":"[a-z]*"' | cut -d'"' -f4)
        [ "$st" = "bad" ] && { signal=false; break; }
        [ "$st" = "good" ] && break
        sleep "$PIP_WAIT"; i=$((i + 1))
    done
    log "hdmi $port na SUB0 ($ctx) em $x,$y ${w}x$h, sinal=$signal"
    echo "{\"ok\":true,\"context\":\"$ctx\",\"signal\":$signal}"
}

cmd_move() {
    [ -s "$CTXF" ] || { fail sem-contexto; return; }
    window "$(cat "$CTXF")" "$1" "$2" "$3" "$4"
    ok
}

stop_all() {
    close_hdmi
    rm -f "$ACTIVE"
    sub_hide
    free_sub0
}
cmd_stop() { stop_all; ok; }

# HDMI sem aparelho ligado aparece no videooutput com largura 0 (o status da porta demora um pouco).
cmd_signal() {
    i=0; width=""
    while [ $i -lt 3 ]; do
        width=$(call $VO/getStatus '{}' | grep -o "\"width\":[0-9]*,\"contentType\":\"hdmi$1\"" | head -1 | cut -d: -f2 | cut -d, -f1)
        [ -n "$width" ] && break
        sleep "$PIP_WAIT"; i=$((i + 1))
    done
    if [ "$width" = "0" ]; then echo '{"ok":true,"signal":false}'; else echo '{"ok":true,"signal":true}'; fi
}

case "$1" in
audio|signal) ;;
*) lock ;;
esac

case "$1" in
prep) call luna://com.webos.applicationManager/closeByAppId "{\"id\":\"com.webos.app.hdmi$2\"}" >/dev/null; ok ;;
hdmi-sub) cmd_hdmi_sub "$2" "$3" "$4" "$5" "$6" ;;
move) cmd_move "$2" "$3" "$4" "$5" ;;
audio) call $UMI/getStatus '{}' | tr -d '\n'; echo ;;
signal) cmd_signal "$2" ;;
audio-on)
    if [ "$4" = "umimedia" ]; then attr='{"sourceType":"MEDIA","sourceAttribute":"MEDIA","pipelinePurpose":[]}'
    else attr='{"sourceType":"HDMI","sourceAttribute":"HDMI","pipelinePurpose":["AUDIO_NORMAL"]}'; fi
    call $UMI/connect "{\"source\":\"ADEC\",\"sourcePort\":$3,\"sink\":\"MAIN\",\"pipelineId\":\"$2\",\"pipelineAttribute\":$attr,\"streamType\":\"${4:-umilivetv}\"}" >/dev/null
    ok ;;
vol) call $UMI/setInputVolume "{\"pipelineId\":\"$2\",\"streamType\":\"$3\",\"volume\":$4}" >/dev/null; ok ;;
sub-on) sub_on; ok ;;
stop) cmd_stop ;;
hide-if-idle)
    # Chamado pelo fmtvd depois de cada troca de app: o app novo reinicia as camadas e a SUB0 (preta) reaparece.
    # Marca presa com outro app na frente = a página de PIP morreu sem stop: limpa tudo.
    fg=$(cat "$PIP_FG" 2>/dev/null)
    if [ -f "$ACTIVE" ] && { [ -z "$fg" ] || [ "$fg" = "$PIP_APP" ]; }; then echo '{"ok":true,"hidden":false}'
    else stop_all; echo '{"ok":true,"hidden":true}'; fi ;;
*) fail comando ;;
esac
