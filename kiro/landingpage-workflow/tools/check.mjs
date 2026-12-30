#!/usr/bin/env node
// check.mjs: prints por dobra e checagem objetiva de uma landing page (ou de um site de referencia).
// Sem dependencias: usa o Chrome ou o Edge instalado (headless) pelo DevTools Protocol e o WebSocket do Node 22.
//
// Uso:
//   node check.mjs <pasta | arquivo.html | url> --out <pasta> [opcoes]
//
// Opcoes:
//   --viewports <lista>  tamanhos, ex.: 1440x900,1024x768:2,768x1024:2,390x844 (":N" limita os prints a N dobras)
//   --shots-only         so prints, sem checagem (para capturar referencias)
//   --reduced-motion     passada extra com prefers-reduced-motion: reduce no maior e no menor tamanho
//   --hover <seletor>    print do estado hover desse elemento no maior tamanho
//   --click <seletor>    no menor tamanho, clica no elemento (ex.: botao do menu) e tira um print
//   --og <arquivo>       salva um print 1200x630 da primeira dobra (imagem de compartilhamento; .jpg sai em JPEG, .png em PNG)
//   --wait <ms>          espera depois do carregamento (padrao: 1500 local, 3500 url externa)
//
// Pasta ou arquivo local: sobe um servidor estatico temporario na raiz da pasta (projeto Vite: passe a pasta dist).
// Mensagens de console que comecam com "[lp]" (ex.: console.info('[lp] renderer', ...)) vao para o relatorio.
// Saida: <out>/<L>x<A>-dobra-NN.png, <out>/report.json e um resumo no terminal.

import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, extname, join, normalize, resolve, sep } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const HELP = readFileSync(new URL(import.meta.url), 'utf8').split('\n').filter(l => l.startsWith('//')).map(l => l.slice(3)).join('\n');

// ---------- argumentos ----------
const o = { viewports: '1440x900,1024x768:2,768x1024:2,390x844' };
const pos = [];
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  const val = () => { const v = argv[++i]; if (v === undefined) die(`falta o valor de ${a}`); return v; };
  if (a === '--out') o.out = val();
  else if (a === '--viewports') o.viewports = val();
  else if (a === '--shots-only') o.shotsOnly = true;
  else if (a === '--reduced-motion') o.reducedMotion = true;
  else if (a === '--hover') o.hover = val();
  else if (a === '--click') o.click = val();
  else if (a === '--og') o.og = val();
  else if (a === '--wait') o.wait = Number(val());
  else if (a === '--help' || a === '-h') { console.log(HELP); process.exit(0); }
  else if (a.startsWith('--')) die(`opcao desconhecida: ${a}`);
  else pos.push(a);
}
if (pos.length !== 1 || !o.out) die('uso: node check.mjs <pasta | arquivo.html | url> --out <pasta> [opcoes]  (--help para ver tudo)');

function die(msg) { console.error(`check.mjs: ${msg}`); process.exit(1); }
const T0 = Date.now();
const dbg = msg => { if (process.env.LP_DEBUG) console.error(`[${((Date.now() - T0) / 1000).toFixed(1)}s] ${msg}`); };

const viewports = o.viewports.split(',').map(s => s.trim()).filter(Boolean).map(s => {
  const m = /^(\d+)x(\d+)(?::(\d+|all))?$/i.exec(s);
  if (!m) die(`tamanho invalido: ${s} (use LxA ou LxA:N)`);
  return { w: +m[1], h: +m[2], maxFolds: !m[3] || m[3] === 'all' ? 25 : Math.max(1, +m[3]) };
});
const outDir = resolve(o.out);

