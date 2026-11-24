'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {
    rectFor, parseSource, buildPlan, mediaType, usherUrl, pickVariant, audioPlan, stepVolume, sourceLabel
} = require('../app/pip/core.js');

// Trecho real de um master playlist da Twitch (URLs encurtadas).
const MASTER = [
    '#EXTM3U',
    '#EXT-X-MEDIA:TYPE=VIDEO,GROUP-ID="1080p60",NAME="1080p60",AUTOSELECT=YES,DEFAULT=YES',
    '#EXT-X-STREAM-INF:BANDWIDTH=8042999,RESOLUTION=1920x1080,CODECS="avc1.4D401F,mp4a.40.2",VIDEO="1080p60",FRAME-RATE=60.000',
    'https://v/1080p60.m3u8',
    '#EXT-X-MEDIA:TYPE=VIDEO,GROUP-ID="720p60",NAME="720p60",AUTOSELECT=YES,DEFAULT=YES',
    '#EXT-X-STREAM-INF:BANDWIDTH=3322199,RESOLUTION=1280x720,CODECS="avc1.4D401F,mp4a.40.2",VIDEO="720p60",FRAME-RATE=60.000',
    'https://v/720p60.m3u8'
].join('\n');

// Formato real do luna://com.webos.service.audio/UMI/getStatus com HDMI (sem som) + stream (ADEC1 -> MAIN).
const UMI = {
    audio: [
        { pipelineInfo: [{ pipelineId: 'hp1', muteStatus: false, inputVolume: 100, sourceSinkInfo: [] }], streamType: 'umilivetv' },
        { pipelineInfo: [{ pipelineId: 'sp1', muteStatus: false, inputVolume: 100, sourceSinkInfo: [
            { source: 'ADEC1', sink: 'MAIN', pipelineAttribute: { sourceType: 'MEDIA' }, connectStatus: true }] }], streamType: 'umimedia' }
    ],
    returnValue: true
};
const UMI_SO_STREAM = { audio: [UMI.audio[1]], returnValue: true };

test('rectFor br M', () => assert.deepEqual(rectFor('br', 'M'), { x: 1232, y: 672, width: 640, height: 360 }));
test('rectFor tl G', () => assert.deepEqual(rectFor('tl', 'G'), { x: 48, y: 48, width: 960, height: 540 }));

test('parseSource', () => {
    assert.deepEqual(parseSource('hdmi:2'), { kind: 'hdmi', port: 2 });
    assert.deepEqual(parseSource('twitch:alanzoka'), { kind: 'twitch', login: 'alanzoka' });
    assert.deepEqual(parseSource('url:https://x/a.m3u8'), { kind: 'url', url: 'https://x/a.m3u8' });
    assert.equal(parseSource('hdmi:9'), null); // só 1–4
    assert.equal(parseSource('xyz'), null);
});

test('buildPlan: HDMI grande, Twitch canto -> canto web-sub primeiro', () =>
    assert.deepEqual(buildPlan('hdmi:1', 'twitch:a').steps.map(s => s.slot + ':' + s.path), ['small:web-sub', 'big:hdmi-main']));
test('buildPlan: Twitch grande, HDMI canto -> HDMI root-sub primeiro', () =>
    assert.deepEqual(buildPlan('twitch:a', 'hdmi:1').steps.map(s => s.slot + ':' + s.path), ['small:root-sub', 'big:web-main']));
test('buildPlan: passos trazem a fonte já interpretada', () =>
    assert.deepEqual(buildPlan('hdmi:1', 'twitch:a').steps[1].src, { kind: 'hdmi', port: 1 }));
test('buildPlan: dois HDMI', () => assert.equal(buildPlan('hdmi:1', 'hdmi:2').error, 'dois-hdmi'));
test('buildPlan: fonte inválida', () => assert.equal(buildPlan('hdmi:1', 'nada').error, 'fonte-invalida'));

test('mediaType sub HLS', () => assert.equal(mediaType('https://x/a.m3u8', true),
    'application/vnd.apple.mpegurl;mediaOption=' + encodeURIComponent('{"option":{"avSink":{"videoSink":{"type":"sub_video"}}}}')));
test('mediaType main mp4', () => assert.equal(mediaType('https://x/a.mp4', false), 'video/mp4'));
test('mediaType main HLS com query', () => assert.equal(mediaType('https://x/a.m3u8?sig=1', false), 'application/vnd.apple.mpegurl'));

test('usherUrl', () => {
    const u = usherUrl('alanzoka', { value: '{"a":1}', signature: 'abc' });
    assert.match(u, /^https:\/\/usher\.ttvnw\.net\/api\/channel\/hls\/alanzoka\.m3u8\?/);
    assert.match(u, /sig=abc/);
    assert.match(u, /token=%7B%22a%22%3A1%7D/);
    assert.match(u, /allow_source=true/);
});

