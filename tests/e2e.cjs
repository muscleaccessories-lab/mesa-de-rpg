// Mesa inteira de verdade: 1 mestre no iPad, 2 jogadores no iPhone e 4 no computador, por um servidor de mensagens local.
// Uso: AEDES=/pasta/com/node_modules node tests/e2e.cjs [--fotos pasta]
const fs = require('fs'), path = require('path'), assert = require('assert');
const { webkit, chromium, devices } = require('playwright');
const { montar, tocar } = require('./apoio.cjs');
const fotos = process.argv.includes('--fotos') ? process.argv[process.argv.indexOf('--fotos') + 1] : null;
const passos = []; const ok = (t) => { passos.push(t); console.log('ok  ' + t); };

(async () => {
  const { abrir, erros, trafego, cortar } = await montar();
  const [W, C] = await Promise.all([webkit.launch(), chromium.launch()]);
  const foto = async (p, n) => { if (fotos) { await p.waitForTimeout(350); await p.screenshot({ path: path.join(fotos, n + '.png') }); } };
  const semLateral = async (p) => { assert.ok(!(await p.evaluate(() => /\b(null|undefined|NaN)\b/.test(document.body.innerText))), `${p.nome}: texto vazio na tela`); const r = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(r <= 0, `${p.nome}: rolagem lateral de ${r}px`); };

  // ---- mestre abre a mesa
  const M = await abrir('mestre', W, devices['iPad (gen 7)']); M.toque = true;
  await foto(M, '01-capa-ipad'); await semLateral(M);
  await M.fill('#seuNome', 'Mestre'); await tocar(M, 'text=Abrir uma mesa como mestre');
  await M.fill('dialog input', 'Minas de Prata'); await tocar(M, 'dialog >> text=Abrir a mesa');
  await M.waitForSelector('.codigo'); const cod = (await M.textContent('.codigo')).replace(/\s/g, '');
  await foto(M, '02-convite'); await tocar(M, 'dialog [aria-label=Fechar]');
  await M.waitForFunction(() => window.__tavola.S.situacao().ok && window.__tavola.S.selo);
  const selo = await M.evaluate(() => window.__tavola.S.selo), hash = `#${cod}.${selo}`; ok('mestre abriu a mesa ' + cod);

  // ---- seis jogadores entram, cada um no seu aparelho
  const nomes = ['Ana', 'Beto', 'Caio', 'Duda', 'Eva', 'Fred'];
  const J = await Promise.all(nomes.map(async (n, i) => {
    const p = await abrir(n, i < 2 ? W : C, i < 2 ? devices['iPhone 13'] : { viewport: { width: 1280, height: 800 } }, i === 5 ? '' : hash); p.toque = i < 2;
    if (i === 0) await foto(p, '03-convite-iphone');
    await p.fill('#seuNome', n); if (i === 5) await p.fill('#codigo', cod.toLowerCase());
    await tocar(p, 'text=Sentar à mesa'); await p.waitForFunction(() => window.__tavola.S && window.__tavola.S.visao, null, { timeout: 30000 }); return p;
  }));
  const [ana, beto, caio] = J; ok('seis jogadores entraram (um só com o código digitado)');
  const g = await abrir('Gil', C, {}, hash); await g.fill('#seuNome', 'Gil'); await tocar(g, 'text=Sentar à mesa'); await g.waitForSelector('.aviso-capa', { timeout: 30000 }); ok('o sétimo recebe: ' + await g.textContent('.aviso-capa')); await g.context().close();
  await foto(ana, '04-mesa-iphone'); await Promise.all([semLateral(ana), semLateral(M)]);

  // ---- fichas
  const criar = async (p, n) => { await tocar(p, '#abas [data-aba=ficha]'); await tocar(p, 'text=Criar personagem'); await p.fill('dialog input', n); await tocar(p, 'dialog >> text=Criar já'); await p.waitForFunction((n) => window.__tavola.S.visao.mapa.pecas.some((q) => q.nome === n && q.boneco), n); await tocar(p, '#abas [data-aba=ficha]'); await p.waitForSelector('.ficha-nome'); };
  await Promise.all([criar(ana, 'Lira'), criar(beto, 'Brok'), criar(caio, 'Cael')]);
  const ed = async (p, rot, v) => { await p.fill(`#pFicha [aria-label="${rot}"]`, String(v)); await p.keyboard.press('Tab'); };
  await ed(ana, 'Resumo', 'Elfa ladina, nível 3'); await ed(ana, 'Destreza', 17); await ana.waitForFunction(() => Object.values(window.__tavola.S.visao.fichas).some((f) => f.nome === 'Lira' && f.atributos.des === 17 && f.resumo));
  assert.equal(await ana.textContent('[aria-label="Rolar Destreza"]'), '+3'); await foto(ana, '05-ficha-iphone'); await semLateral(ana);
  await M.waitForFunction(() => Object.values(window.__tavola.S.visao.fichas).some((f) => f.nome === 'Lira' && f.atributos.des === 17));
  assert.ok(await beto.evaluate(() => { const f = Object.values(window.__tavola.S.visao.fichas).find((x) => x.nome === 'Lira'); return f.publica && !f.atributos && !f.inventario; })); ok('ficha editada, o mestre vê, os colegas não');

  // ---- inventário
  await tocar(ana, 'text=Inventário'); await tocar(ana, 'text=Novo item'); await ana.fill('dialog input >> nth=0', 'Adaga'); await ana.fill('dialog input >> nth=1', '3'); await ana.fill('dialog input >> nth=2', '0,5'); await tocar(ana, 'dialog >> text=Salvar');
  await ana.waitForSelector('.item'); await tocar(ana, '[aria-label="Mais um Adaga"]'); await ana.waitForFunction(() => [...document.querySelectorAll('.item')].some((e) => /Adaga/.test(e.textContent) && e.querySelector('.contador span').textContent === '4'));
  await tocar(ana, ana.locator('.item', { hasText: 'Adaga' }).locator('.item-abre')); await tocar(ana, 'text=Entregar a outro personagem'); await ana.selectOption('dialog select', { label: 'Brok' }); await tocar(ana, 'dialog .folha-pe >> text=Entregar');
  await beto.waitForFunction(() => Object.values(window.__tavola.S.visao.fichas).some((f) => f.nome === 'Brok' && f.inventario.some((i) => i.nome === 'Adaga'))); await foto(ana, '06-inventario'); ok('inventário: criar, somar e entregar a outro personagem');

  // ---- chat geral, particular e anexos
  const irChat = async (p, canal) => { if (await p.locator('#abas [data-aba=chat]:not(.ativa)').count()) await tocar(p, '#abas [data-aba=chat]'); await tocar(p, p.locator('.canal', { hasText: canal })); };
  const dizer = async (p, t) => { await p.fill('#texto', t); await tocar(p, '[aria-label=Enviar]'); await p.waitForFunction(() => !document.querySelector('#texto').value); };
  await irChat(ana, 'Mesa toda'); await dizer(ana, 'Boa noite, mesa!'); await Promise.all(J.concat(M).map((p) => p.waitForFunction(() => window.__tavola.S.mensagens.some((m) => m.texto === 'Boa noite, mesa!'))));
  await irChat(ana, 'Mestre'); await dizer(ana, 'Quero roubar o anel SEGREDO77'); await M.waitForFunction(() => window.__tavola.S.mensagens.some((m) => /SEGREDO77/.test(m.texto || '')));
  await irChat(M, 'Ana'); await dizer(M, 'Role furtividade, só você sabe'); await ana.waitForSelector('text=Role furtividade, só você sabe');
  await M.waitForTimeout(500); for (const p of J.slice(1)) assert.ok(!(await p.evaluate(() => JSON.stringify([window.__tavola.S.mensagens, window.__tavola.S.visao]))).match(/SEGREDO77|furtividade, só/), p.nome + ' viu conversa particular');
  assert.ok(!trafego.some((t) => /SEGREDO77|Boa noite/.test(t))); ok('chat geral para todos; o particular só chega a Ana e ao mestre; nada passa aberto pelo servidor');
  const png = await ana.evaluate(() => { const c = document.createElement('canvas'); c.width = 2400; c.height = 1500; const x = c.getContext('2d'); for (let i = 0; i < 60; i++) { x.fillStyle = `hsl(${i * 6} 60% 50%)`; x.fillRect(i * 40, 0, 40, 1500); } return c.toDataURL('image/png').split(',')[1]; });
  await irChat(ana, 'Mesa toda'); await ana.setInputFiles('#anexo', { name: 'mapa da vila.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') }); await foto(ana, '07-anexo'); await dizer(ana, 'Olhem o mapa');
  await Promise.all([M, beto, caio].map(async (p) => { await irChat(p, 'Mesa toda'); await p.waitForSelector('.foto-chat img', { timeout: 30000 }); }));
  await beto.setInputFiles('#anexo', { name: 'regras.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(300000, 7) }); await dizer(beto, ''); await caio.waitForSelector('.arquivo-chat', { timeout: 30000 });
  const [dl] = await Promise.all([caio.waitForEvent('download'), tocar(caio, '.arquivo-chat')]); assert.equal(fs.statSync(await dl.path()).size, 300000); assert.equal(dl.suggestedFilename(), 'regras.pdf'); ok('foto e PDF anexados, abertos e baixados'); await foto(ana, '08-chat-iphone'); await foto(M, '09-chat-ipad');

  // ---- dados
  await tocar(ana, '#rolar'); await ana.waitForSelector('dialog.rolador'); await foto(ana, '10-dados'); await semLateral(ana); await tocar(ana, ana.locator('.bd', { hasText: /^d20/ })); await tocar(ana, ana.locator('.bd', { hasText: /^d6/ })); await tocar(ana, '.monte >> text=Rolar');
  await ana.waitForFunction(() => window.__tavola.S.mensagens.some((m) => m.tipo === 'rolagem')); await ana.waitForTimeout(700); await foto(ana, '11-rolando'); await caio.waitForSelector('.placa', { timeout: 8000 }); await foto(caio, '12-resultado-pc');
  await tocar(ana, '#abas [data-aba=ficha]'); await tocar(ana, '.segmento >> text=/^Ficha$/'); await tocar(ana, '[aria-label="Rolar Destreza"]'); await tocar(ana, ana.locator('dialog.rolador button', { hasText: 'Só o mestre vê' })); await tocar(ana, 'dialog .rolagem.aberta button.forte');
  await M.waitForFunction(() => window.__tavola.S.mensagens.some((m) => m.tipo === 'rolagem' && m.canal !== 'geral')); const priv = await M.evaluate(() => window.__tavola.S.mensagens.filter((m) => m.tipo === 'rolagem').pop()); assert.ok(/Destreza/.test(priv.rotulo) && priv.res.fixo !== 0 && /3/.test(priv.res.expr), JSON.stringify(priv));
  assert.equal(await caio.evaluate(() => window.__tavola.S.mensagens.filter((m) => m.tipo === 'rolagem').length), 1); ok(`dados: todos veem ${1} rolagem; a escondida (${priv.res.expr}) só o mestre`);

  // ---- mapa, combate e turnos
  await M.evaluate(async () => { const S = window.__tavola.S; for (const p of S.visao.mapa.pecas) await S.pedir({ a: 'peca.apagar', id: p.id }); });
  for (const p of [ana, beto]) { await tocar(p, '#abas [data-aba=ficha]'); await tocar(p, 'text=Pôr no mapa'); await p.waitForSelector('#mapa'); }
  await tocar(M, '#abas [data-aba=mestre]'); await foto(M, '13-escudo'); await semLateral(M); await tocar(M, '.f-pedra'); await tocar(M, 'text=Nova peça'); await M.fill('dialog input >> nth=0', 'Goblin'); await M.fill('dialog input[inputmode=numeric]', '3'); await tocar(M, 'dialog .folha-pe button');
  await M.waitForFunction(() => window.__tavola.S.visao.mapa.pecas.length === 5); assert.equal(await ana.evaluate(() => window.__tavola.S.visao.mapa.pecas.length), 2); ok('goblins escondidos não chegam aos jogadores');
  const casa = (p, x, y) => p.evaluate(([x, y]) => { const m = window.__tavola.mapa, r = document.querySelector('#mapa').getBoundingClientRect(); return [r.left + m.ox + (x + 0.5) * 40 * m.esc, r.top + m.oy + (y + 0.5) * 40 * m.esc]; }, [x, y]);
  const arrastar = async (p, id, dx) => { const q = await p.evaluate((i) => window.__tavola.S.visao.mapa.pecas.find((k) => k.id === i), id), a = await casa(p, q.x, q.y), b = await casa(p, q.x + dx, q.y); await p.mouse.move(...a); await p.mouse.down(); await p.mouse.move((a[0] + b[0]) / 2, a[1]); await p.mouse.move(...b); await p.mouse.up(); return q; };
  await tocar(ana, '#abas [data-aba=mesa]'); const minha = await ana.evaluate(() => window.__tavola.S.visao.mapa.pecas.find((p) => p.dono === window.__tavola.S.quem).id), q0 = await arrastar(ana, minha, -2);
  await M.waitForFunction(([i, x]) => window.__tavola.S.visao.mapa.pecas.find((p) => p.id === i).x === x, [minha, q0.x - 2]); const alheia = await arrastar(beto, minha, -1).catch(() => null); await beto.waitForTimeout(400); assert.equal(await M.evaluate((i) => window.__tavola.S.visao.mapa.pecas.find((p) => p.id === i).x, minha), q0.x - 2); ok('cada um move só a própria peça');
  await tocar(M, '#abas [data-aba=mestre]'); await tocar(M, 'text=Começar combate'); for (const p of [ana, beto]) { await tocar(p, '#abas [data-aba=mesa]'); await tocar(p, p.locator('.vez button')); if (await p.locator('dialog >> text=Rolar iniciativa').count()) await tocar(p, 'dialog >> text=Rolar iniciativa'); }
  await M.waitForFunction(() => window.__tavola.S.visao.turnos.ordem.length === 2); await tocar(M, '[aria-label="Próximo turno"]');
  const vezDe = () => M.evaluate(() => { const t = window.__tavola.S.visao.turnos; return t.ordem.find((o) => o.id === t.vez).nome; });
  const antes = await vezDe(), quem = antes === 'Lira' ? ana : beto; await tocar(quem, '.vez >> text=Passar a vez'); await foto(quem, '14-passar'); await tocar(quem, 'dialog .folha-pe >> text=Passar a vez');
  await M.waitForFunction((a) => { const t = window.__tavola.S.visao.turnos; return t.ordem.find((o) => o.id === t.vez).nome !== a; }, antes); ok(`turnos: ${antes} passou a vez para ${await vezDe()}`); await ana.waitForTimeout(3300); await foto(ana, '15-combate-iphone'); await foto(M, '16-combate-ipad'); await foto(caio, '17-combate-pc'); await semLateral(ana);

  // ---- névoa
  await tocar(M, '#abas [data-aba=mestre]'); await tocar(M, 'text=Névoa: jogadores só veem'); await ana.waitForFunction(() => window.__tavola.S.visao.mapa.nevoa); await foto(ana, '18-nevoa'); assert.ok(await caio.evaluate(() => !window.__tavola.S.visao.mapa.pecas.some((p) => p.nome === 'Goblin 1'))); ok('névoa ligada');

  // ---- som
  await tocar(M, '#abas [data-aba=som]'); await M.fill('[aria-label="Link do YouTube"]', 'https://youtu.be/dQw4w9WgXcQ?t=3'); await tocar(M, '#somCorpo .livre button'); await ana.waitForFunction(() => window.__tavola.S.visao.audio.video === 'dQw4w9WgXcQ'); await tocar(M, 'text=Trovão'); await foto(M, '19-som'); await semLateral(M); ok('trilha do YouTube e efeito chegam à mesa (o vídeo em si não abre neste teste, sem internet)');

  // ---- cair e voltar, agora com dois dos três servidores fora do ar
  cortar(2);
  await ana.reload(); await ana.fill('#seuNome', 'Ana'); if (!(await ana.inputValue('#codigo'))) await ana.fill('#codigo', cod); await tocar(ana, 'text=Sentar à mesa'); await ana.waitForFunction(() => window.__tavola.S && window.__tavola.S.visao && Object.values(window.__tavola.S.visao.fichas).some((f) => f.nome === 'Lira' && f.dono === window.__tavola.S.quem), null, { timeout: 40000 });
  await ana.waitForFunction(() => window.__tavola.S.mensagens.some((m) => /SEGREDO77/.test(m.texto || ''))); ok('Ana recarregou e voltou para a própria ficha e conversas');
  await M.waitForTimeout(1200); await M.reload(); await tocar(M, '.linha-abre'); await M.waitForFunction(() => window.__tavola.S && window.__tavola.S.visao); assert.equal(await M.evaluate(() => Object.keys(window.__tavola.S.visao.fichas).length), 3);
  await M.waitForFunction(() => window.__tavola.S.visao.mesa.jogadores.filter((j) => j.online).length === 6, null, { timeout: 60000 }); await irChat(beto, 'Mesa toda'); await dizer(beto, 'Voltamos?'); await M.waitForFunction(() => window.__tavola.S.mensagens.some((m) => m.texto === 'Voltamos?')); ok('o mestre recarregou, a mesa voltou inteira e os seis se reconectaram sozinhos');
  await foto(M, '20-volta');
  assert.deepEqual(erros, []); ok('nenhum erro de página nos sete aparelhos');
  await Promise.all([W.close(), C.close()]); console.log(`${passos.length} etapas passaram`); process.exit(0);
})().catch((e) => { console.error('\nFALHOU depois de: ' + passos[passos.length - 1] + '\n', e); process.exit(1); });
