// Tela de PIP: monta os dois vídeos (grande = saída MAIN, canto = saída SUB0) e o som de cada um.
// A lógica pura está em core.js; o que o navegador não faz (HDMI no canto, som por fonte) vai pro pip.sh (root).
var CFG = (function() {
    var base = window.LAUNCHER_DEFAULTS || {}, mine = window.LAUNCHER_CONFIG || {}, out = {}, k;
    for (k in base) out[k] = base[k];
    for (k in mine) out[k] = mine[k];
    return out;
})();
var Core = window.PipCore;
var vBig = document.getElementById('vBig');
var vSmall = document.getElementById('vSmall');
var APPDIR = decodeURIComponent(location.pathname).replace(/\/[^\/]*$/, '');
var STATE_KEY = 'fmtv_pip';
var busy = false;
var gen = 0;               // muda a cada teardown: uma montagem antiga para de rodar
var remountPending = false;
var current = {};          // slot -> passo montado ({slot, src, path})
var lastRetry = {};        // slot -> hora da última recarga por erro (token vencido)
var MSG = {
    'dois-hdmi': 'Dois HDMIs ao mesmo tempo não dá.',
    'fonte-invalida': 'Escolha o que vai no grande e no canto.'
};

function loadState() {
    var s = null;
    try { s = JSON.parse(localStorage.getItem(STATE_KEY) || 'null'); } catch (e) {}
    s = s || {};
    var recents = s.recents || [];
    return {
        big: s.big || 'hdmi:1',
        small: s.small || (recents[0] ? 'twitch:' + recents[0] : null),
        pos: s.pos || 'br',
        size: s.size || 'M',
        vol: s.vol || { big: 100, small: 0 },
        recents: recents
    };
}
var state = loadState();
function saveState() { try { localStorage.setItem(STATE_KEY, JSON.stringify(state)); } catch (e) {} }

function wait(ms) { return new Promise(function(r) { setTimeout(r, ms); }); }

var toastTimer = null;
function toast(msg, ms) {
    var el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('on');
    clearTimeout(toastTimer);
    if (ms !== 0) toastTimer = setTimeout(function() { el.classList.remove('on'); }, ms || 3500);
}
function toastOff() { clearTimeout(toastTimer); document.getElementById('toast').classList.remove('on'); }
var BUSY_MSG = 'Trocando…';
// Some só com o "Trocando…": um aviso que apareceu durante a montagem (sem sinal, offline) fica na tela.
function busyOff() { if (document.getElementById('toast').textContent === BUSY_MSG) toastOff(); }

// Roda o pip.sh como root (Homebrew Channel). Resolve com o JSON da última linha, ou null.
// Limite de 45 s (mais que o pior caso do hdmi-sub): uma chamada travada não prende a tela.
function root(args) {
    return Core.withTimeout(new Promise(function(resolve) {
        if (!window.webOS || !webOS.service) { resolve(null); return; }
        try {
            webOS.service.request('luna://org.webosbrew.hbchannel.service', {
                method: 'exec',
                parameters: { command: 'sh ' + APPDIR + '/system/pip.sh ' + args.join(' ') },
                onSuccess: function(r) {
                    var lines = String(r.stdoutString || '').trim().split('\n');
                    try { resolve(JSON.parse(lines[lines.length - 1])); } catch (e) { resolve(null); }
                },
                onFailure: function() { resolve(null); }
            });
        } catch (e) { resolve(null); }
    }), 45000, null);
}

function clearVideo(v) {
    try { v.pause(); } catch (e) {}
    while (v.firstChild) v.removeChild(v.firstChild);
    v.removeAttribute('src');
    try { v.load(); } catch (e) {}
}
function setSource(v, type, url) {
    clearVideo(v);
    var s = document.createElement('source');
    s.type = type;
    s.src = url;
    v.appendChild(s);
    v.load();
    var p = v.play();
    if (p && p.catch) p.catch(function() {});
}
function placeSmall() {
    var r = Core.rectFor(state.pos, state.size);
    vSmall.style.left = r.x + 'px'; vSmall.style.top = r.y + 'px';
    vSmall.style.width = r.width + 'px'; vSmall.style.height = r.height + 'px';
}

