// Avalia JS na página aberta do launcher (DevTools da TV, porta 9998) e imprime o valor em JSON.
// Uso: node scripts/tv-eval.mjs arquivo.js
//      node scripts/tv-eval.mjs -e "document.title"
// IP: TV_IP, ou o do device do ares (DEVICE, padrão lgc1) em ~/.webos/tv/novacom-devices.json.
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
function aresIp() {
    try {
        const devs = JSON.parse(readFileSync(`${homedir()}/.webos/tv/novacom-devices.json`, 'utf8'));
        return devs.find(d => d.name === (process.env.DEVICE || 'lgc1'))?.host;
    } catch { return undefined; }
}
const ip = process.env.TV_IP || aresIp();
const [flag, arg] = process.argv.slice(2);
const expr = flag === '-e' ? arg : flag ? readFileSync(flag, 'utf8') : null;
if (!ip || !expr) { console.error('uso: node scripts/tv-eval.mjs <arquivo.js | -e "expressão">  (TV_IP ou device do ares)'); process.exit(1); }
const pages = await (await fetch(`http://${ip}:9998/json/list`)).json();
if (!pages.length) { console.error('Launcher fechado na TV.'); process.exit(1); }
const ws = new WebSocket(pages[0].webSocketDebuggerUrl);
ws.onopen = () => ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: expr, awaitPromise: true, returnByValue: true } }));
ws.onmessage = m => {
    const d = JSON.parse(m.data);
    if (d.id !== 1) return;
    const r = d.result || {};
    if (r.exceptionDetails) { console.error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); process.exitCode = 1; }
    else console.log(JSON.stringify(r.result?.value ?? null, null, 1));
    ws.close();
};
