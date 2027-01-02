// Os lugares prontos e os monstros em 3D, sem navegador: medidas certas, nada fora da mesa, nenhum número quebrado, e as peças citadas existem de verdade.
const assert = require('assert'), fs = require('fs'), path = require('path'), zlib = require('zlib');
const Cenarios = require('../js/cenarios.js'), { FIGURAS } = require('../js/criaturas.js'); require('../js/pecas3d.js'); require('../js/bichos3d.js'); const { CENA } = globalThis.Pecas3D, { FEITOS, PARECIDOS, junta } = globalThis.Bichos3D; let n = 0; const ok = () => n++;
const cru = zlib.gunzipSync(fs.readFileSync(path.join(__dirname, '../arte/3d/cenario.mesa'))), texto = cru.toString('latin1');
for (const id of Cenarios.IDS) for (const [c, l] of [[30, 30], [40, 24], [12, 12], [60, 60]]) {
  const m = Cenarios.montar(id, c, l); assert.ok(!/null|NaN/.test(JSON.stringify({ l: m.luzes, m: m.muros, o: m.objetos.map((o) => [o.x, o.y, o.g, o.s, o.alto]) })), `${id} ${c}x${l}`);
  for (const o of m.objetos) { assert.ok(o.x >= -1 && o.y >= -1 && o.x <= c + 1 && o.y <= l + 1, `${id}: ${o.n} fora da mesa`); const nome = o.n.startsWith('v_') ? 'c_' + o.n.slice(2) : o.n; assert.ok(CENA[o.n] || o.n.startsWith('x_') || texto.includes(`"${nome}"`), `${id}: falta a peça ${o.n}`); }
  ok();
}
const boa = (f) => 'bceak'.includes(f[0]) && /^(#[0-9a-f]{6}|c1|c2)$/.test(f[1]) && f.slice(2, 5).every(Number.isFinite) && f[5].every(Number.isFinite);
for (const id of Object.keys(FIGURAS)) { const p = PARECIDOS[id]; assert.ok(p || FEITOS[id], `falta ${id} em 3D`); const l = p ? ['cabeca', 'mao', 'peito'].flatMap((q) => (p[q] ? junta(p[q]()) : [])) : FEITOS[id]().formas.map(([, f]) => f); assert.ok(l.length > 3 && l.every(boa), id); if (!p) assert.ok(FEITOS[id]().ossos.length < 64, `${id}: ossos demais`); ok(); }
// Nada flutua: todo objeto com altura que não é de parede nem de teto tem um móvel embaixo.
const malhas = JSON.parse(cru.subarray(4, 4 + cru.readUInt32LE(0)).toString()).malhas, parede = /torch_mounted|banner|picture|arandela|s_luz|s_foco|shelves|s_cano|s_saida|extintor|sword|shelf|x_/;
const meia = (nome) => { const q = malhas[nome]; return q ? [0, 2].map((i) => Math.max(Math.abs(q.min[i]), Math.abs(q.min[i] + q.tam[i])) / 2) : /tapete/.test(nome) ? [0, 0] : [0.7, 0.45]; };
for (const id of Cenarios.IDS) { const l = Cenarios.montar(id).objetos; for (const a of l) if (a.alto > 0 && !parede.test(a.n)) assert.ok(l.some((b) => { if (b.alto) return false; const [w, h] = meia(b.n), r = b.g * Math.PI / 180, x = a.x - b.x, y = a.y - b.y; return Math.abs(x * Math.cos(r) - y * Math.sin(r)) <= w * b.s && Math.abs(x * Math.sin(r) + y * Math.cos(r)) <= h * b.s; }), `${id}: ${a.n} ${a.x} ${a.y} está no ar`); ok(); }
// Mesa antiga com jogo em andamento não ganha paredes; mesa nova ganha o lugar da época.
const { Mesa, novoEstado } = require('../js/mesa.js'); const abre = (muda) => { const e = novoEstado({ nome: 'a', mestre: 'b', sistemaId: 'dnd5e', codigo: 'x', fundo: 'pergaminho' }); muda(e.mapa); return new Mesa(e).e.mapa.cenario; };
assert.equal(abre((m) => { delete m.cenario; m.fundo = 'grama'; }), 'liso'); assert.equal(abre((m) => { delete m.cenario; }), ''); assert.equal(Cenarios.de({ cols: 12, lins: 12, cenario: '' }, 'fantasia'), 'liso'); assert.equal(Cenarios.de({ cols: 30, lins: 30, cenario: '' }, 'fantasia'), 'masmorra'); ok();
console.log(`cenários: ${n} situações passaram`);
