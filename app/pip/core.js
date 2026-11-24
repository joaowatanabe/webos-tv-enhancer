// Lógica pura do PIP (sem DOM nem rede): posições, plano de montagem, Twitch e som.
// No navegador vira window.PipCore; no Node (testes), module.exports.
(function(root, factory) {
    var api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.PipCore = api;
})(this, function() {
    'use strict';

    // Tamanhos do canto em coordenadas 1920x1080 (as mesmas do setDisplayWindow).
    var SIZES = { P: [480, 270], M: [640, 360], G: [960, 540] };
    var MARGIN = 48;
    var SUB_OPTION = '{"option":{"avSink":{"videoSink":{"type":"sub_video"}}}}';

    function rectFor(pos, size) {
        var wh = SIZES[size] || SIZES.M, w = wh[0], h = wh[1];
        var right = pos === 'tr' || pos === 'br', bottom = pos === 'bl' || pos === 'br';
        return { x: right ? 1920 - MARGIN - w : MARGIN, y: bottom ? 1080 - MARGIN - h : MARGIN, width: w, height: h };
    }

    // 'hdmi:1' | 'twitch:login' | 'url:https://...'
    function parseSource(s) {
        var m = /^hdmi:([1-4])$/.exec(s || '');
        if (m) return { kind: 'hdmi', port: Number(m[1]) };
        m = /^twitch:([A-Za-z0-9_]{1,25})$/.exec(s || '');
        if (m) return { kind: 'twitch', login: m[1].toLowerCase() };
        m = /^url:(https?:\/\/.+)$/.exec(s || '');
        if (m) return { kind: 'url', url: m[1] };
        return null;
    }

    // Ordem de montagem: quem vai pra SUB0 pelo root (HDMI no canto) entra antes, porque toma a MAIN e é movido depois.
    // Nos outros casos o canto entra primeiro e o grande por último.
    function buildPlan(big, small) {
        var b = parseSource(big), s = parseSource(small);
        if (!b || !s) return { error: 'fonte-invalida' };
        if (b.kind === 'hdmi' && s.kind === 'hdmi') return { error: 'dois-hdmi' };
        return { steps: [
            { slot: 'small', src: s, path: s.kind === 'hdmi' ? 'root-sub' : 'web-sub' },
            { slot: 'big', src: b, path: b.kind === 'hdmi' ? 'hdmi-main' : 'web-main' }
        ] };
    }

    function mediaType(url, sub) {
        var path = String(url).split('?')[0];
        var type = /\.mp4$/i.test(path) ? 'video/mp4' : 'application/vnd.apple.mpegurl';
        return sub ? type + ';mediaOption=' + encodeURIComponent(SUB_OPTION) : type;
    }

    function usherUrl(login, tok) {
        var p = Math.floor(100000 + Math.random() * 900000);
        return 'https://usher.ttvnw.net/api/channel/hls/' + login + '.m3u8?allow_source=true&p=' + p +
            '&sig=' + encodeURIComponent(tok.signature) + '&token=' + encodeURIComponent(tok.value);
    }

    // Master playlist da Twitch: cada variante é uma linha #EXT-X-STREAM-INF (com VIDEO="...") seguida da URL.
    function pickVariant(master, want) {
        var lines = String(master).split(/\r?\n/), first = null;
        for (var i = 0; i < lines.length - 1; i++) {
            if (lines[i].indexOf('#EXT-X-STREAM-INF') !== 0) continue;
            var url = lines[i + 1].trim();
            if (!/^https?:/.test(url)) continue;
            if (!first) first = url;
            if (lines[i].indexOf('VIDEO="' + want + '"') !== -1) return url;
        }
        return first;
    }

    function pipelines(umi, streamType) {
        var out = [], a = (umi && umi.audio) || [];
        for (var i = 0; i < a.length; i++) if (a[i].streamType === streamType) out = out.concat(a[i].pipelineInfo || []);
        return out;
    }
    function connected(p) {
        var ss = p.sourceSinkInfo || [];
        for (var i = 0; i < ss.length; i++) if (ss[i].connectStatus !== false) return ss[i];
        return null;
    }

    // Comandos do pip.sh pra deixar o som como pedido. Quem carrega por último toma a saída de som, então
    // qualquer fonte pode ficar sem saída: liga cada uma num ADEC livre (os sons se misturam) e aplica o volume.
    // want = {hdmi, stream}: volume 0-100, ou null = fonte ausente.
    function audioPlan(umi, want) {
        var cmds = [], used = {}, all = (umi && umi.audio) || [], i, j;
        for (i = 0; i < all.length; i++) {
            var info = all[i].pipelineInfo || [];
            for (j = 0; j < info.length; j++) { var c = connected(info[j]); if (c) used[c.source] = true; }
        }
        function freeAdec() {
            var port = used.ADEC0 ? 1 : 0;
            used['ADEC' + port] = true;
            return port;
        }
        [['umilivetv', want.hdmi], ['umimedia', want.stream]].forEach(function(f) {
            var type = f[0], vol = f[1], p = pipelines(umi, type)[0];
            if (vol === null || vol === undefined || !p) return;
            if (!connected(p)) cmds.push('audio-on ' + p.pipelineId + ' ' + freeAdec() + ' ' + type);
            cmds.push('vol ' + p.pipelineId + ' ' + type + ' ' + vol);
        });
        return cmds;
    }

    function stepVolume(v, delta) {
        var n = Math.round(((Number(v) || 0) + delta) / 10) * 10;
        return Math.max(0, Math.min(100, n));
    }

    // Roda os passos em sequência enquanto alive() for verdadeiro (checado antes de cada passo).
    // Resolve true se rodou tudo, false se parou no meio (a página saiu da frente ou outra montagem começou).
    function runSteps(steps, fn, alive) {
        return steps.reduce(function(p, step) {
            return p.then(function(ok) { return ok && alive() ? Promise.resolve(fn(step)).then(function() { return true; }) : false; });
        }, Promise.resolve(true)).then(function(ok) { return ok && alive(); });
    }

    // Resolve com o valor da promessa, ou com fallback se ela demorar mais que ms (ou falhar).
    function withTimeout(p, ms, fallback) {
        return new Promise(function(resolve) {
            var t = setTimeout(function() { resolve(fallback); }, ms);
            Promise.resolve(p).then(function(v) { clearTimeout(t); resolve(v); }, function() { clearTimeout(t); resolve(fallback); });
        });
    }

    function sourceLabel(s, inputs) {
        var src = parseSource(s);
        if (!src) return '—';
        if (src.kind === 'hdmi') {
            for (var i = 0; i < (inputs || []).length; i++) if (inputs[i].app === 'com.webos.app.hdmi' + src.port) return inputs[i].cap;
            return 'HDMI ' + src.port;
        }
        if (src.kind === 'twitch') return 'Twitch · ' + src.login;
        return 'Link';
    }

    return {
        SIZES: SIZES, MARGIN: MARGIN, rectFor: rectFor, parseSource: parseSource, buildPlan: buildPlan, mediaType: mediaType,
        usherUrl: usherUrl, pickVariant: pickVariant, audioPlan: audioPlan, stepVolume: stepVolume, sourceLabel: sourceLabel,
        runSteps: runSteps, withTimeout: withTimeout
    };
});
