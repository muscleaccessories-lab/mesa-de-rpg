// O visual acompanha o sistema em todos os aparelhos: prévia ao abrir, troca com a mesa em jogo, escolha do mestre, volta à entrada.
// Uso: AEDES=/pasta/com/node_modules node tests/temas.cjs [--fotos pasta]
const assert = require('assert'); const { webkit, devices } = require('playwright'); const { montar, tocar } = require('./apoio.cjs'); const ok = (t) => console.log('ok  ' + t);
const pasta = process.argv.includes('--fotos') ? process.argv[process.argv.indexOf('--fotos') + 1] : null;
(async () => {
  const { abrir, erros } = await montar('&direta=0'), W = await webkit.launch(), foto = (p, n) => (pasta ? p.screenshot({ path: `${pasta}/${n}.png` }) : null), sumidas = [];
  const vigiar = (p) => p.on('response', (r) => { if (r.status() >= 400) sumidas.push(r.url()); });
  const tema = (p, id) => p.waitForFunction((id) => (document.documentElement.dataset.tema || 'fantasia') === id, id);
  // O que cada pessoa vê de verdade: a figura do botão, a do selo, a letra carregada e a cor do nome no chat.
  const veste = async (p, id, letra) => {
    await tema(p, id); await p.waitForTimeout(500);
    const v = await p.evaluate(() => { const b = document.querySelector('#abas #rolar img'), l = getComputedStyle(document.querySelector('#lugares .nome-mesa b')).fontFamily; return { selo: new URL(b.src).pathname, inteiro: b.naturalWidth > 0, tampo: getComputedStyle(document.querySelector('#jogo')).backgroundImage, letra: l, pronta: document.fonts.check('700 20px ' + l.split(',')[0]), largura: document.documentElement.scrollWidth - innerWidth, topo: document.querySelector('meta[name=theme-color]').content, nome: (document.querySelector('.msg-topo b') || { style: {} }).style.color, quebradas: [...document.images].filter((i) => i.complete && !i.naturalWidth).length }; });
    const dir = id === 'fantasia' ? '/arte/' : `/arte/${id}/`; assert.equal(v.selo, dir + 'selo.webp', p.nome); assert.ok(v.inteiro && v.tampo.includes(dir + 'mesa.webp') && v.letra.includes(letra) && v.pronta, JSON.stringify(v)); assert.equal(v.largura, 0); assert.equal(v.quebradas, 0); return v;
  };
  const M = await abrir('mestre', W, devices['iPhone 13']); M.toque = true; vigiar(M); await M.fill('#seuNome', 'Mestre'); await tocar(M, 'text=Abrir uma mesa como mestre');
  const janela = () => M.evaluate(() => { const d = document.querySelector('dialog[open]'); return [d.dataset.tema || 'fantasia', document.documentElement.dataset.tema || 'fantasia', getComputedStyle(d.querySelector('button.forte')).borderImageSource.match(/arte\/.*webp/)[0], getComputedStyle(d).color]; });
  assert.deepEqual((await janela()).slice(0, 3), ['fantasia', 'fantasia', 'arte/bt-forte.webp']); await M.selectOption('dialog select', 'ordem_paranormal'); assert.deepEqual(await janela(), ['sombrio', 'fantasia', 'arte/sombrio/bt-forte.webp', 'rgb(235, 232, 225)']); await M.waitForTimeout(400); await foto(M, 't-previa-sombrio');
  await M.selectOption('dialog select', 'coc7e'); assert.deepEqual((await janela()).slice(0, 3), ['anos20', 'fantasia', 'arte/anos20/bt-forte.webp']); await M.waitForTimeout(400); await foto(M, 't-previa-anos20'); ok('a janela "Nova mesa" mostra o visual antes de abrir, e a entrada continua como está');
  await tocar(M, 'dialog >> text=Abrir a mesa'); await M.waitForSelector('.codigo'); const cod = (await M.textContent('.codigo')).trim(); await tocar(M, 'dialog [aria-label=Fechar]');
  const J = await abrir('Ana', W, devices['iPad (gen 7) landscape']); J.toque = true; vigiar(J); await J.fill('#seuNome', 'Ana'); await J.fill('#codigo', cod); await tocar(J, 'text=Sentar à mesa'); await J.waitForSelector('#abas button');
  await veste(M, 'anos20', 'Tavola Letreiro'); await veste(J, 'anos20', 'Tavola Letreiro'); assert.equal(await J.evaluate(() => window.__tavola.S.visao.mapa.fundo), 'ladrilho'); ok('Chamado de Cthulhu: anos 1920 no iPhone do mestre e no iPad do jogador, com piso de ladrilho');
  await J.fill('#texto', 'Boa noite'); await tocar(J, '[aria-label=Enviar]'); await M.evaluate(() => window.__tavola.S.pedir({ a: 'chat', canal: 'geral', texto: 'Boa noite, Ana' })); await J.waitForFunction(() => document.querySelectorAll('.msg-topo b').length === 2);
  const cores = (p) => p.evaluate(() => [...document.querySelectorAll('.msg-topo b')].map((b) => b.style.color)), antes = await cores(J);
  // troca de sistema com a mesa em jogo
  await tocar(M, '#abas [data-aba=mestre]'); const sis = M.locator('#pMestre select:has(option[value=ordem_paranormal])'); await sis.selectOption('ordem_paranormal'); await tocar(M, 'dialog >> text="Trocar"');
  await veste(M, 'sombrio', 'Tavola Estencil'); const v = await veste(J, 'sombrio', 'Tavola Estencil'); assert.equal(v.topo, '#141518'); await J.waitForFunction(() => window.__tavola.S.visao.mapa.fundo === 'concreto'); await foto(J, 't-ipad-sombrio'); await foto(M, 't-iphone-sombrio');
  const depois = await cores(J); assert.equal(depois.length, 2); assert.notEqual(depois[1], antes[1]); ok('trocar para Ordem Paranormal muda a mesa e o piso nos dois aparelhos, e os nomes do chat clareiam para se ler no escuro');
  // piso escolhido pelo mestre não é trocado
  await M.evaluate(() => window.__tavola.S.pedir({ a: 'mapa.config', fundo: 'grama' })); await sis.selectOption('dnd5e'); await tocar(M, 'dialog >> text="Trocar"'); await veste(J, 'fantasia', 'Grenze Gotisch'); await J.waitForTimeout(400); assert.equal(await J.evaluate(() => window.__tavola.S.visao.mapa.fundo), 'grama'); ok('D&D volta à fantasia, e o piso que o mestre escolheu fica');
  // escolha do mestre vence o sistema e fica guardada
  const vis = M.locator('#pMestre select:has(option[value=anos20])'); assert.deepEqual(await vis.locator('option').allTextContents(), ['O do sistema (Fantasia)', 'Fantasia', 'Anos 1920', 'Sombrio']); await vis.selectOption('anos20'); await veste(J, 'anos20', 'Tavola Letreiro'); await veste(M, 'anos20', 'Tavola Letreiro'); assert.equal(await vis.inputValue(), 'anos20'); await foto(M, 't-iphone-anos20');
  await M.waitForTimeout(1200); await M.reload(); await M.waitForSelector('#abas button').catch(() => {}); if (await M.locator('#abas button').count() === 0 || await M.locator('#capa').isVisible()) await tocar(M, M.locator('.minhas button').first()); await veste(M, 'anos20', 'Tavola Letreiro'); ok('o mestre escolhe outro visual, todos recebem, e a mesa reabre com ele');
  // quem sai volta para a entrada de sempre
  await tocar(J, '#abas [data-aba=som]'); await tocar(J, 'text="Sair da mesa"'); await tocar(J, 'dialog button.forte'); await J.waitForSelector('#seuNome'); await tema(J, 'fantasia'); assert.equal(await J.evaluate(() => document.querySelector('meta[name=theme-color]').content), '#4a2413'); ok('sair da mesa devolve a entrada de sempre');
  assert.deepEqual(sumidas, []); assert.deepEqual(erros, []); console.log('visuais passaram'); process.exit(0);
})().catch((e) => { console.log('PROBLEMA ' + e.stack.split('\n').slice(0, 8).join('\n')); process.exit(1); });