function streamUrl(src, want) {
    if (src.kind === 'twitch') return PipTwitch.streamUrl(src.login, want);
    return Promise.resolve(src.url);
}
function failStream(src, err) {
    if (err && err.message === 'timeout') toast('Sem conexão com a ' + (src.kind === 'twitch' ? 'Twitch.' : 'internet.'), 5000);
    else toast(src.kind === 'twitch' ? src.login + ' está offline.' : 'Não consegui abrir o link.', 5000);
}

// alive(): a montagem ainda vale (a página está na frente e não houve teardown depois que ela começou).
function runStep(step, alive) {
    var src = step.src;
    current[step.slot] = step;
    if (step.path === 'hdmi-main') {
        return root(['prep', src.port]).then(function() {
            if (!alive()) return;
            setSource(vBig, 'service/webos-external', 'ext://hdmi:' + src.port);
            root(['signal', src.port]).then(function(res) {
                if (res && res.signal === false && alive()) toast('Sem sinal no HDMI ' + src.port + '.', 5000);
            });
        });
    }
    if (step.path === 'root-sub') {
        var r = Core.rectFor(state.pos, state.size);
        return root(['prep', src.port])
            .then(function() { return alive() ? root(['hdmi-sub', src.port, r.x, r.y, r.width, r.height]) : { ok: true }; })
            .then(function(res) {
                if (res && res.ok) { if (res.signal === false) toast('Sem sinal no HDMI ' + src.port + '.', 5000); return; }
                toast(res && res.error === 'sem-contexto' ? 'Sem sinal no HDMI ' + src.port + '.' : 'Não consegui abrir o HDMI ' + src.port + '.', 5000);
            });
    }
    var sub = step.path === 'web-sub', v = sub ? vSmall : vBig;
    return (sub ? root(['sub-on']) : Promise.resolve())
        .then(function() { return streamUrl(src, sub ? '720p60' : '1080p60'); })
        .then(function(url) { if (alive()) setSource(v, Core.mediaType(url, sub), url); },
              function(err) { if (alive()) failStream(src, err); });
}

function teardown() {
    gen++;
    clearVideo(vBig);
    clearVideo(vSmall);
    current = {};
    return root(['stop']).then(function() { return wait(500); });
}

function planSteps() {
    if (!state.small) {
        var b = Core.parseSource(state.big);
        if (!b) return { error: 'fonte-invalida' };
        return { steps: [{ slot: 'big', src: b, path: b.kind === 'hdmi' ? 'hdmi-main' : 'web-main' }] };
    }
    return Core.buildPlan(state.big, state.small);
}

// Monta os dois vídeos. Se a página sair da frente (ou houver teardown) no meio, para e limpa o que montou.
// Chamada durante outra montagem (ou com a página escondida) fica pendente e roda depois, com o estado mais novo.
function applyLayout() {
    if (busy || document.hidden) { remountPending = true; return Promise.resolve(); }
    busy = true;
    remountPending = false;
    toast(BUSY_MSG, 0);
    placeSmall();
    return teardown().then(function() {
        var myGen = gen;
        var alive = function() { return gen === myGen && !document.hidden; };
        var plan = planSteps();
        if (plan.error) { toast(MSG[plan.error], 5000); return; }
        return Core.runSteps(plan.steps, function(step) {
            return runStep(step, alive).then(function() { return wait(800); });
        }, alive).then(function(ok) {
            if (ok) { busyOff(); scheduleAudio(1500); return; }
            // Saiu no meio: o passo que estava rodando pode ter montado algo depois do teardown.
            if (gen === myGen) { clearVideo(vBig); clearVideo(vSmall); current = {}; }
            return root(['stop']);
        });
    }).catch(function() { toast('Algo deu errado ao montar o PIP.', 5000); })
      .then(function() {
          busy = false;
          saveState();
          if (remountPending && !document.hidden && !exiting && !navigating) { remountPending = false; applyLayout(); }
      });
}

