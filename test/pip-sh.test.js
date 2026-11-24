'use strict';
// Testa o app/system/pip.sh com um luna-send falso (test/fake-luna-send) que registra as chamadas.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync, spawn } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const SCRIPT = path.join(ROOT, 'app/system/pip.sh');
const STUB = path.join(ROOT, 'test/fake-luna-send');
// Cada teste usa um appId próprio: o stop mata órfãos do open pelo appId, e os testes rodam em paralelo.
let dir, APP, HDMI_CLIENT, OTHER_CLIENT;
test.beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pipsh-'));
    APP = 'org.test.p' + process.pid + 'x' + Math.floor(Math.random() * 1e9);
    HDMI_CLIENT = '{"clientId":"cx1","appId":"' + APP + '","sinkName":"MAIN","sourceName":"HDMI","activation":true}';
    OTHER_CLIENT = '{"clientId":"vd9","appId":"' + APP + '","sinkName":"MAIN","sourceName":"VDEC","activation":true}';
    setStatus('{"video":[],"clients":[' + OTHER_CLIENT + ',' + HDMI_CLIENT + '],"returnValue":true}');
    fs.writeFileSync(path.join(dir, 'umi.json'), '{"audio":[],"returnValue":true}');
});
test.afterEach(() => {
    run(['stop']);
    fs.rmSync(dir, { recursive: true, force: true });
});

function setStatus(json) { fs.writeFileSync(path.join(dir, 'vo-status.json'), json); }
function env(extra) {
    return Object.assign({}, process.env, { PIP_WAIT: '0', LUNA: STUB, PIP_TMP: dir, PIP_APP: APP, PIP_FG: path.join(dir, 'fg'),
        FAKE_LOG: path.join(dir, 'calls.log'), FAKE_DIR: dir }, extra || {});
}
function run(args, extra) {
    const r = spawnSync('sh', [SCRIPT].concat(args), { encoding: 'utf8', env: env(extra) });
    const lines = r.stdout.trim().split('\n');
    return lines[lines.length - 1];
}
function readLog() { try { return fs.readFileSync(path.join(dir, 'calls.log'), 'utf8'); } catch (e) { return ''; } }
function pidAlive() {
    let pid;
    try { pid = Number(fs.readFileSync(path.join(dir, 'fmtv-pip.pid'), 'utf8')); } catch (e) { return false; }
    try { process.kill(pid, 0); return true; } catch (e) { return false; }
}
function ctxExists() { return fs.existsSync(path.join(dir, 'fmtv-pip.ctx')); }
function active() { return fs.existsSync(path.join(dir, 'fmtv-pip.active')); }

test('prep fecha o app de HDMI da LG', () => {
    assert.deepEqual(JSON.parse(run(['prep', '2'])), { ok: true });
    assert.match(readLog(), /applicationManager\/closeByAppId .*"id":"com\.webos\.app\.hdmi2"/);
});

test('hdmi-sub: abre, liga na SUB0 com coordenadas 1920 e tira o blank', () => {
    const out = run(['hdmi-sub', '1', '1232', '672', '640', '360']);
    assert.deepEqual(JSON.parse(out), { ok: true, context: 'cx1', signal: true });
    const log = readLog();
    assert.ok(log.includes('-i luna://com.webos.service.utp.extinputs/open {"inputSourceType":"HDMI","options":{"appId":"' + APP + '","windowType":"NoWindow"}}'));
    assert.match(log, /switchExternalInput .*"pipelineId":"pp1","portId":1/);
    assert.match(log, /videooutput\/connect .*"context":"cx1".*"sink":"SUB0"/);
    assert.match(log, /setDisplayWindow .*"originalInput".*"sourceInput".*"displayOutput":\{"x":1232,"y":672,"width":640,"height":360\}/);
    assert.match(log, /blankVideo .*"sink":"SUB0","blank":false/);
    assert.equal(pidAlive(), true);
    assert.equal(ctxExists(), true);
});

