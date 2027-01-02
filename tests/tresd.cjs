// A mesa em 3D com navegador de verdade: toques, câmera, névoa, dano, queda, monstros, lugares, e a volta para o 2D quando a placa de vídeo cai.
// SO=iphone|ipad|pc escolhe o aparelho. iPhone e iPad usam o motor do Safari.
const { chromium, webkit, devices } = require('playwright'), assert = require('assert'), fs = require('fs'), { montar, tocar } = require('./apoio.cjs');
const FOTOS = process.env.FOTOS; let n = 0; const ok = (t) => { n++; console.log('ok', t); };
const foto = async (p, nome) => { if (FOTOS) { fs.mkdirSync(FOTOS, { recursive: true }); await p.screenshot({ path: `${FOTOS}/${nome}.png` }); } };
const APARELHOS = { iphone: [webkit, { ...devices['iPhone 13'] }], ipad: [webkit, { ...devices['iPad (gen 7)'] }], pc: [chromium, { viewport: { width: 1180, height: 820 } }] };
(async () => {
  const so = process.env.SO || 'pc', [motor, tela] = APARELHOS[so], { abrir, erros } = await montar('&mapa=3d');
  const nav = await motor.launch(motor === chromium ? { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } : {});
  const M = await abrir('mestre', nav, tela); M.toque = !!tela.hasTouch; const pedir = (a) => M.evaluate((a) => window.__tavola.S.pedir(a), a), v3 = (f, a) => M.evaluate(([f, a]) => new Function('v', 'mapa', 'a', 'return ' + f)(window.__tavola.mapa.v3, window.__tavola.mapa, a), [f, a]);
  await M.fill('#seuNome', 'Mestre'); await tocar(M, 'text=Abrir uma mesa como mestre'); await tocar(M, 'dialog >> text=Abrir a mesa'); await M.waitForSelector('dialog[open] >> text=Chame os jogadores'); await M.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
  await M.waitForFunction(() => window.__tavola.mapa.v3?.pronta || window.__tavola.mapa.falhou3D, null, { timeout: 45000 }); assert.ok(await v3('!!v'), 'o 3D precisa abrir'); ok('a mesa abre em 3D');
  await M.evaluate(() => { window.__tavola.mapa.v3.ritmo = () => {}; }); // aqui a placa de vídeo é de mentira: sem cortes de qualidade no meio do teste
  assert.equal(await v3('v.chLugar'), 'masmorra,30,30'); ok('o lugar começa pelo visual do sistema');

  const B = (c) => M.evaluate((c) => window.Boneco.padrao(c), c);
  await pedir({ a: 'ficha.nova', nome: 'Heroína', boneco: await B('guerreiro') }); const fid = await M.evaluate(() => Object.values(window.__tavola.S.visao.fichas)[0].id); await pedir({ a: 'peca.nova', fid, x: 14, y: 15, cor: '#a93226' }); await pedir({ a: 'peca.nova', nome: 'Lobo', x: 16, y: 13, cor: '#4a4f57', boneco: { criatura: 'cao', cor1: '#6b4a32', cor2: '#2b2320' } }); await pedir({ a: 'peca.nova', nome: 'Sem figura', x: 12, y: 13, cor: '#2f56a5' });
  await M.waitForFunction(() => window.__tavola.mapa.v3.seres.size === 3); await v3('(v.ir({x:14.5,y:14.5,dist:22,giro:0,incl:.82},true),v.mirar())'); await M.waitForTimeout(1200); await foto(M, `3d-${so}-1`); ok('personagem, monstro e ficha comum ficam em pé');
  const id = await M.evaluate(() => window.__tavola.S.visao.mapa.pecas.find((p) => p.nome === 'Heroína').id), onde = () => M.evaluate((i) => { const p = window.__tavola.S.visao.mapa.pecas.find((q) => q.id === i); return [p.x, p.y]; }, id);
  const naTela = (x, y, alto = 0.5) => M.evaluate(([x, y, a]) => { const r = document.getElementById('mapa').getBoundingClientRect(), t = window.__tavola.mapa.v3.tela(x + 0.5, y + 0.5, a); return [r.left + t[0], r.top + t[1]]; }, [x, y, alto]);

  // ---- arrastar pelo corpo leva a peça para a casa certa, com a câmera virada também
  const arrasta = (a, b) => M.evaluate(async ([a, b]) => { const c = document.getElementById('mapa'), e = (t, p) => c.dispatchEvent(new PointerEvent(t, { pointerId: 7, pointerType: 'touch', clientX: p[0], clientY: p[1], bubbles: true, cancelable: true, isPrimary: true, button: 0, buttons: 1 })); e('pointerdown', a); for (let i = 1; i <= 6; i++) { await new Promise((s) => setTimeout(s, 30)); e('pointermove', [a[0] + (b[0] - a[0]) * i / 6, a[1] + (b[1] - a[1]) * i / 6]); } e('pointerup', b); }, [a, b]);
  await arrasta(await naTela(14, 15), await naTela(16, 15)); await M.waitForTimeout(500); assert.deepEqual(await onde(), [16, 15]); ok('arrastar com o dedo move duas casas');
  const chegou = () => M.waitForFunction(() => [...window.__tavola.mapa.v3.seres.values()].every((s) => Math.hypot(s.x - s.p.x, s.y - s.p.y) < 0.05)); await chegou(); // o toque vale onde a figura está sendo vista, e ela ainda pode estar andando
  await v3('(v.ir({giro:1.2},true),v.mirar())'); await M.waitForTimeout(250); await arrasta(await naTela(16, 15), await naTela(15, 17)); await M.waitForTimeout(500); assert.deepEqual(await onde(), [15, 17]); ok('com a câmera virada também');

  // ---- câmera: arrastar o chão, pinça e giro com dois dedos, botões
  await v3('(v.ir({x:15,y:15,dist:24,giro:0,incl:.82},true),v.mirar())'); await M.waitForTimeout(200); const c0 = await v3('({...v.vai})'); const m = await M.evaluate(() => { const r = document.getElementById('mapa').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height * 0.75]; });
  await arrasta([m[0], m[1]], [m[0] - 60, m[1] - 40]); const c1 = await v3('({...v.vai})'); assert.ok(c1.x > c0.x && c1.y > c0.y, 'o chão segue o dedo'); ok('arrastar o chão leva a câmera');
  await M.evaluate(async ([x, y]) => { const c = document.getElementById('mapa'), e = (t, id, px, py) => c.dispatchEvent(new PointerEvent(t, { pointerId: id, pointerType: 'touch', clientX: px, clientY: py, bubbles: true, cancelable: true, button: 0, buttons: 1 })); e('pointerdown', 1, x - 40, y); e('pointerdown', 2, x + 40, y); for (let i = 1; i <= 8; i++) { const a = i * 0.07, d = 40 + i * 4; e('pointermove', 1, x - Math.cos(a) * d, y - Math.sin(a) * d); e('pointermove', 2, x + Math.cos(a) * d, y + Math.sin(a) * d); await new Promise((s) => setTimeout(s, 20)); } e('pointerup', 1, x, y); e('pointerup', 2, x, y); }, m);
  const c2 = await v3('({...v.vai})'); assert.ok(c2.dist < c1.dist * 0.75, `pinça aproxima (${c1.dist} → ${c2.dist})`); assert.ok(Math.abs(c2.giro - c1.giro) > 0.25, 'torcer os dedos gira'); ok('dois dedos aproximam e giram');
  await tocar(M, '[aria-label="Girar a mesa"]'); assert.ok(Math.abs(await v3('v.vai.giro') - c2.giro) > 0.2); await tocar(M, '[aria-label="Ver de cima ou de lado"]'); assert.ok(await v3('v.deCima()')); await M.waitForTimeout(1500); await foto(M, `3d-${so}-2-cima`); await tocar(M, '[aria-label="Ver de cima ou de lado"]'); assert.ok(!(await v3('v.deCima()'))); await tocar(M, '[aria-label="Ver o mapa inteiro"]'); await M.waitForTimeout(1500); await foto(M, `3d-${so}-3-inteiro`);
  await M.waitForFunction(() => { const v = window.__tavola.mapa.v3; return ['x', 'y', 'dist', 'giro', 'incl'].every((k) => Math.abs(v.alvo[k] - v.vai[k]) < 0.01); });
  const cantos = await v3('[[0,0],[30,0],[0,30],[30,30]].map(([x,y])=>v.tela(x,y)).every(([x,y])=>x>-8&&y>-8&&x<v.w+8&&y<v.h+8)'); assert.ok(cantos, 'o mapa inteiro cabe na tela'); ok('girar, ver de cima e ver tudo');

  // ---- palma na tela: com três dedos nada anda, nem a peça que estava sob o primeiro
  await chegou(); const antes3 = await onde(), ponta = await naTela(antes3[0], antes3[1]); await v3('(v.ir({x:15,y:16,dist:20,giro:0,incl:.82},true),v.mirar())'); await M.evaluate(async ([x, y]) => { const c = document.getElementById('mapa'), e = (t, id, dx) => c.dispatchEvent(new PointerEvent(t, { pointerId: id, pointerType: 'touch', clientX: x + dx, clientY: y, bubbles: true, cancelable: true, button: 0, buttons: 1 })); e('pointerdown', 31, 0); e('pointerdown', 32, 20); e('pointerdown', 33, 40); e('pointerup', 32, 20); e('pointerup', 33, 40); for (let i = 0; i < 6; i++) e('pointermove', 31, i * 20); e('pointerup', 31, 120); }, ponta); assert.deepEqual(await onde(), antes3); assert.equal(await M.evaluate(() => window.__tavola.mapa.demais), false); ok('terceiro dedo não move peça');

  // ---- dano, queda e cura
  await v3('(v.ir({x:15,y:16,dist:20,giro:0,incl:.82},true),v.mirar())'); const vida = (v) => pedir({ a: 'ficha.campo', fid, campo: ['recursos', pv, 'v'], valor: v }), pv = await M.evaluate((i) => Object.keys(window.__tavola.S.visao.fichas[i].recursos)[0], fid); await pedir({ a: 'ficha.campo', fid, campo: ['recursos', pv, 'max'], valor: 10 }); await vida(10); await M.waitForTimeout(300); await v3('v.numeros.length=0'); const ser = (f) => v3(`((s)=>${f})(v.seres.get(a))`, id); await vida(6); await M.waitForFunction(() => window.__tavola.mapa.v3.numeros.length > 0); assert.equal(await ser('s.faz'), 'apanha'); await M.waitForTimeout(250); await foto(M, `3d-${so}-4-dano`);
  await vida(0); await M.waitForTimeout(300); assert.equal(await ser('s.caido'), true); await M.waitForTimeout(1500); await foto(M, `3d-${so}-5-caiu`); await vida(5); await M.waitForTimeout(300); assert.equal(await ser('s.caido'), false); ok('dano mostra número, zero derruba, cura levanta');

  // ---- névoa
  await pedir({ a: 'mapa.config', nevoa: true }); await M.waitForTimeout(600); assert.equal(await v3('v.vendo.every((q)=>q===1)'), true); await foto(M, `3d-${so}-6-nevoa`); await pedir({ a: 'mapa.config', nevoa: false }); ok('névoa cobre o cenário');

  // ---- todos os lugares e luzes, pelo painel do mestre
  await tocar(M, '#abas [data-aba=mestre]'); await M.locator('.lugares3d').scrollIntoViewIfNeeded(); await M.waitForTimeout(500); await foto(M, `3d-${so}-7-painel`); assert.equal(await M.locator('.lugar').count(), 6);
  for (const [nome, lugar] of [['Taverna', 'taverna'], ['Cemitério', 'cemiterio'], ['Clareira na floresta', 'floresta'], ['Casarão de 1920', 'casarao'], ['Hospital abandonado', 'hospital']]) { await tocar(M, '#abas [data-aba=mestre]'); await tocar(M, `.lugar:has-text("${nome}")`); await M.waitForFunction((l) => window.__tavola.mapa.v3?.chLugar === l + ',30,30', lugar); await M.waitForTimeout(700); await foto(M, `3d-${so}-8-${lugar}`); }
  await pedir({ a: 'mapa.config', luz: 'dia' }); assert.equal(await v3('v.hora'), 'dia'); assert.equal(await M.evaluate(() => window.__tavola.S.pedir({ a: 'mapa.config', cenario: '__proto__' }).catch(() => 'nao')).then((r) => r === 'nao' || !r), true); ok('os lugares e a luz trocam pelo painel');
  assert.equal(await M.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'sem rolagem lateral');

  // ---- desligar e ligar; e a queda da placa de vídeo não para o jogo
  await tocar(M, '#abas [data-aba=mestre]'); const marca = M.locator('label.marca:has-text("Mesa em 3D")'); await marca.scrollIntoViewIfNeeded(); await tocar(M, marca); await M.waitForFunction(() => !window.__tavola.mapa.v3); if (await M.locator('#abas [data-aba=mesa]').isVisible()) await tocar(M, '#abas [data-aba=mesa]'); await M.waitForTimeout(500); await foto(M, `3d-${so}-9-2d`); assert.equal(await M.locator('.mundo').count(), 0);
  await tocar(M, '#abas [data-aba=mestre]'); await tocar(M, M.locator('label.marca:has-text("Mesa em 3D")')); await M.waitForFunction(() => window.__tavola.mapa.v3?.pronta); ok('o mestre liga e desliga o 3D');
  await v3('v.r.forceContextLoss()'); await M.waitForFunction(() => !window.__tavola.mapa.v3 && window.__tavola.mapa.falhou3D); await pedir({ a: 'peca.editar', id, nome: 'Ainda aqui' }); assert.equal(await M.evaluate((i) => window.__tavola.mapa.m.pecas.find((p) => p.id === i).nome, id), 'Ainda aqui'); ok('placa de vídeo caiu: segue em 2D sem perder nada');
  await tocar(M, '#abas [data-aba=mestre]'); await tocar(M, M.locator('label.marca:has-text("Mesa em 3D")')); await M.waitForFunction(() => window.__tavola.mapa.v3?.pronta && !window.__tavola.mapa.falhou3D, null, { timeout: 20000 }); ok('depois da queda dá para abrir o 3D de novo');
  await v3('(v.dados=()=>{throw new Error("quebrou de propósito")})'); await pedir({ a: 'peca.editar', id, nome: 'Segue o jogo' }); await M.waitForFunction(() => !window.__tavola.mapa.v3); ok('erro no 3D cai para o 2D');
  assert.deepEqual(erros, []); console.log(`3d ${so}: ${n} situações passaram`); process.exit(0);
})().catch((e) => { console.error('FALHOU', e); process.exit(1); });