// Som: quem carrega por último toma a saída; o plano religa o HDMI e aplica o volume de cada fonte.
function applyAudio() {
    var big = current.big && current.big.src, small = current.small && current.small.src, myGen = gen;
    if (!big) return Promise.resolve();
    var hasHdmi = big.kind === 'hdmi' || (small && small.kind === 'hdmi');
    if (!hasHdmi) { // dois streams (ou só um): o volume do próprio elemento
        vBig.volume = state.vol.big / 100;
        vSmall.volume = state.vol.small / 100;
        return Promise.resolve();
    }
    var hdmiVol = big.kind === 'hdmi' ? state.vol.big : state.vol.small;
    var streamVol = !small ? null : (big.kind === 'hdmi' ? state.vol.small : state.vol.big);
    return root(['audio']).then(function(umi) {
        var cmds = Core.audioPlan(umi, { hdmi: hdmiVol, stream: streamVol });
        // Para se houve teardown no meio: não mexe no som de outro app que tenha entrado na frente.
        return cmds.reduce(function(p, c) { return p.then(function() { return gen === myGen ? root(c.split(' ')) : null; }); }, Promise.resolve());
    });
}
var audioTimer = null;
function scheduleAudio(ms) {
    var g = gen;
    clearTimeout(audioTimer);
    audioTimer = setTimeout(function() { if (!busy && g === gen && !document.hidden) applyAudio(); }, ms);
}

function applyCorner() {
    placeSmall();
    var r = Core.rectFor(state.pos, state.size);
    saveState();
    if (current.small && current.small.path === 'root-sub') return root(['move', r.x, r.y, r.width, r.height]);
    return Promise.resolve();
}

// Token da Twitch vencido (ou queda): busca a URL de novo, no máximo uma vez a cada 30 s por lugar.
function onVideoError(slot) {
    var step = current[slot];
    if (busy || !step || step.src.kind !== 'twitch') return;
    var now = Date.now();
    if (now - (lastRetry[slot] || 0) < 30000) return;
    lastRetry[slot] = now;
    var sub = step.path === 'web-sub', v = sub ? vSmall : vBig;
    streamUrl(step.src, sub ? '720p60' : '1080p60').then(function(url) {
        if (current[slot] === step) setSource(v, Core.mediaType(url, sub), url);
    }, function() { failStream(step.src); });
}
vBig.addEventListener('error', function() { onVideoError('big'); });
vSmall.addEventListener('error', function() { onVideoError('small'); });
// O som de um stream liga quando ele começa a tocar: reaplica o plano de som.
vBig.addEventListener('playing', function() { scheduleAudio(800); });
vSmall.addEventListener('playing', function() { scheduleAudio(800); });

// ---------- Painel e controle ----------
var KEY = { OK: 13, BACK: 461, BACKSPACE: 8, LEFT: 37, UP: 38, RIGHT: 39, DOWN: 40 };
var POS_CYCLE = ['br', 'bl', 'tl', 'tr'], POS_NAME = { br: 'Inferior direito', bl: 'Inferior esquerdo', tl: 'Superior esquerdo', tr: 'Superior direito' };
var SIZE_CYCLE = ['P', 'M', 'G'], SIZE_NAME = { P: 'Pequeno', M: 'Médio', G: 'Grande' };
var ui = 'none';            // none | panel | sheet | confirm | link
var panelIdx = 0, panelTimer = null;
var sheet = null;           // {title, rows:[{label, sub, value, head, slot}], idx, kind:'source'|'sound', slot}
var muteMem = {};           // slot -> volume antes de silenciar
var exiting = false, navigating = false;
function $(id) { return document.getElementById(id); }
function show(id, on) { $(id).classList.toggle('hide', !on); }