// HDMI sem nada ligado: a TV cria o client mesmo assim; o getSignalState da porta diz "bad".
test('hdmi-sub sem sinal -> ok com signal:false', () => {
    fs.writeFileSync(path.join(dir, 'signal.json'), '{"pipelineId":"pp1","signalState":{"videoSignalState":"bad","screensaverType":"NO_SIGNAL"},"returnValue":true}');
    assert.deepEqual(JSON.parse(run(['hdmi-sub', '3', '1232', '672', '640', '360'])), { ok: true, context: 'cx1', signal: false });
    assert.match(readLog(), /getSignalState .*"pipelineId":"pp1"/);
});

test('hdmi-sub sem client HDMI -> sem-contexto e não deixa processo', () => {
    setStatus('{"video":[],"clients":[' + OTHER_CLIENT + '],"returnValue":true}');
    assert.deepEqual(JSON.parse(run(['hdmi-sub', '3', '0', '0', '640', '360'])), { ok: false, error: 'sem-contexto' });
    assert.equal(pidAlive(), false);
    assert.equal(ctxExists(), false);
});

test('move usa o context salvo', () => {
    run(['hdmi-sub', '1', '1232', '672', '640', '360']);
    assert.deepEqual(JSON.parse(run(['move', '48', '48', '480', '270'])), { ok: true });
    assert.match(readLog(), /setDisplayWindow .*"context":"cx1".*"displayOutput":\{"x":48,"y":48,"width":480,"height":270\}/);
});

test('move sem HDMI no canto -> sem-contexto', () =>
    assert.deepEqual(JSON.parse(run(['move', '48', '48', '480', '270'])), { ok: false, error: 'sem-contexto' }));

test('audio devolve o UMI/getStatus', () => {
    fs.writeFileSync(path.join(dir, 'umi.json'), '{"audio":[{"streamType":"umimedia","pipelineInfo":[]}],"returnValue":true}');
    assert.deepEqual(JSON.parse(run(['audio'])), { audio: [{ streamType: 'umimedia', pipelineInfo: [] }], returnValue: true });
});

test('vol', () => {
    assert.deepEqual(JSON.parse(run(['vol', 'sp1', 'umimedia', '30'])), { ok: true });
    assert.match(readLog(), /UMI\/setInputVolume .*"pipelineId":"sp1","streamType":"umimedia","volume":30/);
});