test('pickVariant acha 720p60', () => assert.equal(pickVariant(MASTER, '720p60'), 'https://v/720p60.m3u8'));
test('pickVariant cai na primeira variante', () => assert.equal(pickVariant(MASTER, '160p30'), 'https://v/1080p60.m3u8'));
test('pickVariant sem variantes', () => assert.equal(pickVariant('#EXTM3U\n', '720p60'), null));

test('audioPlan liga o HDMI no ADEC livre e aplica volumes', () => assert.deepEqual(audioPlan(UMI, { hdmi: 100, stream: 0 }),
    ['audio-on hp1 0 umilivetv', 'vol hp1 umilivetv 100', 'vol sp1 umimedia 0']));
// Na TV, quem carrega por último toma o som; às vezes é o HDMI e o stream fica sem saída.
test('audioPlan liga o stream sem saída no ADEC livre', () => {
    const umi = JSON.parse(JSON.stringify(UMI));
    umi.audio[0].pipelineInfo[0].sourceSinkInfo = [{ source: 'ADEC0', sink: 'MAIN', connectStatus: true }];
    umi.audio[1].pipelineInfo[0].sourceSinkInfo = [];
    assert.deepEqual(audioPlan(umi, { hdmi: 100, stream: 50 }), ['vol hp1 umilivetv 100', 'audio-on sp1 1 umimedia', 'vol sp1 umimedia 50']);
});
test('audioPlan com os dois sem saída usa ADEC0 e ADEC1', () => {
    const umi = JSON.parse(JSON.stringify(UMI));
    umi.audio[1].pipelineInfo[0].sourceSinkInfo = [];
    assert.deepEqual(audioPlan(umi, { hdmi: 0, stream: 100 }), ['audio-on hp1 0 umilivetv', 'vol hp1 umilivetv 0', 'audio-on sp1 1 umimedia', 'vol sp1 umimedia 100']);
});
test('audioPlan sem HDMI', () => assert.deepEqual(audioPlan(UMI_SO_STREAM, { hdmi: null, stream: 70 }), ['vol sp1 umimedia 70']));
test('audioPlan com o HDMI já conectado não religa', () => {
    const umi = JSON.parse(JSON.stringify(UMI));
    umi.audio[0].pipelineInfo[0].sourceSinkInfo = [{ source: 'ADEC0', sink: 'MAIN', connectStatus: true }];
    assert.deepEqual(audioPlan(umi, { hdmi: 50, stream: 100 }), ['vol hp1 umilivetv 50', 'vol sp1 umimedia 100']);
});

test('stepVolume', () => {
    assert.equal(stepVolume(100, 10), 100);
    assert.equal(stepVolume(0, -10), 0);
    assert.equal(stepVolume(40, 10), 50);
});

test('sourceLabel', () => {
    const inputs = [{ cap: 'PS4 · HDMI 1', app: 'com.webos.app.hdmi1' }];
    assert.equal(sourceLabel('hdmi:1', inputs), 'PS4 · HDMI 1');
    assert.equal(sourceLabel('hdmi:3', inputs), 'HDMI 3');
    assert.equal(sourceLabel('twitch:alanzoka', inputs), 'Twitch · alanzoka');
    assert.equal(sourceLabel('url:https://x/y.m3u8', inputs), 'Link');
});

// Revisão #1: sair no meio da montagem tem que parar os passos que faltam.
const { runSteps, withTimeout } = require('../app/pip/core.js');
test('runSteps para quando alive() vira falso', async () => {
    const done = []; let alive = true;
    const ok = await runSteps([1, 2, 3], async s => { done.push(s); if (s === 1) alive = false; }, () => alive);
    assert.equal(ok, false);
    assert.deepEqual(done, [1]);
});
test('runSteps roda tudo enquanto alive()', async () => {
    const done = [];
    assert.equal(await runSteps([1, 2], async s => { done.push(s); }, () => true), true);
    assert.deepEqual(done, [1, 2]);
});
test('runSteps não começa se alive() já é falso', async () => {
    const done = [];
    assert.equal(await runSteps([1], async s => { done.push(s); }, () => false), false);
    assert.deepEqual(done, []);
});
// Revisão #6: chamada root ou da Twitch que trava não pode prender a tela.
test('withTimeout devolve o fallback se a promessa trava', async () =>
    assert.equal(await withTimeout(new Promise(() => {}), 20, 'tempo'), 'tempo'));
test('withTimeout devolve o valor se chega antes', async () =>
    assert.equal(await withTimeout(Promise.resolve(7), 1000, 'tempo'), 7));