function panelItems() { return [].slice.call(document.querySelectorAll('#panel .pi')); }
function renderPanel() {
    $('lbBig').textContent = Core.sourceLabel(state.big, CFG.inputs);
    $('lbSmall').textContent = state.small ? Core.sourceLabel(state.small, CFG.inputs) : 'Escolher';
    $('lbPos').textContent = POS_NAME[state.pos];
    $('lbSize').textContent = SIZE_NAME[state.size];
    panelItems().forEach(function(el, i) { el.classList.toggle('focus', ui === 'panel' && i === panelIdx); });
}
function armPanelTimer() {
    clearTimeout(panelTimer);
    panelTimer = setTimeout(function() { if (ui === 'panel') closeAll(); }, 8000);
}
function openPanel() { ui = 'panel'; show('panel', true); renderPanel(); armPanelTimer(); }
function closeAll() {
    ui = 'none'; sheet = null; clearTimeout(panelTimer);
    show('panel', false); show('sheet', false); show('confirm', false); show('linkBox', false);
}

function swap() {
    if (busy || !state.small) return;
    var t = state.big; state.big = state.small; state.small = t;
    var v = state.vol.big; state.vol.big = state.vol.small; state.vol.small = v;
    renderPanel();
    applyLayout();
}

function activate(action) {
    armPanelTimer();
    if (action === 'swap') swap();
    else if (action === 'big' || action === 'small') openSourceSheet(action);
    else if (action === 'sound') openSoundSheet();
    else if (action === 'pos') { state.pos = POS_CYCLE[(POS_CYCLE.indexOf(state.pos) + 1) % 4]; renderPanel(); applyCorner(); }
    else if (action === 'size') { state.size = SIZE_CYCLE[(SIZE_CYCLE.indexOf(state.size) + 1) % 3]; renderPanel(); applyCorner(); }
    else if (action === 'exit') exitPip();
}