// ---------- navegador ----------
function findBrowser() {
  const env = process.env.LP_BROWSER;
  if (env && existsSync(env)) return env;
  const pf = process.env.ProgramFiles || 'C:\\Program Files';
  const pf86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';
  const la = process.env.LOCALAPPDATA || '';
  return [
    join(pf, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    join(pf86, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    la && join(la, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    join(pf86, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    join(pf, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge',
  ].find(p => p && existsSync(p));
}

// ---------- servidor estatico ----------
const MIME = {
  '.html': 'text/html; charset=utf-8', '.htm': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.map': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif',
  '.gif': 'image/gif', '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf',
  '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream', '.hdr': 'application/octet-stream',
  '.exr': 'application/octet-stream', '.ktx2': 'image/ktx2', '.wasm': 'application/wasm', '.mp4': 'video/mp4', '.webm': 'video/webm',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml',
  '.webmanifest': 'application/manifest+json', '.pdf': 'application/pdf',
};

function serve(root) {
  const rootN = normalize(root.endsWith(sep) ? root : root + sep);
  return new Promise((res, rej) => {
    const srv = createServer((req, resp) => {
      let f;
      try { f = normalize(join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname))); } catch { resp.writeHead(400); return resp.end(); }
      if (f !== normalize(root) && !f.startsWith(rootN)) { resp.writeHead(403); return resp.end(); }
      try { if (statSync(f).isDirectory()) f = join(f, 'index.html'); } catch { /* segue */ }
      if (!isFile(f)) { if (isFile(f + '.html')) f += '.html'; else { resp.writeHead(404, { 'content-type': 'text/plain' }); return resp.end('404'); } }
      resp.writeHead(200, { 'content-type': MIME[extname(f).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
      createReadStream(f).pipe(resp);
    });
    srv.on('error', rej);
    srv.listen(0, '127.0.0.1', () => res(srv));
  });
}
function isFile(p) { try { return statSync(p).isFile(); } catch { return false; } }

// ---------- DevTools Protocol ----------
class CDP {
  constructor(url) {
    this.ws = new WebSocket(url);
    this.id = 0; this.pending = new Map(); this.handlers = new Map();
    this.ready = new Promise((res, rej) => { this.ws.onopen = () => res(); this.ws.onerror = () => rej(new Error('nao conectou ao navegador')); });
    this.ws.onmessage = ev => {
      const m = JSON.parse(typeof ev.data === 'string' ? ev.data : Buffer.from(ev.data).toString());
      if (m.id && this.pending.has(m.id)) {
        const p = this.pending.get(m.id); this.pending.delete(m.id);
        if (m.error) p.rej(new Error(m.error.message)); else p.res(m.result);
      } else if (m.method) for (const h of [...(this.handlers.get(m.method) || [])]) h(m.params);
    };
  }
  send(method, params = {}, timeout = 60000) {
    const id = ++this.id;
    return new Promise((res, rej) => {
      const t = setTimeout(() => { this.pending.delete(id); rej(new Error(`tempo esgotado em ${method}`)); }, timeout);
      this.pending.set(id, { res: v => { clearTimeout(t); res(v); }, rej: e => { clearTimeout(t); rej(e); } });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  on(method, h) { if (!this.handlers.has(method)) this.handlers.set(method, new Set()); this.handlers.get(method).add(h); return () => this.handlers.get(method).delete(h); }
  once(method, timeout) {
    return new Promise(res => {
      const t = setTimeout(() => { off(); res(null); }, timeout);
      const off = this.on(method, p => { clearTimeout(t); off(); res(p); });
    });
  }
}

// ---------- funcoes que rodam dentro da pagina ----------
async function waitPreloader() {
  // espera ate 8 s um preloader ou cortina fixa (>= 90% da tela, z-index >= 100) sair da frente
  const covering = () => {
    let e = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
    for (; e && e !== document.documentElement; e = e.parentElement) {
      const s = getComputedStyle(e), r = e.getBoundingClientRect();
      if ((s.position === 'fixed' || s.position === 'absolute') && (parseInt(s.zIndex, 10) || 0) >= 100 && r.width * r.height >= innerWidth * innerHeight * 0.9 && +s.opacity > 0.05) return true;
    }
    return false;
  };
  for (let i = 0; i < 16 && covering(); i++) await new Promise(r => setTimeout(r, 500));
  return true;
}

function dismissCookies() {
  const re = /^(accept( all)?( cookies)?|allow( all)?( cookies)?|agree|i agree|got it|ok|okay|aceitar( todos)?( os cookies)?|aceito|concordo|entendi|permitir( todos)?|alle akzeptieren|akzeptieren|tout accepter|accepter|aceptar( todo)?)$/i;
  for (const el of document.querySelectorAll('button, a, [role=button], input[type=button], input[type=submit]')) {
    const t = (el.innerText || el.value || el.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ');
    const r = el.getBoundingClientRect();
    if (t && t.length < 40 && re.test(t) && r.width > 0 && r.height > 0) { el.click(); return t; }
  }
  return null;
}

function pageHeight() {
  return { h: Math.max(document.documentElement.scrollHeight, document.body ? document.body.scrollHeight : 0), vh: innerHeight };
}

async function checkPage(exp) {
  // exp: tamanho emulado. Se a pagina for mais larga que a tela, o navegador do celular afasta o zoom
  // e innerWidth/innerHeight crescem; por isso as medidas usam o tamanho emulado, nao innerWidth.
  const vw = exp.w, vh = innerHeight, wait = ms => new Promise(r => setTimeout(r, ms));
  const H = () => Math.max(document.documentElement.scrollHeight, document.body ? document.body.scrollHeight : 0);
  const step = Math.max(200, Math.round(vh * 0.7));
  for (let y = 0, n = 0; y < H() && n < 80; y += step, n++) { scrollTo({ top: y, behavior: 'instant' }); await wait(120); }
  scrollTo({ top: H(), behavior: 'instant' }); await wait(1000); scrollTo({ top: 0, behavior: 'instant' }); await wait(500);

  const sel = e => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + [...e.classList].slice(0, 2).map(c => '.' + c).join('');
  const vis = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
  // texto so para leitor de tela (1 x 1 px) e link "pular para o conteudo" escondido nao sao defeito
  const srOnly = e => { const r = e.getBoundingClientRect(); return r.width <= 2 || r.height <= 2; };
  const skipLink = e => { const a = e.closest('a[href^="#"]'); return !!a && /pular|skip|ir para o conte/i.test(a.textContent); };
  const clipped = e => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).overflowX !== 'visible') return true; return false; };
  const top = a => ({ n: a.length, ex: a.slice(0, 10) });
  const box = e => { const r = e.getBoundingClientRect(); return Math.round(r.width) + 'x' + Math.round(r.height); };
  const src = i => i.currentSrc || i.src;
  const orphan = h => {
    const w = document.createTreeWalker(h, NodeFilter.SHOW_TEXT), words = []; let n;
    while ((n = w.nextNode())) { const re = /\S+/g; let m; while ((m = re.exec(n.data))) words.push([n, m.index, m.index + m[0].length]); }
    if (words.length < 3) return false;
    const y = ([node, a, b]) => { const r = document.createRange(); r.setStart(node, a); r.setEnd(node, b); return r.getBoundingClientRect().top; };
    return y(words.at(-1)) - y(words.at(-2)) > 2;
  };
  const meta = n => (document.querySelector(`meta[name="${n}"], meta[property="${n}"]`) || { getAttribute: () => '' }).getAttribute('content') || '';
  const all = [...document.querySelectorAll('body *')].filter(vis).filter(e => !srOnly(e) && !skipLink(e)), imgs = [...document.images];

  return {
    viewport: vw + 'x' + exp.h, innerHeight: vh, pageHeight: H(), folds: Math.ceil(H() / vh),
    zoomedOut: innerWidth > vw + 1,
    overflowX: Math.max(document.documentElement.scrollWidth, innerWidth) - vw,
    outsideViewport: top(all.filter(e => { const r = e.getBoundingClientRect(); return (r.right > vw + 1 || r.left < -1) && !clipped(e); }).map(sel)),
    brokenImages: top(imgs.filter(i => i.complete && i.naturalWidth === 0).map(src)),
    upscaledImages: top(imgs.filter(i => i.naturalWidth && vis(i) && i.naturalWidth < i.getBoundingClientRect().width * 0.9).map(i => src(i) + ' natural=' + i.naturalWidth + ' exibida=' + box(i))),
    imagesWithoutSize: top(imgs.filter(i => !i.getAttribute('width') || !i.getAttribute('height')).map(src)),
    imagesWithoutAlt: top(imgs.filter(i => !i.hasAttribute('alt')).map(src)),
    smallTapTargets: vw >= 1024 ? top([]) : top(all.filter(e => e.matches('a,button,[role=button],input,select,textarea,summary') && !e.closest('p')).filter(e => { const r = e.getBoundingClientRect(); return r.width < 44 || r.height < 44; }).map(e => sel(e) + ' ' + box(e))),
    clippedText: top(all.filter(e => { const s = getComputedStyle(e); return /hidden|clip/.test(s.overflowX + s.overflowY) && e.textContent.trim() && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1); }).map(sel)),
    invisibleAfterScroll: top([...document.querySelectorAll('main *, section *')].filter(e => e.getBoundingClientRect().height > 2 && getComputedStyle(e).opacity === '0').map(sel)),
    headingOrphans: top([...document.querySelectorAll('h1,h2,h3')].filter(vis).filter(h => !srOnly(h)).filter(orphan).map(h => h.textContent.trim().replace(/\s+/g, ' ').slice(0, 60))),
    fontsFailed: top([...document.fonts].filter(f => f.status === 'error').map(f => f.family + ' ' + f.weight)),
    canvases: [...document.querySelectorAll('canvas')].filter(vis).map(c => ({ sel: sel(c), size: box(c), engine: c.dataset.engine || '' })),
    head: {
      lang: document.documentElement.lang || '', title: document.title || '', description: meta('description'),
      viewportMeta: meta('viewport'), ogImage: meta('og:image'), themeColor: meta('theme-color'),
      favicon: !!document.querySelector('link[rel~="icon"]'), h1: document.querySelectorAll('h1').length,
    },
  };
}

// ---------- execucao ----------
const target = pos[0];
const isUrl = /^https?:\/\//i.test(target);
const external = isUrl && !/^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:|\/|$)/i.test(target);
const waitMs = Number.isFinite(o.wait) ? o.wait : (external ? 3500 : 1500);

let server, chrome, cdp, userDir, browserWs;
const report = { target, startedAt: new Date().toISOString(), viewports: [], errors: [] };

const browserPath = findBrowser();
if (!browserPath) die('nenhum Chrome ou Edge encontrado. Instale o Google Chrome ou defina LP_BROWSER com o caminho do executavel.');
report.browser = browserPath;

// Uma execucao interrompida no meio (Ctrl+C, terminal fechado) pode deixar um Chrome sem dono.
// Aqui: Ctrl+C fecha o Chrome; e cada execucao remove as sobras de execucoes com mais de 10 minutos.
const killChromeSync = () => {
  if (!chrome || chrome.exitCode !== null || chrome.signalCode !== null) return;
  if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(chrome.pid), '/T', '/F'], { stdio: 'ignore', timeout: 10000 });
  else try { chrome.kill('SIGKILL'); } catch { /* ja saiu */ }
};
for (const sig of ['SIGINT', 'SIGTERM', 'SIGBREAK', 'SIGHUP']) {
  try { process.on(sig, () => { killChromeSync(); if (userDir) try { rmSync(userDir, { recursive: true, force: true }); } catch { /* preso */ } process.exit(130); }); } catch { /* sinal inexistente nesta plataforma */ }
}
await cleanOrphans();

async function cleanOrphans() {
  const tmp = tmpdir();
  let old = [];
  try {
    old = readdirSync(tmp).filter(n => /^lp-check-[A-Za-z0-9]+$/.test(n)).filter(n => {
      try { return Date.now() - statSync(join(tmp, n)).birthtimeMs > 10 * 60 * 1000; } catch { return false; }
    });
  } catch { return; }
  if (!old.length) return;
  dbg(`removendo ${old.length} sobra(s) de execucoes antigas`);
  if (process.platform === 'win32') {
    const filter = old.map(n => `$_.CommandLine -like '*${n}*'`).join(' -or ');
    spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
      `Get-CimInstance Win32_Process | Where-Object { ($_.Name -eq 'chrome.exe' -or $_.Name -eq 'msedge.exe') -and (${filter}) } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`,
    ], { stdio: 'ignore', timeout: 30000 });
  } else {
    for (const n of old) spawnSync('pkill', ['-f', n], { stdio: 'ignore', timeout: 10000 });
  }
  for (const n of old) {
    const dir = join(tmp, n);
    for (let i = 0; i < 15 && existsSync(dir); i++) {
      try { rmSync(dir, { recursive: true, force: true }); } catch { /* ainda preso */ }
      if (existsSync(dir)) await sleep(200);
    }
  }
}

try {
  let url = target;
  if (!isUrl) {
    const p = resolve(target);
    if (!existsSync(p)) die(`nao existe: ${p}`);
    const isDir = statSync(p).isDirectory();
    const root = isDir ? p : dirname(p);
    server = await serve(root);
    url = `http://127.0.0.1:${server.address().port}/${isDir ? '' : encodeURIComponent(basename(p))}`;
  }
  report.url = url;
  mkdirSync(outDir, { recursive: true });

  userDir = mkdtempSync(join(tmpdir(), 'lp-check-'));
  chrome = spawn(browserPath, [
    '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${userDir}`, '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', '--disable-sync', '--disable-background-networking', '--hide-scrollbars', '--mute-audio',
    '--enable-unsafe-swiftshader', '--force-color-profile=srgb', '--disable-features=Translate,MediaRouter', 'about:blank',
  ], { stdio: 'ignore' });

  let port;
  for (let i = 0; i < 200 && !port; i++) {
    await sleep(100);
    try { port = readFileSync(join(userDir, 'DevToolsActivePort'), 'utf8').split('\n')[0].trim(); } catch { /* ainda subindo */ }
  }
  if (!port) throw new Error('o navegador nao abriu a porta de depuracao em 20 s');
  dbg(`navegador pronto na porta ${port}`);
  try { browserWs = (await (await fetch(`http://127.0.0.1:${port}/json/version`)).json()).webSocketDebuggerUrl; } catch { /* fecha com kill */ }

  const pages = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const page = pages.find(t => t.type === 'page');
  if (!page) throw new Error('nenhuma aba encontrada no navegador');
  cdp = new CDP(page.webSocketDebuggerUrl);
  await cdp.ready;
  await Promise.all(['Page.enable', 'Runtime.enable', 'Log.enable', 'Network.enable'].map(m => cdp.send(m)));
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });

  // erros do console e da rede, agrupados
  let current = '';
  const errs = new Map(), reqUrls = new Map(), lpLogs = [];
  const addErr = (kind, text) => {
    const k = kind + '|' + text;
    if (!errs.has(k)) errs.set(k, { kind, text, viewports: new Set() });
    errs.get(k).viewports.add(current);
  };
  cdp.on('Network.requestWillBeSent', p => reqUrls.set(p.requestId, p.request.url));
  cdp.on('Runtime.exceptionThrown', p => addErr('exception', String(p.exceptionDetails.exception?.description || p.exceptionDetails.text || '').split('\n').slice(0, 3).join(' | ').slice(0, 500)));
  cdp.on('Runtime.consoleAPICalled', p => {
    const text = p.args.map(a => a.value ?? a.description ?? '').join(' ');
    if (text.startsWith('[lp]')) { if (lpLogs.length < 200) lpLogs.push({ viewport: current, text: text.slice(0, 1000) }); return; }
    if (p.type === 'error' || p.type === 'assert') addErr('console', text.slice(0, 500));
  });
  cdp.on('Log.entryAdded', p => { if (p.entry.level === 'error' && p.entry.source !== 'network') addErr('log', String(p.entry.text).slice(0, 500)); });
  cdp.on('Network.responseReceived', p => { if (p.response.status >= 400) addErr('http', `${p.response.status} ${p.response.url}`); });
  cdp.on('Network.loadingFailed', p => { if (!p.canceled && p.errorText !== 'net::ERR_ABORTED') addErr('net', `${p.errorText} ${reqUrls.get(p.requestId) || ''}`); });

  const evaluate = async (fn, arg) => {
    const expression = arg === undefined ? `(${fn.toString()})()` : `(${fn.toString()})(${JSON.stringify(arg)})`;
    const r = await cdp.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, 180000);
    if (r.exceptionDetails) throw new Error('erro no script da pagina: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
    return r.result.value;
  };
  const shot = async (file, format = 'png') => {
    const r = await cdp.send('Page.captureScreenshot', format === 'jpeg' ? { format, quality: 85, captureBeyondViewport: false } : { format, captureBeyondViewport: false });
    writeFileSync(file, Buffer.from(r.data, 'base64'));
    return file;
  };
  const scrollTo = y => evaluate(top => { scrollTo({ top, behavior: 'instant' }); return true; }, y);
  const setViewport = async (w, h, reduced) => {
    const mobile = w < 1024;
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile });
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: mobile, maxTouchPoints: mobile ? 5 : 1 });
    await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: reduced ? 'reduce' : 'no-preference' }] });
  };
  const open = async () => {
    dbg(`abrindo ${current}`);
    const loaded = cdp.once('Page.loadEventFired', external ? 45000 : 30000);
    const r = await cdp.send('Page.navigate', { url }, 60000);
    if (r.errorText) throw new Error(`nao abriu ${url}: ${r.errorText}`);
    const ev = await loaded;
    dbg(`load ${ev ? 'ok' : 'sem evento (tempo esgotado)'}`);
    await evaluate(() => (document.fonts ? document.fonts.ready.then(() => true) : true));
    dbg('fontes prontas');
    await sleep(waitMs);
    if (external) { await evaluate(dismissCookies); await sleep(600); }
    await evaluate(waitPreloader);
    dbg('pagina pronta');
  };

  const pass = async (vp, prefix, reduced) => {
    current = `${prefix}${vp.w}x${vp.h}`;
    await setViewport(vp.w, vp.h, reduced);
    await open();
    const entry = { viewport: current, reducedMotion: !!reduced, shots: [] };
    if (o.shotsOnly) {
      const { h, vh } = await evaluate(pageHeight);
      entry.folds = Math.ceil(h / vh);
      entry.innerHeight = vh;
    } else {
      Object.assign(entry, await evaluate(checkPage, { w: vp.w, h: vp.h }));
      entry.viewport = current;
      dbg('checagem feita');
    }
    const n = Math.min(entry.folds || 1, vp.maxFolds);
    for (let i = 0; i < n; i++) {
      await scrollTo(i * (entry.innerHeight || vp.h));
      await sleep(600);
      entry.shots.push(await shot(join(outDir, `${current}-dobra-${String(i).padStart(2, '0')}.png`)));
    }
    dbg(`${n} prints de ${current}`);
    return entry;
  };

  const sorted = [...viewports].sort((a, b) => b.w - a.w);
  for (const vp of viewports) report.viewports.push(await pass(vp, '', false));

  if (o.reducedMotion) {
    const ends = [sorted[0], sorted.at(-1)].filter((v, i, a) => a.indexOf(v) === i);
    for (const vp of ends) report.viewports.push(await pass({ ...vp, maxFolds: 2 }, 'rm-', true));
  }

  if (o.hover) {
    const vp = sorted[0];
    current = `hover-${vp.w}x${vp.h}`;
    await setViewport(vp.w, vp.h, false); await open();
    const pt = await evaluate(s => { const e = document.querySelector(s); if (!e) return null; e.scrollIntoView({ block: 'center', behavior: 'instant' }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, o.hover);
    if (pt) {
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pt.x, y: pt.y });
      await sleep(500);
      report.hover = { selector: o.hover, shot: await shot(join(outDir, `hover-${vp.w}x${vp.h}.png`)) };
    } else report.hover = { selector: o.hover, error: 'seletor nao encontrado' };
  }

  if (o.click) {
    const vp = sorted.at(-1);
    current = `click-${vp.w}x${vp.h}`;
    await setViewport(vp.w, vp.h, false); await open();
    const ok = await evaluate(s => { const e = document.querySelector(s); if (!e) return false; e.click(); return true; }, o.click);
    if (ok) { await sleep(700); report.click = { selector: o.click, shot: await shot(join(outDir, `click-${vp.w}x${vp.h}.png`)) }; }
    else report.click = { selector: o.click, error: 'seletor nao encontrado' };
  }

  if (o.og) {
    current = 'og-1200x630';
    await setViewport(1200, 630, false); await open();
    const f = resolve(o.og);
    mkdirSync(dirname(f), { recursive: true });
    report.og = await shot(f, /\.jpe?g$/i.test(f) ? 'jpeg' : 'png');
  }

  report.errors = [...errs.values()].map(e => ({ kind: e.kind, text: e.text, viewports: [...e.viewports] }));
  report.logs = lpLogs;
  report.finishedAt = new Date().toISOString();
  writeFileSync(join(outDir, 'report.json'), JSON.stringify(report, null, 2));
  dbg('relatorio gravado');
  printSummary(report);
} catch (e) {
  console.error(`check.mjs: ${e.message}`);
  process.exitCode = 1;
} finally {
  await closeBrowser();
  if (server) { server.closeAllConnections?.(); server.close(); }
  if (userDir) {
    // o Chrome solta os arquivos do perfil alguns instantes depois de fechar
    for (let i = 0; i < 25 && existsSync(userDir); i++) {
      try { rmSync(userDir, { recursive: true, force: true }); } catch { /* ainda preso */ }
      if (existsSync(userDir)) await sleep(200);
    }
    dbg(existsSync(userDir) ? `perfil temporario ficou em ${userDir}` : 'perfil temporario removido');
  }
  dbg('fim');
  // a conexao com o navegador fechado pode segurar o Node; esvazia a saida e sai direto
  await new Promise(r => process.stdout.write('', r));
  await new Promise(r => process.stderr.write('', r));
  process.exit(process.exitCode ?? 0);
}

