// Genera los screenshots del manifest usando Edge headless + Chrome DevTools Protocol.
// Requisitos: Node 22+, Edge instalado, la app servida en http://localhost:8765
// Uso: node tools/screenshots.mjs
import { spawn } from 'node:child_process';
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const EDGE = process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const BASE = process.env.APP_URL || 'http://localhost:8765/index.html';
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'screenshots');
const PORT = 9333;
const shots = [
  { name: 'dashboard', hash: 'inicio', w: 540, h: 1000 },
  { name: 'asistencia', hash: 'asistencia', w: 540, h: 1000 },
  { name: 'pagos', hash: 'pagos', w: 540, h: 1000 },
  { name: 'wide', hash: 'inicio', w: 1280, h: 800 }
];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const profile = mkdtempSync(join(tmpdir(), 'ep-cdp-'));
const edge = spawn(EDGE, ['--headless=new', '--disable-gpu', '--hide-scrollbars', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });

try {
  let targets;
  for (let i = 0; i < 50; i++) {
    try { targets = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); break; } catch { await sleep(200); }
  }
  const page = targets.find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  let id = 0; const pending = new Map();
  ws.addEventListener('message', (e) => {
    const msg = JSON.parse(e.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  });
  const send = (method, params = {}) => new Promise((resolve) => { const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })); });

  await send('Page.enable');
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });
  for (const s of shots) {
    await send('Emulation.setDeviceMetricsOverride', { width: s.w, height: s.h, deviceScaleFactor: 1, mobile: s.w < 768 });
    await send('Page.navigate', { url: `${BASE}#${s.hash}` });
    await sleep(2500);
    const { result } = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: s.w, height: s.h, scale: 1 } });
    writeFileSync(join(OUT, `${s.name}.png`), Buffer.from(result.data, 'base64'));
    console.log('OK', s.name);
  }
  ws.close();
} finally {
  edge.kill();
  await sleep(800);
  try { rmSync(profile, { recursive: true, force: true }); } catch {}
}