// ----- Listas (fonte e som) -----
function renderSheet() {
    $('sheetTitle').textContent = sheet.title;
    var list = $('sheetList');
    list.innerHTML = '';
    sheet.rows.forEach(function(r, i) {
        var el = document.createElement('div');
        el.className = 'row' + (r.head ? ' head' : '') + (i === sheet.idx ? ' focus' : '');
        if (r.head) { el.textContent = r.label; list.appendChild(el); return; }
        var left = document.createElement('span');
        left.textContent = r.label;
        el.appendChild(left);
        if (sheet.kind === 'sound') {
            var v = state.vol[r.slot], right = document.createElement('span');
            right.className = 'sub';
            right.textContent = v === 0 ? 'Mudo' : v + '%';
            var bar = document.createElement('div'); bar.className = 'bar';
            var fill = document.createElement('i'); fill.style.width = v + '%'; bar.appendChild(fill);
            el.appendChild(bar); el.appendChild(right);
        } else if (r.sub) {
            var sub = document.createElement('span'); sub.className = 'sub'; sub.textContent = r.sub; el.appendChild(sub);
        }
        el.addEventListener('click', function() { sheet.idx = i; sheetOk(); });
        list.appendChild(el);
    });
    var focused = list.children[sheet.idx];
    if (focused) list.scrollTop = Math.max(0, focused.offsetTop - list.clientHeight / 2);
}
function openSheet(s) {
    sheet = s; ui = 'sheet'; clearTimeout(panelTimer);
    sheet.idx = nextSelectable(-1, 1);
    show('sheet', true); renderSheet();
}
function nextSelectable(from, dir) {
    for (var i = from + dir; i >= 0 && i < sheet.rows.length; i += dir) if (!sheet.rows[i].head) return i;
    return from;
}
function hdmiChoices() {
    var out = [];
    (CFG.inputs || []).forEach(function(inp) {
        var m = /^com\.webos\.app\.hdmi([1-4])$/.exec(inp.app || '');
        if (m) out.push({ label: inp.cap, value: 'hdmi:' + m[1] });
    });
    if (!out.length) [1, 2, 3].forEach(function(n) { out.push({ label: 'HDMI ' + n, value: 'hdmi:' + n }); });
    return out;
}
function thousands(n) { return n >= 1000 ? (n / 1000).toFixed(n >= 10000 ? 0 : 1).replace('.', ',') + ' mil' : String(n); }
function openSourceSheet(slot) {
    var rows = [{ head: true, label: 'Entradas' }].concat(hdmiChoices());
    if (state.recents.length) {
        rows.push({ head: true, label: 'Recentes' });
        state.recents.forEach(function(l) { rows.push({ label: 'Twitch · ' + l, value: 'twitch:' + l }); });
    }
    rows.push({ head: true, label: 'Ao vivo agora' });
    var loadingIdx = rows.length;
    rows.push({ head: true, label: 'Carregando…' });
    rows.push({ head: true, label: 'Outro' });
    rows.push({ label: 'Link…', value: 'link' });
    openSheet({ kind: 'source', slot: slot, title: slot === 'big' ? 'O que vai no grande' : 'O que vai no canto', rows: rows });
    PipTwitch.live(12).then(function(list) {
        if (!sheet || sheet.slot !== slot) return;
        var live = list.map(function(c) { return { label: c.name, sub: (c.game ? c.game + ' · ' : '') + thousands(c.viewers), value: 'twitch:' + c.login }; });
        var focusedValue = sheet.rows[sheet.idx] && sheet.rows[sheet.idx].value;
        sheet.rows.splice.apply(sheet.rows, [loadingIdx, 1].concat(live.length ? live : [{ head: true, label: 'Nenhuma live agora' }]));
        for (var i = 0; i < sheet.rows.length; i++) if (sheet.rows[i].value === focusedValue) { sheet.idx = i; break; }
        renderSheet();
    }, function() {
        if (!sheet || sheet.slot !== slot) return;
        sheet.rows[loadingIdx] = { head: true, label: 'Sem conexão com a Twitch' };
        renderSheet();
    });
}
function chooseSource(slot, value) {
    var other = slot === 'big' ? state.small : state.big;
    if (value === other) { closeAll(); swap(); return; }
    var v = Core.parseSource(value), o = Core.parseSource(other);
    if (v && v.kind === 'hdmi' && o && o.kind === 'hdmi') { toast('Dois HDMIs ao mesmo tempo não dá.', 4000); return; }
    state[slot] = value;
    if (v && v.kind === 'twitch') {
        state.recents = [v.login].concat(state.recents.filter(function(l) { return l !== v.login; })).slice(0, 8);
    }
    closeAll();
    applyLayout();
}
function openSoundSheet() {
    openSheet({ kind: 'sound', title: 'Som (◀ ▶ volume · OK mudo)', rows: [
        { label: 'Grande · ' + Core.sourceLabel(state.big, CFG.inputs), slot: 'big' },
        { label: 'Canto · ' + (state.small ? Core.sourceLabel(state.small, CFG.inputs) : '—'), slot: 'small' }
    ] });
}
var soundTimer = null;
function soundChanged() {
    renderSheet(); saveState();
    clearTimeout(soundTimer);
    soundTimer = setTimeout(function() { if (!busy) applyAudio(); }, 300);
}
function sheetOk() {
    var r = sheet.rows[sheet.idx];
    if (!r || r.head) return;
    if (sheet.kind === 'sound') {
        var v = state.vol[r.slot];
        if (v > 0) { muteMem[r.slot] = v; state.vol[r.slot] = 0; } else state.vol[r.slot] = muteMem[r.slot] || 50;
        soundChanged();
        return;
    }
    if (r.value === 'link') { openLink(sheet.slot); return; }
    chooseSource(sheet.slot, r.value);
}
function openLink(slot) {
    ui = 'link'; show('sheet', false); show('linkBox', true);
    var input = $('linkInput');
    input.value = '';
    input.dataset.slot = slot;
    input.focus();
}

// ----- Sair -----
function exitPip() {
    if (exiting) return Promise.resolve();
    exiting = true;
    closeAll();
    var big = Core.parseSource(state.big);
    saveState();
    return Core.withTimeout(teardown(), 3000, null).then(function() {
        if (big && big.kind === 'hdmi' && window.webOS && webOS.service) {
            // Jogar fora do PIP: o app de HDMI da LG tem a menor latência.
            webOS.service.request('luna://com.webos.applicationManager', { method: 'launch', parameters: { id: 'com.webos.app.hdmi' + big.port } });
        } else goHome();
    });
}
function goHome() { navigating = true; location.replace('index.html'); }