test('audio-on HDMI', () => {
    assert.deepEqual(JSON.parse(run(['audio-on', 'hp1', '0', 'umilivetv'])), { ok: true });
    assert.match(readLog(), /UMI\/connect .*"source":"ADEC","sourcePort":0,"sink":"MAIN","pipelineId":"hp1","pipelineAttribute":\{"sourceType":"HDMI".*"streamType":"umilivetv"/);
});

test('audio-on stream', () => {
    assert.deepEqual(JSON.parse(run(['audio-on', 'sp1', '1', 'umimedia'])), { ok: true });
    assert.match(readLog(), /UMI\/connect .*"sourcePort":1,"sink":"MAIN","pipelineId":"sp1","pipelineAttribute":\{"sourceType":"MEDIA","sourceAttribute":"MEDIA","pipelinePurpose":\[\]\},"streamType":"umimedia"/);
});

test('stop mata o luna-send -i, apaga o ctx e é idempotente', () => {
    run(['hdmi-sub', '1', '1232', '672', '640', '360']);
    assert.deepEqual(JSON.parse(run(['stop'])), { ok: true });
    assert.equal(pidAlive(), false);
    assert.equal(ctxExists(), false);
    assert.deepEqual(JSON.parse(run(['stop'])), { ok: true });
});

// Na TV, matar o pipeline deixa a SUB0 congelada na última imagem: desliga antes, depois esconde.
test('stop desliga a SUB0 antes de matar e esconde a SUB0', () => {
    run(['hdmi-sub', '1', '1232', '672', '640', '360']);
    fs.writeFileSync(path.join(dir, 'calls.log'), '');
    run(['stop']);
    const log = readLog();
    assert.match(log, /videooutput\/disconnect .*"context":"cx1","sink":"SUB0"/); // sem sink a TV recusa (schema)
    assert.match(log, /blankVideo .*"sink":"SUB0","blank":true/);
    assert.match(log, /setCompositing .*"sink":"MAIN","opacity":255,"zOrder":0.*"sink":"SUB0","opacity":0,"zOrder":1/);
});

test('sub-on mostra a SUB0 de novo', () => {
    assert.deepEqual(JSON.parse(run(['sub-on'])), { ok: true });
    const log = readLog();
    assert.match(log, /setCompositing .*"sink":"SUB0","opacity":255,"zOrder":1/);
    assert.match(log, /blankVideo .*"sink":"SUB0","blank":false/);
});

test('hdmi-sub mostra a SUB0 (opacidade 255)', () => {
    run(['hdmi-sub', '1', '1232', '672', '640', '360']);
    assert.match(readLog(), /setCompositing .*"sink":"SUB0","opacity":255,"zOrder":1/);
});

test('comando desconhecido', () => assert.deepEqual(JSON.parse(run(['xyz'])), { ok: false, error: 'comando' }));

// Outro app na frente reinicia as camadas da TV e a SUB0 (apagada, preta) reaparece por cima dele.
// A marca de PIP ativo deixa o fmtvd esconder a SUB0 depois de cada troca de app.
test('sub-on e hdmi-sub marcam o PIP como ativo; stop desmarca', () => {
    run(['sub-on']);
    assert.equal(active(), true);
    run(['stop']);
    assert.equal(active(), false);
    run(['hdmi-sub', '1', '1232', '672', '640', '360']);
    assert.equal(active(), true);
});

test('hide-if-idle esconde a SUB0 sem PIP ativo', () => {
    assert.deepEqual(JSON.parse(run(['hide-if-idle'])), { ok: true, hidden: true });
    const log = readLog();
    assert.match(log, /blankVideo .*"sink":"SUB0","blank":true/);
    assert.match(log, /setCompositing .*"sink":"SUB0","opacity":0,"zOrder":1/);
});

test('hide-if-idle não mexe com PIP ativo', () => {
    run(['sub-on']);
    fs.writeFileSync(path.join(dir, 'calls.log'), '');
    assert.deepEqual(JSON.parse(run(['hide-if-idle'])), { ok: true, hidden: false });
    assert.equal(readLog(), '');
});

// Se o pipeline do HDMI morre antes do stop (outro app tomou a porta), a SUB0 fica "connected" sem dono e
// reaparece preta. Solta com um context temporário: register, connect, disconnect, unregister.
const STALE = '{"video":[{"connected":true,"connectedSource":"VDEC","sink":"MAIN","context":"m1"},' +
    '{"connected":true,"connectedSource":"unknown","videoInfo":null,"sink":"SUB0","context":"invalid"}],' +
    '"clients":[{"clientId":"m1","appId":"x","sinkName":"MAIN","sourceName":"VDEC","activation":true}]}';
const FREE = '{"video":[{"connected":true,"sink":"MAIN","context":"m1"},{"connected":false,"sink":"SUB0","context":"unknown"}],' +
    '"clients":[{"clientId":"m1","appId":"x","sinkName":"MAIN","sourceName":"VDEC","activation":true}]}';

test('stop solta a SUB0 presa sem dono', () => {
    setStatus(STALE);
    run(['stop']);
    const log = readLog();
    assert.ok(log.includes('videooutput/register {"context":"fmtvpipfree","appId":"' + APP + '"}'));
    assert.match(log, /videooutput\/connect .*"context":"fmtvpipfree".*"sink":"SUB0"/);
    assert.match(log, /videooutput\/disconnect .*"context":"fmtvpipfree","sink":"SUB0"/);
    assert.match(log, /videooutput\/unregister .*"context":"fmtvpipfree"/);
});

test('hide-if-idle solta a SUB0 presa', () => {
    setStatus(STALE);
    run(['hide-if-idle']);
    assert.match(readLog(), /videooutput\/register .*"context":"fmtvpipfree"/);
});

test('SUB0 livre ou com dono não é mexida', () => {
    setStatus(FREE);
    run(['stop']);
    setStatus('{"video":[{"connected":true,"sink":"SUB0","context":"cx1"}],"clients":[' + HDMI_CLIENT.replace('"MAIN"', '"SUB0"') + ']}');
    run(['hide-if-idle']);
    assert.doesNotMatch(readLog(), /fmtvpipfree/);
});

// Revisão #2: chamadas simultâneas (stop chegando com hdmi-sub ainda rodando) não podem deixar estado sujo.
test('stop durante um hdmi-sub espera e limpa tudo', async () => {
    const child = spawn('sh', [SCRIPT, 'hdmi-sub', '1', '1232', '672', '640', '360'], { env: env({ PIP_WAIT: '1' }) });
    const finished = new Promise(r => child.on('exit', r));
    await new Promise(r => setTimeout(r, 400));
    run(['stop']);
    await finished;
    assert.equal(active(), false);
    assert.equal(ctxExists(), false);
    assert.equal(pidAlive(), false);
});

// Revisão #3: um luna-send -i do open que perdeu o pid file (órfão) é morto pelo stop.
test('stop mata open órfão do mesmo app', async () => {
    const orphan = spawn(STUB, ['-i', 'luna://com.webos.service.utp.extinputs/open',
        '{"inputSourceType":"HDMI","options":{"appId":"' + APP + '","windowType":"NoWindow"}}'], { env: env() });
    const gone = new Promise(r => orphan.on('exit', r));
    await new Promise(r => setTimeout(r, 200));
    run(['stop']);
    const killed = await Promise.race([gone.then(() => true), new Promise(r => setTimeout(() => r(false), 2000))]);
    if (!killed) orphan.kill();
    assert.equal(killed, true);
});

// Revisão #4: marca de PIP ativo com outro app na frente (página morreu) -> hide-if-idle faz o stop completo.
test('hide-if-idle com marca presa e outro app na frente faz stop', () => {
    run(['sub-on']);
    fs.writeFileSync(path.join(dir, 'fg'), 'com.webos.app.hdmi1\n');
    assert.deepEqual(JSON.parse(run(['hide-if-idle'])), { ok: true, hidden: true });
    assert.equal(active(), false);
});
test('hide-if-idle com marca e o launcher na frente não mexe', () => {
    run(['sub-on']);
    fs.writeFileSync(path.join(dir, 'fg'), APP + '\n');
    assert.deepEqual(JSON.parse(run(['hide-if-idle'])), { ok: true, hidden: false });
    assert.equal(active(), true);
});

// Revisão #5: HDMI no grande também avisa sem sinal (width 0 na entrada hdmiN do videooutput).
test('signal: porta sem aparelho', () => {
    setStatus('{"video":[{"connected":true,"connectedSource":"HDMI","frameRate":0,"zOrder":0,"width":0,"contentType":"hdmi2","sink":"MAIN","context":"c"}],"clients":[]}');
    assert.deepEqual(JSON.parse(run(['signal', '2'])), { ok: true, signal: false });
});
test('signal: porta com imagem', () => {
    setStatus('{"video":[{"connected":true,"connectedSource":"HDMI","frameRate":60,"zOrder":0,"width":1920,"contentType":"hdmi1","sink":"MAIN","context":"c"}],"clients":[]}');
    assert.deepEqual(JSON.parse(run(['signal', '1'])), { ok: true, signal: true });
});
