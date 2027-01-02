// Peças comuns dos testes com navegador: site local, servidor de mensagens local e páginas abertas como aparelhos.
const http = require('http'), fs = require('fs'), path = require('path');
const { createRequire } = require('module');
const ext = createRequire(path.join(process.env.AEDES || '/tmp/net', 'x.js'));
const raiz = path.join(__dirname, '..');
const TIPO = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };

exports.montar = async (extra = '') => {
  const site = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(raiz, p); if (!f.startsWith(raiz) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TIPO[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
  await new Promise((s) => site.listen(0, s));
  // Três servidores, como no site de verdade: cada mensagem chega repetida por todos.
  const m = ext('aedes'), { WebSocketServer, createWebSocketStream } = ext('ws'), trafego = [], servidores = [];
  for (let i = 0; i < 3; i++) {
    const aedes = m.Aedes && m.Aedes.createBroker ? await m.Aedes.createBroker() : (m.createBroker || m)(); aedes.on('publish', (p, c) => { if (c) trafego.push(p.payload.toString()); });
    const hs = http.createServer(), wss = new WebSocketServer({ server: hs }); wss.on('connection', (w) => { const st = createWebSocketStream(w); st.on('error', () => {}); aedes.handle(st); });
    await new Promise((s) => hs.listen(0, s)); servidores.push({ hs, wss });
  }
  const base = `http://localhost:${site.address().port}/?servidor=${servidores.map((x) => `ws://localhost:${x.hs.address().port}`).join(',')}${/mapa=/.test(extra) ? extra : extra + '&mapa=2d'}`, erros = [];
  const abrir = async (nome, nav, op, hash = '') => {
    const cx = await nav.newContext({ ...op, locale: 'pt-BR' });
    await cx.route(/youtube|ytimg/, (r) => r.abort());
    const p = await cx.newPage(); p.nome = nome; p.setDefaultTimeout(15000);
    p.on('pageerror', (e) => erros.push(`${nome}: ${e.message}`)); p.on('console', (x) => { if (x.type() === 'error' && !/Failed to load|ERR_|due to access control|load resource|WebSocket/i.test(x.text())) erros.push(`${nome} console: ${x.text()}`); });
    await p.goto(base + hash); return p;
  };
  const cortar = (quantos = 3) => { for (const { hs, wss } of servidores.slice(0, quantos)) { for (const w of wss.clients) w.terminate(); hs.close(); wss.close(); } };
  return { abrir, erros, trafego, cortar };
};
exports.tocar = async (p, l) => { const a = typeof l === 'string' ? p.locator(l) : l; return p.toque ? a.tap() : a.click(); };