// ----- Teclas -----
document.addEventListener('keydown', function(e) {
    var k = e.keyCode;
    if (ui === 'link') {
        if (k === KEY.OK) {
            var url = $('linkInput').value.trim(), slot = $('linkInput').dataset.slot;
            if (Core.parseSource('url:' + url)) chooseSource(slot, 'url:' + url); else toast('Link inválido.', 3000);
        } else if (k === KEY.BACK) { closeAll(); }
        else return;
        e.preventDefault();
        return;
    }
    if (k !== KEY.OK && k !== KEY.BACK && k !== KEY.BACKSPACE && (k < 37 || k > 40)) return;
    e.preventDefault();
    var back = k === KEY.BACK || k === KEY.BACKSPACE;
    if (busy) { // durante a troca: nada de apertos repetidos, mas o Voltar ainda deixa sair
        if (ui === 'confirm') { if (k === KEY.OK) exitPip(); else if (back) closeAll(); }
        else if (back) { closeAll(); ui = 'confirm'; show('confirm', true); }
        return;
    }
    if (ui === 'none') {
        if (k === KEY.OK) openPanel();
        else if (back) { ui = 'confirm'; show('confirm', true); }
    } else if (ui === 'confirm') {
        if (k === KEY.OK) exitPip(); else if (back) closeAll();
    } else if (ui === 'panel') {
        var n = panelItems().length;
        if (k === KEY.LEFT) panelIdx = Math.max(0, panelIdx - 1);
        else if (k === KEY.RIGHT) panelIdx = Math.min(n - 1, panelIdx + 1);
        else if (k === KEY.OK) { activate(panelItems()[panelIdx].dataset.a); return; }
        else if (back) { closeAll(); return; }
        renderPanel(); armPanelTimer();
    } else if (ui === 'sheet') {
        if (k === KEY.UP) sheet.idx = nextSelectable(sheet.idx, -1);
        else if (k === KEY.DOWN) sheet.idx = nextSelectable(sheet.idx, 1);
        else if (sheet.kind === 'sound' && (k === KEY.LEFT || k === KEY.RIGHT)) {
            var slot = sheet.rows[sheet.idx].slot;
            state.vol[slot] = Core.stepVolume(state.vol[slot], k === KEY.RIGHT ? 10 : -10);
            soundChanged();
            return;
        } else if (k === KEY.OK) { sheetOk(); return; }
        else if (back) { sheet = null; show('sheet', false); openPanel(); return; }
        renderSheet();
    }
}, true);
panelItems().forEach(function(el, i) {
    el.addEventListener('click', function() { if (!busy) { panelIdx = i; ui = 'panel'; renderPanel(); activate(el.dataset.a); } });
});

// ----- Ciclo de vida -----
// Fora da frente (outro app, Home), solta tudo; de volta sem relançamento, monta de novo.
document.addEventListener('visibilitychange', function() {
    if (document.hidden) { teardown(); return; }
    setTimeout(function() {
        if (navigating) return;
        if (exiting) { goHome(); return; }
        applyLayout();
    }, 300);
});
document.addEventListener('webOSRelaunch', function(e) {
    var p = e.detail || {};
    try { if (!p.pip && !p.voz && window.PalmSystem) p = JSON.parse(PalmSystem.launchParams || '{}'); } catch (err) {}
    if (p.voz) return; // a voz roda no voiceagent; o PIP continua
    if (p.pip) {
        if (p.pip.big) state.big = p.pip.big;
        if (p.pip.small) state.small = p.pip.small;
        exiting = false; closeAll(); applyLayout();
        return;
    }
    navigating = true; // Home: sai do PIP
    Core.withTimeout(teardown(), 2000, null).then(goHome);
});
window.addEventListener('pagehide', function() { root(['stop']); });

function start() {
    renderPanel();
    if (state.small) { applyLayout(); return; }
    // Primeira vez sem canal recente: a live em português com mais público vai pro canto.
    PipTwitch.live(1).then(function(l) {
        if (l[0]) { state.small = 'twitch:' + l[0].login; state.recents = [l[0].login]; }
    }, function() {}).then(applyLayout);
}
start();