async function closeBrowser() {
  if (!chrome) return;
  // fecha pelo protocolo (encerra tambem os processos filhos do Chrome); se nao der, mata a arvore
  try {
    if (browserWs && chrome.exitCode === null) {
      const b = new CDP(browserWs);
      await Promise.race([b.ready, sleep(2000)]);
      if (b.ws.readyState === 1) b.send('Browser.close', {}, 3000).catch(() => {});
      for (let i = 0; i < 40 && chrome.exitCode === null && chrome.signalCode === null; i++) await sleep(100);
      try { b.ws.close(); } catch { /* ignora */ }
    }
  } catch { /* segue para o kill */ }
  try { cdp && cdp.ws.close(); } catch { /* ignora */ }
  for (let i = 0; i < 50 && chrome.exitCode === null && chrome.signalCode === null; i++) await sleep(100);
  if (chrome.exitCode === null && chrome.signalCode === null) {
    if (process.platform === 'win32') spawn('taskkill', ['/PID', String(chrome.pid), '/T', '/F'], { stdio: 'ignore' });
    else chrome.kill('SIGKILL');
    for (let i = 0; i < 30 && chrome.exitCode === null && chrome.signalCode === null; i++) await sleep(100);
  }
  dbg('navegador fechado');
}

function printSummary(r) {
  const L = [];
  L.push(`Prints em ${outDir}`);
  for (const v of r.viewports) {
    if (o.shotsOnly) { L.push(`${v.viewport}: ${v.folds} dobras, ${v.shots.length} prints`); continue; }
    const c = k => (v[k] ? v[k].n : 0);
    const parts = [
      `${v.folds} dobras`, `rolagem lateral ${v.overflowX}px${v.zoomedOut ? ' (pagina mais larga que a tela: o celular afasta o zoom)' : ''}`, `fora da tela ${c('outsideViewport')}`, `imagens quebradas ${c('brokenImages')}`,
      `esticadas ${c('upscaledImages')}`, `sem width/height ${c('imagesWithoutSize')}`, `sem alt ${c('imagesWithoutAlt')}`,
      `toque < 44px ${parseInt(v.viewport.replace(/^\D+/, ''), 10) >= 1024 ? '-' : c('smallTapTargets')}`,
      `texto cortado ${c('clippedText')}`, `invisivel apos scroll ${c('invisibleAfterScroll')}`, `palavra sozinha em titulo ${c('headingOrphans')}`,
      `fontes com erro ${c('fontsFailed')}`, `canvas ${v.canvases.length}${v.canvases.length ? ' (' + v.canvases.map(x => x.engine || x.size).join(', ') + ')' : ''}`,
    ];
    L.push(`${v.viewport}: ${parts.join(' | ')}`);
  }
  const first = r.viewports.find(v => v.head);
  if (first) {
    const h = first.head, ok = x => (x ? 'ok' : 'FALTA');
    L.push(`Head: lang=${h.lang || 'FALTA'} | title ${ok(h.title)} | description ${ok(h.description)} | viewport ${ok(h.viewportMeta)} | og:image ${ok(h.ogImage)} | theme-color ${ok(h.themeColor)} | favicon ${ok(h.favicon)} | h1=${h.h1}`);
  }
  if (!o.shotsOnly || !external) {
    L.push(r.errors.length ? `Erros de console e rede (${r.errors.length}):` : 'Erros de console e rede: nenhum');
    for (const e of r.errors.slice(0, 15)) L.push(`- [${e.kind}] ${e.text} (${e.viewports.join(', ')})`);
  }
  if (r.logs && r.logs.length) {
    L.push(`Mensagens [lp] da pagina (${r.logs.length}):`);
    for (const m of r.logs.slice(0, 12)) L.push(`- (${m.viewport}) ${m.text}`);
  }
  if (r.hover) L.push(`Hover: ${r.hover.shot || r.hover.error}`);
  if (r.click) L.push(`Clique: ${r.click.shot || r.click.error}`);
  if (r.og) L.push(`Imagem de compartilhamento: ${r.og}`);
  L.push(`Relatorio completo: ${join(outDir, 'report.json')}`);
  console.log(L.join('\n'));
}
