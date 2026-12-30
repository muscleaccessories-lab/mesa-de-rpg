// Criador de personagem e miniaturas no tabuleiro: iPhone, iPad e computador, com toque de verdade.
// SO=mesa, SO=classes ou SO=apuros roda só uma das partes. Uso: AEDES=/pasta/com/node_modules node tests/criador.cjs [--fotos pasta]
const path = require('path'), assert = require('assert');
const { webkit, chromium, devices } = require('playwright');
const { montar, tocar } = require('./apoio.cjs');
const Boneco = require('../js/boneco.js');
const fotos = process.argv.includes('--fotos') ? process.argv[process.argv.indexOf('--fotos') + 1] : null;
const ok = (t) => console.log('ok  ' + t);

(async () => {
  const { abrir, erros } = await montar('&direta=0'), [W, C] = await Promise.all([webkit.launch(), chromium.launch()]);
  const foto = async (p, n) => { if (fotos) { await p.waitForTimeout(350); await p.screenshot({ path: path.join(fotos, n + '.png') }); } };
  const inteira = async (p, onde) => { const r = await p.evaluate(() => ({ l: document.documentElement.scrollWidth - innerWidth, v: (document.body.innerText.match(/.{0,30}\b(null|undefined|NaN)\b.{0,30}/) || [])[0], fora: [...document.querySelectorAll('dialog[open] *')].filter((e) => { const b = e.getBoundingClientRect(); return b.width && (b.right > innerWidth + 1 || b.left < -1) && !e.closest('.abas-visual, svg'); }).slice(0, 3).map((e) => e.className + ':' + e.textContent.slice(0, 30)) })); assert.ok(r.l <= 0 && !r.v && !r.fora.length, `${onde}: ${JSON.stringify(r)}`); };
  const visao = (p, f, x) => p.waitForFunction(f, x);
  const mestre = async (sid, ap) => { const p = await abrir('mestre ' + sid, W, devices[ap]); p.toque = true; await p.fill('#seuNome', 'Mestre'); await tocar(p, 'text=Abrir uma mesa como mestre'); await p.selectOption('dialog select', sid); await tocar(p, 'dialog >> text=Abrir a mesa'); await p.waitForSelector('.codigo'); await tocar(p, 'dialog [aria-label=Fechar]'); return p; };
  const entrar = async (n, cod, nav, ap) => { const p = await abrir(n, nav, ap, '#' + cod); p.toque = nav === W; await p.fill('#seuNome', n); await tocar(p, 'text=Sentar à mesa'); await visao(p, () => window.__tavola.S && window.__tavola.S.visao); return p; };
  const codigo = (p) => p.evaluate(() => window.__tavola.S.mesa.e.codigo);
  const fichas = (p) => p.evaluate(() => Object.values(window.__tavola.S.visao.fichas));

  const fantasia = async () => {
    const M = await mestre('dnd5e', 'iPad (gen 7)'), cod = await codigo(M);
    const [A, B] = await Promise.all([entrar('Ana', cod, W, devices['iPhone 13']), entrar('Beto', cod, C, { viewport: { width: 1280, height: 800 } })]);
    await tocar(A, '#abas [data-aba=ficha]'); await tocar(A, 'text=Criar personagem'); await A.waitForSelector('.classe'); assert.equal(await A.locator('.classe').count(), 12);
    await A.fill('dialog input', 'Lira'); await tocar(A, '[data-classe=mago]'); assert.equal(await A.getAttribute('[data-classe=mago]', 'aria-pressed'), 'true'); await inteira(A, 'classe'); await foto(A, 'c1-classe');
    // fechar sem querer não joga fora o que já foi feito
    await tocar(A, 'dialog [aria-label=Fechar]'); await tocar(A, 'text=Criar personagem'); assert.equal(await A.inputValue('dialog input'), 'Lira'); assert.equal(await A.getAttribute('[data-classe=mago]', 'aria-pressed'), 'true'); ok('fechar no meio guarda o rascunho');
    await tocar(A, 'dialog >> text=Montar visual'); await A.waitForSelector('.vitrine canvas');
    const pele = () => A.evaluate(() => { const c = document.querySelector('.vitrine canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let s = 0; for (let i = 0; i < d.length; i += 97) s = (s * 31 + d[i]) % 1e9; return s; });
    let antes = await pele(); await tocar(A, '[data-parte=especie] [data-peca=elfo]'); assert.notEqual(await pele(), antes); await foto(A, 'c2-corpo'); await inteira(A, 'corpo');
    for (const [aba, parte, peca] of [['rosto', 'cabelo', 'trancas'], ['roupa', 'roupa', 'tunica'], ['cabeca', 'cabeca', 'capuz'], ['armas', 'arma', 'cristal'], ['extras', 'efeito', 'gelo']]) { await tocar(A, `[data-visual=${aba}]`); antes = await pele(); await tocar(A, `[data-parte=${parte}] [data-peca=${peca}]`); assert.notEqual(await pele(), antes, aba); await inteira(A, aba); await foto(A, 'c3-' + aba); }
    // peça de outra classe: qualquer combinação vale
    await tocar(A, '[data-visual=armas]'); await tocar(A, '[data-parte=outra] .mais-pecas'); await tocar(A, '[data-parte=outra] [data-peca=tocha]'); await tocar(A, '[data-visual=roupa]'); await tocar(A, A.locator('[data-parte=cor1] .cor').nth(4)); await inteira(A, 'roupa com cor');
    await tocar(A, 'dialog >> text=Continuar'); await A.waitForSelector('.atr'); const atr = (n) => A.inputValue(`dialog input[aria-label="${n}"]`);
    assert.equal(await atr('Inteligência'), '15'); await inteira(A, 'atributos'); await foto(A, 'c4-atributos');
    await tocar(A, '[aria-label="Trocar o valor de Força"]'); await tocar(A, '[aria-label="Trocar com Inteligência"]'); assert.equal(await atr('Força'), '15'); await tocar(A, 'dialog button >> text=Valores padrão'); assert.equal(await atr('Inteligência'), '15');
    await tocar(A, 'dialog >> text=Sortear 4d6'); await A.waitForSelector('.recado >> text=Atributos sorteados'); await visao(M, () => window.__tavola.S.mensagens.some((m) => /Ana sorteou atributos/.test(m.texto || '')));
    const nums = await A.evaluate(() => [...document.querySelectorAll('.atr input')].map((e) => Number(e.value))); assert.ok(nums.every((n) => n >= 3 && n <= 18) && Math.max(...nums) === nums[3], nums.join()); const int = Number(await atr('Inteligência')); await tocar(A, '[aria-label="Aumentar Inteligência"]'); assert.equal(await atr('Inteligência'), String(int + 1));
    await tocar(A, 'dialog >> text=Criar personagem'); await visao(A, () => window.__tavola.S.visao.mapa.pecas.length === 1); assert.equal(await A.locator('dialog[open]').count(), 0); assert.equal(await A.getAttribute('#jogo', 'data-aba'), 'mesa'); ok('criador completo no iPhone: visual, atributos sorteados na frente da mesa e peça no tabuleiro');
    const [f] = await fichas(A); assert.deepEqual([f.nome, f.resumo, f.boneco.classe, f.boneco.especie, f.boneco.cabelo, f.boneco.outra, f.outros.classe, f.outros.especie, f.atributos.int], ['Lira', 'Elfo, Mago', 'mago', 'elfo', 'trancas', 'tocha', 'Mago', 'Elfo', int + 1]); assert.ok(f.inventario.some((i) => i.nome === 'Tocha' && i.equipado));
    // o colega vê a miniatura, mas não a ficha
    await visao(B, () => window.__tavola.S.visao.mapa.pecas.length === 1); assert.ok(await B.evaluate(() => { const v = window.__tavola.S.visao, x = Object.values(v.fichas)[0]; return v.mapa.pecas[0].boneco.especie === 'elfo' && x.publica && !x.atributos; }));
    // caminho rápido no computador
    await tocar(B, '#abas [data-aba=ficha]'); await tocar(B, 'text=Criar personagem'); await B.fill('dialog input', 'Brok'); await tocar(B, '[data-classe=barbaro]'); await foto(B, 'c5-classe-pc'); await tocar(B, 'dialog >> text=Montar visual'); await foto(B, 'c6-visual-pc'); await tocar(B, 'dialog >> text=Voltar'); await tocar(B, 'dialog >> text=Criar já'); await visao(B, () => window.__tavola.S.visao.mapa.pecas.length === 2); ok('criar já, no computador');
    // mestre: inimigo com miniatura e peça solta montada
    await tocar(M, '#abas [data-aba=ficha]'); await tocar(M, 'text=Nova ficha'); await M.fill('dialog input', 'Chefe orc'); await tocar(M, '[data-classe=guerreiro]'); await foto(M, 'c7-classe-ipad'); await tocar(M, 'dialog >> text=Montar visual'); await tocar(M, '[data-peca=orc]'); await foto(M, 'c8-visual-ipad'); await inteira(M, 'visual ipad'); await tocar(M, 'dialog >> text=Continuar'); await foto(M, 'c9-atributos-ipad'); await tocar(M, 'dialog >> text=Criar ficha'); await M.waitForSelector('.ficha-nome'); await foto(M, 'c10-ficha-ipad');
    assert.ok(!(await A.evaluate(() => JSON.stringify(window.__tavola.S.visao))).includes('Chefe orc')); await tocar(M, 'text=Pôr no mapa'); await visao(M, () => window.__tavola.S.visao.mapa.pecas.length === 3); await A.waitForTimeout(300); assert.equal((await A.evaluate(() => window.__tavola.S.visao.mapa.pecas)).length, 2, 'peça escondida vazou');
    await M.evaluate(() => { const v = window.__tavola.S.visao, p = v.mapa.pecas.find((x) => x.nome === 'Chefe orc'); return window.__tavola.S.pedir({ a: 'peca.editar', id: p.id, oculta: false, mostrarVida: true, tam: 2 }); }); await visao(A, () => window.__tavola.S.visao.mapa.pecas.length === 3); ok('inimigo do mestre só aparece quando ele mostra');
    // mudar o visual depois
    await tocar(A, '#abas [data-aba=ficha]'); await foto(A, 'c11-ficha-iphone'); await tocar(A, 'text=Mudar visual'); await tocar(A, '[data-peca=felino]'); await A.selectOption('dialog select', 'bardo'); await inteira(A, 'mudar visual'); await foto(A, 'c12-mudar-visual'); await tocar(A, 'dialog >> text=Salvar visual'); await visao(B, () => window.__tavola.S.visao.mapa.pecas.some((p) => p.boneco && p.boneco.especie === 'felino' && p.boneco.classe === 'bardo')); ok('visual mudado depois aparece para todos');
    // miniatura anda com o dedo e o toque no corpo dela abre a peça
    await M.evaluate(async () => { const S = window.__tavola.S, ps = S.visao.mapa.pecas, por = (n, x, y) => S.pedir({ a: 'peca.mover', id: ps.find((p) => p.nome === n).id, x, y }); const antes = window.__tavola.mapa.anima.size; await por('Lira', 6, 6); if (antes === window.__tavola.mapa.anima.size && !matchMedia('(prefers-reduced-motion: reduce)').matches) throw new Error('a peça não andou aos pulinhos'); await por('Brok', 9, 7); await por('Chefe orc', 12, 4); await S.pedir({ a: 'turno.abrir' }); });
    await tocar(A, '#abas [data-aba=mesa]'); await A.waitForTimeout(1200); await tocar(A, '[aria-label="Ver o mapa inteiro"]'); await A.waitForTimeout(500);
    const casa = (p, nome, sobe = 0) => p.evaluate(([nome, sobe]) => { const m = window.__tavola.mapa, q = m.m.pecas.find((x) => x.nome === nome), r = m.c.getBoundingClientRect(), s = 40 * m.esc; return { x: r.left + m.ox + (q.x + q.tam / 2) * s, y: r.top + m.oy + (q.y + q.tam / 2 - sobe) * s }; }, [nome, sobe]);
    await foto(A, 'c13-tabuleiro-iphone'); { const c = await casa(A, 'Lira', 0.95); await A.touchscreen.tap(c.x, c.y); await A.waitForSelector('dialog >> text=Abrir a ficha'); await tocar(A, 'dialog [aria-label=Fechar]'); ok('tocar no corpo da miniatura abre a peça'); }
    await foto(M, 'c14-mestre-ipad'); await tocar(M, '#abas [data-aba=mesa]'); await foto(M, 'c15-tabuleiro-ipad'); await foto(B, 'c16-tabuleiro-pc');
    // tudo volta depois de recarregar
    await M.waitForTimeout(700); await M.reload(); await tocar(M, '.linha-abre'); await visao(M, () => window.__tavola.S && window.__tavola.S.visao && window.__tavola.S.visao.mapa.pecas.filter((p) => p.boneco).length === 3); ok('miniaturas voltam depois de recarregar');
  };

  // Rede lenta, toque duplo e telas estreitas.
  const apuros = async () => {
    const M = await mestre('dnd5e', 'iPhone 13'), A = await entrar('Ana', await codigo(M), W, devices['iPhone 13']); const abrirNovo = async (p, t) => { await tocar(p, '#abas [data-aba=ficha]'); await tocar(p, t); await p.waitForSelector('.classe'); };
    // toque duplo no rodapé não pula passo nem cria sem querer
    await abrirNovo(A, 'text=Criar personagem'); await A.fill('dialog input', 'Lira'); const duplo = async (t) => { const b = await A.locator('dialog .folha-pe button', { hasText: t }).boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2; await A.touchscreen.tap(x, y); await A.waitForTimeout(120); await A.touchscreen.tap(x, y); await A.waitForTimeout(500); };
    await duplo('Montar visual'); assert.equal(await A.textContent('dialog h2'), 'Visual'); await duplo('Continuar'); assert.equal(await A.textContent('dialog h2'), 'Atributos'); await duplo('Voltar'); assert.equal(await A.textContent('dialog h2'), 'Visual'); await duplo('Voltar'); assert.equal(await A.textContent('dialog h2'), 'Seu personagem'); assert.equal((await fichas(A)).length, 0); ok('toque duplo não pula passo nem cria personagem');
    // o mestre demora: a pessoa recebe o aviso, toca de novo e nasce um só
    await A.evaluate(() => { const r = window.__tavola.S.rede, e = r.enviar.bind(r); window.presas = []; r.enviar = (...x) => { if (JSON.stringify(x).includes('ficha.nova')) window.presas.push(() => e(...x)); else e(...x); }; }); await tocar(A, 'dialog >> text=Criar já'); await A.waitForSelector('.recado.ruim >> text=não respondeu'); await tocar(A, 'dialog >> text=Criar já'); await A.evaluate(() => { for (const f of window.presas) f(); });
    await visao(A, () => window.__tavola.S.visao.mapa.pecas.length === 1 && !document.querySelector('dialog[open]')); await A.waitForTimeout(400); assert.equal((await fichas(M)).length, 1); assert.equal(await A.getAttribute('#jogo', 'data-aba'), 'mesa'); ok('mestre lento: um personagem só, janela fechada e peça no tabuleiro');
    // peça que some no meio do pulo não deixa o mapa trabalhando à toa
    await tocar(M, '#abas [data-aba=mesa]'); await M.evaluate(async () => { const S = window.__tavola.S, p = S.visao.mapa.pecas[0]; await S.pedir({ a: 'peca.mover', id: p.id, x: 1, y: 1 }); }); await visao(A, () => window.__tavola.mapa.anima.size === 1); await M.evaluate(() => { const S = window.__tavola.S; return S.pedir({ a: 'peca.apagar', id: S.visao.mapa.pecas[0].id }); }); await A.waitForTimeout(1500); assert.equal(await A.evaluate(() => window.__tavola.mapa.anima.size), 0); ok('animação termina mesmo se a peça some');
    // telas estreitas e deitada
    await abrirNovo(M, 'text=Nova ficha'); await tocar(M, 'dialog >> text=Montar visual'); await tocar(M, 'dialog >> text=Continuar'); for (const w of [375, 320]) { await M.setViewportSize({ width: w, height: 667 }); await inteira(M, 'atributos em ' + w); const alt = await M.evaluate(() => Math.max(...[...document.querySelectorAll('.atr > span')].map((e) => e.getBoundingClientRect().height))); assert.ok(alt < 24, `nome de atributo quebrado em ${w}: ${alt}`); await foto(M, 'c20-atributos-' + w); }
    await M.setViewportSize({ width: 844, height: 390 }); await tocar(M, 'dialog >> text=Voltar'); await inteira(M, 'deitado'); await foto(M, 'c21-deitado'); assert.ok(await M.evaluate(() => document.querySelector('.opcoes').clientHeight) > 120); ok('telas estreitas e iPhone deitado');
  };

  // Todas as classes e abas na largura do iPhone, no jogo que mostra todas.
  const todas = async () => {
    const M = await mestre('livre', 'iPhone 13'); await tocar(M, '#abas [data-aba=ficha]'); await tocar(M, 'text=Nova ficha'); assert.equal(await M.locator('.classe').count(), Object.keys(Boneco.CLASSES).length + 1); await inteira(M, 'todas as classes');
    for (const c of Object.keys(Boneco.CLASSES)) { await tocar(M, `[data-classe=${c}]`); await tocar(M, 'dialog >> text=Montar visual'); for (const a of ['rosto', 'roupa', 'cabeca', 'armas', 'extras']) { await tocar(M, `[data-visual=${a}]`); await inteira(M, `${c} ${a}`); } await tocar(M, '.sortear'); await inteira(M, c + ' sorteado'); await tocar(M, 'dialog >> text=Voltar'); }
    await tocar(M, '[data-classe=""]'); await tocar(M, 'dialog .folha-pe >> text=Atributos'); await inteira(M, 'sem miniatura'); await tocar(M, 'dialog >> text=Criar ficha'); await M.waitForSelector('.ficha-nome'); assert.equal((await fichas(M))[0].boneco, null); await tocar(M, '.ficha-visual >> text=Montar miniatura'); await tocar(M, 'dialog >> text=Salvar visual'); await visao(M, () => Object.values(window.__tavola.S.visao.fichas)[0].boneco); await tocar(M, '.ficha-visual >> text=Mudar visual'); await tocar(M, 'dialog >> text=Tirar miniatura'); await tocar(M, M.locator('dialog').last().locator('.folha-pe .forte')); await visao(M, () => !Object.values(window.__tavola.S.visao.fichas)[0].boneco); ok('28 classes, 6 abas e o sorteio cabem no iPhone; ficha sem miniatura também');
  };

  const so = process.env.SO, r = await Promise.allSettled([!so || so === 'mesa' ? fantasia() : null, !so || so === 'classes' ? todas() : null, !so || so === 'apuros' ? apuros() : null]), ruins = [...r.filter((x) => x.status === 'rejected').map((x) => x.reason.stack.split('\n').slice(0, 7).join('\n')), ...erros];
  for (const x of ruins) console.log('PROBLEMA ' + x); console.log(ruins.length ? 'com problemas' : 'criador passou'); await Promise.all([W.close(), C.close()]); process.exit(ruins.length ? 1 : 0);
})();
