// Cada sistema de RPG na tela do iPhone: ficha, atributo, perícia, iniciativa e todas as rolagens. E os acertos da revisão de código.
// SO=dnd5e,acertos roda só essas partes. Uso: AEDES=/pasta/com/node_modules node tests/telas.cjs [--fotos pasta]
const path = require('path'), assert = require('assert');
const { webkit, devices } = require('playwright');
const { montar, tocar } = require('./apoio.cjs');
const Sistemas = require('../js/sistemas.js');
const fotos = process.argv.includes('--fotos') ? process.argv[process.argv.indexOf('--fotos') + 1] : null;

(async () => {
  const { abrir, erros } = await montar('&direta=0'), W = await webkit.launch(), problemas = [];
  const inteira = async (p, onde) => { const r = await p.evaluate(() => ({ l: document.documentElement.scrollWidth - innerWidth, v: (document.body.innerText.match(/.{0,30}\b(null|undefined|NaN)\b.{0,30}/) || [])[0], fora: [...document.querySelectorAll('dialog[open] *, .painel.aberto *')].filter((e) => { const b = e.getBoundingClientRect(); return b.width && b.right > innerWidth + 1 && !e.closest('#canais, .meus, .segmento, svg'); }).slice(0, 2).map((e) => e.className + ':' + e.textContent.slice(0, 30)) })); if (r.l > 0 || r.v || r.fora.length) problemas.push(`${onde}: ${JSON.stringify(r)}`); };
  const mestre = async (sid) => { const p = await abrir(sid, W, devices['iPhone 13']); p.toque = true; await p.fill('#seuNome', 'Mestre'); await tocar(p, 'text=Abrir uma mesa como mestre'); await p.selectOption('dialog select', sid); await tocar(p, 'dialog >> text=Abrir a mesa'); await p.waitForSelector('.codigo'); await tocar(p, 'dialog [aria-label=Fechar]'); return p; };
  const n = (p) => p.evaluate(() => window.__tavola.S.mensagens.filter((m) => m.tipo === 'rolagem').length);
  const rolou = (p, q) => p.waitForFunction((q) => window.__tavola.S.mensagens.filter((m) => m.tipo === 'rolagem').length > q, q);

  const umSistema = async (sid) => {
    const s = Sistemas.obter(sid), p = await mestre(sid);
    await tocar(p, '#abas [data-aba=ficha]'); await tocar(p, 'text=Nova ficha'); await p.fill('dialog input', 'Teste'); await inteira(p, sid + ' classes'); await tocar(p, 'dialog >> text=Montar visual'); await inteira(p, sid + ' visual'); await tocar(p, 'dialog >> text=Continuar'); await inteira(p, sid + ' atributos'); if ((Sistemas.criacao(sid) || {}).sorteio) { await tocar(p, 'dialog .botoes button >> text=Sortear'); await p.waitForSelector('.recado >> text=Atributos sorteados'); } await tocar(p, 'dialog >> text=Criar ficha'); await p.waitForSelector('.ficha-nome'); await inteira(p, sid + ' ficha');
    if (fotos) await p.screenshot({ path: path.join(fotos, 'sis-' + sid + '.png'), fullPage: false });
    for (const [tipo, l] of [['atributo', s.ficha.atributos], ['pericia', s.ficha.pericias]]) {
      if (!l.length) continue; const x = l[0], q = await n(p);
      await tocar(p, tipo === 'atributo' ? p.locator('.mod').first() : p.locator('.pericia button').first());
      if (s.somaPericia) { await p.waitForSelector('dialog .chips, dialog .campo'); await inteira(p, sid + ' soma'); if (tipo === 'pericia') await tocar(p, p.locator('dialog .chip').first()); else await tocar(p, 'dialog >> text=Só o atributo'); }
      await p.waitForSelector('.rolagem.aberta'); await inteira(p, `${sid} ${tipo}`); assert.ok((await p.textContent('.rolagem.aberta b')).startsWith(x.nome), sid); await tocar(p, '.rolagem.aberta button.forte'); await rolou(p, q);
    }
    for (const r of s.rolagens) { const q = await n(p); await tocar(p, '#rolar'); await tocar(p, p.locator('.rol-topo', { has: p.locator('b', { hasText: new RegExp('^' + r.nome.replace(/[()]/g, '\\$&') + '$') }) })); if (r.vars.length) { await inteira(p, `${sid} ${r.id}`); await tocar(p, '.rolagem.aberta button.forte'); } await rolou(p, q); }
    await p.evaluate(() => window.__tavola.S.pedir({ a: 'turno.abrir' })); await tocar(p, '#abas [data-aba=ficha]'); await tocar(p, 'text=Rolar iniciativa'); await p.waitForTimeout(150); if (await p.locator('dialog[open]').count()) { await inteira(p, sid + ' iniciativa'); await tocar(p, 'dialog .folha-pe button'); } await p.waitForFunction(() => window.__tavola.S.visao.turnos.ordem.length === 1);
    await tocar(p, '#abas [data-aba=chat]'); await inteira(p, sid + ' chat'); await tocar(p, '#abas [data-aba=mestre]'); await inteira(p, sid + ' escudo'); await p.context().close(); process.stdout.write(sid + ' ');
  };

  const acertos = async () => {
    const M = await mestre('dnd5e'), cod = await M.evaluate(() => window.__tavola.S.mesa.e.codigo), A = await abrir('Ana', W, devices['iPhone 13'], '#' + cod); A.toque = true;
    await A.fill('#seuNome', 'Ana'); await tocar(A, 'text=Sentar à mesa'); await A.waitForFunction(() => window.__tavola.S && window.__tavola.S.visao); await tocar(A, '#abas [data-aba=ficha]'); await tocar(A, 'text=Criar personagem'); await A.fill('dialog input', 'Lira'); await tocar(A, 'dialog >> text=Criar já'); await A.waitForFunction(() => window.__tavola.S.visao.mapa.pecas.length === 1); await tocar(A, '#abas [data-aba=ficha]'); await A.waitForSelector('.ficha-nome');
    const pv = () => M.evaluate(() => Object.values(window.__tavola.S.visao.fichas)[0].recursos.pv.v);
    for (let i = 0; i < 4; i++) await tocar(A, '[aria-label="Diminuir Pontos de vida"]'); await M.waitForFunction(() => Object.values(window.__tavola.S.visao.fichas)[0].recursos.pv.v === 6); assert.equal(await pv(), 6); console.log('\nok  quatro toques rápidos tiram quatro pontos');
    // sem contato: o que foi escrito não se perde
    await A.evaluate(() => { const r = window.__tavola.S.rede; r.vivoDeVerdade = r.vivo; r.vivo = () => false; }); await tocar(A, '.segmento >> text=Notas'); await A.fill('.notas', 'dez minutos de anotações'); await tocar(A, '.segmento >> text=Notas'); await M.evaluate(() => window.__tavola.S.pedir({ a: 'mesa.config', nome: 'Outra' })); await A.waitForTimeout(700); assert.equal(await A.inputValue('.notas'), 'dez minutos de anotações');
    await A.evaluate(() => { const r = window.__tavola.S.rede; r.vivo = r.vivoDeVerdade; }); await M.evaluate(() => window.__tavola.S.pedir({ a: 'mesa.config', nome: 'Mais uma' })); await M.waitForFunction(() => Object.values(window.__tavola.S.visao.fichas)[0].notas === 'dez minutos de anotações'); console.log('ok  escrita feita sem contato chega quando o mestre volta');
    // uma edição antiga que falha tarde não passa por cima da nova
    await A.evaluate(() => { const S = window.__tavola.S, p = S.pedir.bind(S); let n = 0; S.pedir = (a) => (a.a === 'ficha.campo' && !n++ ? new Promise((_, e) => setTimeout(() => e(new Error('O mestre não respondeu.')), 700)) : p(a)); });
    await A.fill('.notas', 'versão velha'); await A.locator('.notas').blur(); await A.fill('.notas', 'versão nova'); await A.locator('.notas').blur(); await A.waitForTimeout(5200);
    assert.equal(await M.evaluate(() => Object.values(window.__tavola.S.visao.fichas)[0].notas), 'versão nova'); console.log('ok  edição antiga que falha não apaga a nova');
    // sem contato: a ficha continua navegável, mostra o que foi escrito e o botão de somar volta ao valor da mesa
    await A.evaluate(() => { const r = window.__tavola.S.rede; r.vivo = () => false; }); await A.fill('.notas', 'fora do ar'); await A.locator('.notas').blur(); await tocar(A, '.segmento >> text=Inventário'); await A.waitForSelector('.inv-topo'); await tocar(A, '.segmento >> text=Ficha'); await tocar(A, '[aria-label="Diminuir Pontos de vida"]'); await A.waitForFunction(() => document.querySelector('input[aria-label="Pontos de vida"]').value === '6'); await tocar(A, '.segmento >> text=Notas'); assert.equal(await A.inputValue('.notas'), 'fora do ar');
    await A.evaluate(() => { const r = window.__tavola.S.rede; r.vivo = r.vivoDeVerdade; }); await M.waitForFunction(() => Object.values(window.__tavola.S.visao.fichas)[0].notas === 'fora do ar'); console.log('ok  sem contato a ficha não trava e a edição segue sozinha depois');
    await tocar(A, '.segmento >> text=Ficha'); for (let i = 0; i < 6; i++) await tocar(A, '[aria-label="Aumentar Pontos de vida"]'); assert.equal(await A.inputValue('input[aria-label="Pontos de vida"]'), '10'); await M.waitForFunction(() => Object.values(window.__tavola.S.visao.fichas)[0].recursos.pv.v === 10);
    // quem recarrega não revê o histórico inteiro como dados na mesa
    await M.evaluate(async () => { for (let i = 0; i < 9; i++) { await window.__tavola.S.pedir({ a: 'chat', canal: 'geral', texto: 'histórico ' + i }); await window.__tavola.S.pedir({ a: 'rolar', formula: '1d20', canal: 'geral' }); } }); await A.waitForTimeout(500); await A.reload(); await A.fill('#seuNome', 'Ana'); await tocar(A, 'text=Sentar à mesa'); await A.waitForFunction(() => window.__tavola.S && window.__tavola.S.visao && window.__tavola.S.mensagens.length > 17, null, { timeout: 25000 });
    let vistos = 0; for (let i = 0; i < 12; i++) { vistos += await A.evaluate(() => document.querySelectorAll('#placar .placa').length + [...document.querySelectorAll('#recados > *')].filter((e) => /histórico/.test(e.textContent)).length); await A.waitForTimeout(150); } assert.equal(vistos, 0); console.log('ok  recarregar não repete o histórico na mesa');
    // texto digitado durante o envio
    await tocar(A, '#abas [data-aba=chat]'); await A.fill('#texto', 'primeira'); await tocar(A, '[aria-label=Enviar]'); await A.fill('#texto', 'segunda'); await A.waitForSelector('.fala >> text=primeira'); assert.equal(await A.inputValue('#texto'), 'segunda'); console.log('ok  o que se digita durante o envio fica na caixa');
    // segunda aba do mesmo jogador
    const B = await A.context().newPage(); B.setDefaultTimeout(15000); await B.goto(A.url().split('#')[0] + '#' + cod); await B.fill('#seuNome', 'Ana'); await tocar({ ...B, toque: true, locator: (x) => B.locator(x) }, 'text=Sentar à mesa'); await B.waitForFunction(() => window.__tavola.S && window.__tavola.S.visao, null, { timeout: 25000 }); await A.waitForSelector('.aviso-capa'); assert.equal(await M.evaluate(() => window.__tavola.S.visao.mesa.jogadores.length), 1); console.log('ok  a segunda aba assume o lugar e a primeira avisa');
    // cópia antiga não apaga a mesa atual sem perguntar
    const copia = await M.evaluate(() => window.__tavola.S.copia()); await M.evaluate(() => window.__tavola.S.pedir({ a: 'mesa.config', notas: 'SESSAO NOVA' })); await M.waitForTimeout(500); await M.reload(); await M.setInputFiles('.copia input', { name: 'c.json', mimeType: 'application/json', buffer: Buffer.from(copia) }); await M.waitForSelector('dialog >> text=Trocar a mesa guardada?'); await inteira(M, 'trocar cópia'); await tocar(M, 'dialog >> text=Ficar com a daqui'); await tocar(M, '.linha-abre'); await M.waitForFunction(() => window.__tavola.S && window.__tavola.S.visao && window.__tavola.S.visao.notas === 'SESSAO NOVA'); console.log('ok  abrir cópia antiga pergunta antes de trocar');
  };

  const so = process.env.SO ? process.env.SO.split(',') : Sistemas.lista.map((s) => s.id), fila = so.filter((x) => x !== 'acertos');
  const operario = async () => { while (fila.length) { const sid = fila.shift(); try { await umSistema(sid); } catch (e) { problemas.push(`${sid}: ${e.message.split('\n').slice(0, 4).join(' | ')}`); } } };
  await Promise.all([operario(), operario(), operario(), operario(), process.env.SO && !so.includes('acertos') ? null : acertos().catch((e) => problemas.push('acertos: ' + e.stack.split('\n').slice(0, 6).join(' | ')))]);
  console.log(); for (const x of [...problemas, ...erros]) console.log('PROBLEMA ' + x); console.log(problemas.length + erros.length ? 'com problemas' : `${so.length} sistemas passaram`); await W.close(); process.exit(problemas.length + erros.length ? 1 : 0);
})();
