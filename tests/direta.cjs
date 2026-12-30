// Conexão direta: depois que os aparelhos se acham, a mesa continua mesmo que o servidor de mensagens caia.
// Uso: AEDES=/pasta/com/node_modules node tests/direta.cjs
const assert = require('assert');
const { chromium } = require('playwright');
const { montar, tocar } = require('./apoio.cjs');
(async () => {
  const { abrir, erros, cortar } = await montar(), C = await chromium.launch();
  const M = await abrir('mestre', C, {}); await M.fill('#seuNome', 'Mestre'); await tocar(M, 'text=Abrir uma mesa como mestre'); await tocar(M, 'dialog >> text=Abrir a mesa');
  await M.waitForSelector('.codigo'); const cod = (await M.textContent('.codigo')).replace(/\s/g, ''); await tocar(M, 'dialog [aria-label=Fechar]');
  const J = await Promise.all(['Ana', 'Beto'].map(async (n) => { const p = await abrir(n, C, {}, '#' + cod); await p.fill('#seuNome', n); await tocar(p, 'text=Sentar à mesa'); await p.waitForFunction(() => window.__tavola.S && window.__tavola.S.visao); return p; }));
  await Promise.all(J.map((p) => p.waitForFunction(() => window.__tavola.S.direto(), null, { timeout: 25000 }))); console.log('ok  os dois jogadores com conexão direta');
  cortar(); await M.waitForTimeout(500);
  await J[0].setInputFiles('#anexo', { name: 'livro.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(3500000, 9) }); await tocar(J[0], '[aria-label=Enviar]');
  await J[1].waitForSelector('.arquivo-chat', { timeout: 30000 }); const [d] = await Promise.all([J[1].waitForEvent('download', { timeout: 30000 }), tocar(J[1], '.arquivo-chat')]);
  assert.equal(require('fs').statSync(await d.path()).size, 3500000); console.log('ok  servidor derrubado: arquivo de 3,5 MB passou direto entre os aparelhos');
  await M.waitForTimeout(19000); await J[0].fill('#texto', 'Ainda aqui'); await tocar(J[0], '[aria-label=Enviar]'); await J[1].waitForSelector('text=Ainda aqui'); console.log('ok  20 segundos depois a mesa continua');
  assert.deepEqual(erros, []); await C.close(); process.exit(0);
})().catch((e) => { console.error('FALHOU', e); process.exit(1); });
