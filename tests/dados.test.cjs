'use strict';
const assert = require('node:assert/strict');
const Dados = require('../js/dados.js');

let feitos = 0;
function teste(nome, fn) {
  try { fn(); feitos++; } catch (e) { console.error('FALHOU: ' + nome); throw e; }
}
// Gerador que devolve as faces pedidas, na ordem: [[face, lados], ...]
function faces() {
  const fila = Array.from(arguments);
  return function () {
    assert.ok(fila.length, 'a fórmula pediu mais dados do que o teste previu');
    const par = fila.shift();
    return (par[0] - 0.5) / par[1];
  };
}
const de = (lados, vs) => faces.apply(null, vs.map((v) => [v, lados]));
const rola = (formula, rng, vars, especiais) => Dados.rolar(formula, { rng, vars, especiais });
const vs = (r, g) => r.grupos[g || 0].dados.map((d) => d.v);
const mantidos = (r, g) => r.grupos[g || 0].dados.filter((d) => d.mantido).map((d) => d.v);
function semente(n) {
  return function () {
    n = (n + 0x6D2B79F5) | 0;
    let t = Math.imul(n ^ (n >>> 15), 1 | n);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

teste('soma, fixo e forma do resultado', () => {
  const r = rola('2d6+3', de(6, [2, 5]));
  assert.equal(r.total, 10);
  assert.equal(r.fixo, 3);
  assert.equal(r.tipo, 'soma');
  assert.equal(r.formula, '2d6+3');
  assert.equal(r.expr, '2d6 + 3');
  assert.equal(r.simbolos, null);
  assert.equal(r.grupos[0].dado, 'd6');
  assert.equal(r.grupos[0].lados, 6);
  assert.equal(r.grupos[0].papel, null);
  assert.deepEqual(r.grupos[0].dados[0], { v: 2, mantido: true, explodiu: false, sucesso: null, simbolos: null });
  assert.deepEqual(JSON.parse(JSON.stringify(r)), r);
});

teste('variáveis entram na fórmula legível', () => {
  assert.equal(rola('1d20+{mod}', de(20, [10]), { mod: -2 }).expr, '1d20 - 2');
  assert.equal(rola('1d20-{mod}', de(20, [10]), { mod: -2 }).total, 12);
  assert.equal(rola('1d20+{mod}', de(20, [10]), { mod: 0 }).expr, '1d20');
  assert.equal(rola('{n}d{lados}+{mod}', de(8, [3, 4]), { n: 2, lados: 8, mod: '5' }).expr, '2d8 + 5');
  assert.equal(rola('({a}-{b})d6', de(6, [1, 1, 1]), { a: 5, b: 2 }).expr, '3d6');
  assert.deepEqual(Dados.variaveis('({a}-{b})d6+{a}'), ['a', 'b']);
});

teste('fórmula legível pode ser rolada de novo com o mesmo resultado', () => {
  ['4d6kh3+2', 'maior(1d8!,1d6!)-1', '1d100b2', '1d10!o!r+5', '6d10>=6par10f1s9[fome]', '{x}d6kh1z2', '2d6c6:3+{x}', '3d6*5;d66'].forEach((f) => {
    const a = rola(f, semente(7), { x: 0 });
    const b = rola(a.expr, semente(7));
    assert.equal(a.total, b.total, f);
    assert.deepEqual(a.grupos.map((g) => g.dados), b.grupos.map((g) => g.dados), f);
  });
});

teste('contas, precedência e parênteses', () => {
  assert.equal(rola('3d6*5', de(6, [1, 2, 3])).total, 30);
  const r = rola('(2d6+6)*5', de(6, [1, 2]));
  assert.equal(r.total, 45);
  assert.equal(r.fixo, 30);
  assert.equal(rola('2+3*4').total, 14);
  assert.equal(rola('-1d4+10', de(4, [3])).total, 7);
  assert.equal(rola('-1d4+10', de(4, [3])).grupos[0].sinal, -1);
  assert.equal(rola('1d4 \u2212 1', de(4, [3])).total, 2);
});

teste('manter e descartar', () => {
  assert.deepEqual(mantidos(rola('4d6kh3', de(6, [1, 5, 3, 6]))), [5, 3, 6]);
  assert.deepEqual(mantidos(rola('2d20kh', de(20, [4, 17]))), [17]);
  assert.deepEqual(mantidos(rola('2d20kl1', de(20, [4, 17]))), [4]);
  assert.deepEqual(mantidos(rola('4d6dh1', de(6, [1, 5, 3, 6]))), [1, 5, 3]);
  assert.deepEqual(mantidos(rola('4d6dl2', de(6, [1, 5, 3, 6]))), [5, 6]);
  assert.equal(rola('4d6kh3', de(6, [1, 5, 3, 6])).total, 14);
  assert.deepEqual(mantidos(rola('2d6kh1', de(6, [6, 6]))), [6]);
  assert.equal(rola('2d6dl5', de(6, [6, 6])).total, 0);
});

teste('explosão repetida, única e reversa', () => {
  const r = rola('1d6!', de(6, [6, 6, 2]));
  assert.equal(r.total, 14);
  assert.deepEqual(r.grupos[0].dados.map((d) => d.explodiu), [true, true, false]);
  assert.deepEqual(r.grupos[0].dados.map((d) => Boolean(d.extra)), [false, true, true]);
  assert.equal(rola('1d10!o', de(10, [10, 10])).total, 20);
  assert.equal(rola('1d10!o!r+5', de(10, [1, 7])).total, -1);
  assert.equal(rola('1d10!o!r+5', de(10, [1, 7])).grupos[0].dados[1].sinal, -1);
  assert.equal(rola('1d10!o!r+5', de(10, [10, 1])).total, 16);
  assert.equal(rola('1d10!o!r+5', de(10, [4])).total, 9);
  assert.equal(rola('2d6!kh1', de(6, [6, 1, 5])).total, 7);
});

teste('explosão sem fim para no teto de dados', () => {
  const r = rola('50d6!', () => 0.999);
  assert.equal(r.grupos[0].dados.length, 100);
  assert.equal(r.limite, true);
  assert.equal(rola('100d6!', () => 0.999).grupos[0].dados.length, 100);
});

teste('contagem de sucessos', () => {
  const conta = (op) => rola('5d10' + op, de(10, [1, 5, 6, 9, 10])).total;
  assert.equal(conta('>=6'), 3);
  assert.equal(conta('>6'), 2);
  assert.equal(conta('<=5'), 2);
  assert.equal(conta('<5'), 1);
  assert.equal(conta('=5'), 1);
  const r = rola('3d6>=5+1', de(6, [5, 2, 6]));
  assert.equal(r.tipo, 'sucessos');
  assert.equal(r.total, 3);
  assert.deepEqual(r.grupos[0].dados.map((d) => d.sucesso), [true, false, true]);
  assert.equal(rola('3d6!>=5', de(6, [6, 5, 1, 2])).total, 2);
  assert.equal(rola('0d6>=5').tipo, 'sucessos');
  assert.equal(rola('0d6>=5').total, 0);
});

teste('cancelamento, dobra e pares', () => {
  const r = rola('5d10>=6f1', de(10, [1, 1, 7, 8, 9]));
  assert.equal(r.total, 1);
  assert.equal(r.grupos[0].brutos, 3);
  assert.equal(r.grupos[0].cancelados, 2);
  assert.equal(rola('2d10>=6f1', de(10, [1, 1])).total, 0);
  assert.equal(rola('1d12>=6s10', de(12, [11])).total, 2);
  assert.equal(rola('1d12>=6s10', de(12, [9])).total, 1);
  const p = rola('2d10>=6par10+1d10>=6par10[fome]', de(10, [10, 3, 10]));
  assert.equal(p.total, 4);
  assert.equal(p.bonusPares, 2);
  assert.equal(p.grupos[1].papel, 'fome');
  assert.equal(rola('3d10>=6par10', de(10, [10, 10, 10])).total, 5);
});

teste('soma por face', () => {
  const r = rola('3d6c6:4+4', de(6, [6, 2, 6]));
  assert.equal(r.total, 26);
  assert.equal(r.fixo, 12);
  assert.equal(r.grupos[0].bonus, 8);
});

teste('bônus e penalidade do d100', () => {
  // unidade 5, dezenas 7 e 2
  let r = rola('1d100b1', de(10, [6, 8, 3]));
  assert.equal(r.total, 25);
  assert.deepEqual(vs(r), [75, 25]);
  assert.deepEqual(mantidos(r), [25]);
  assert.equal(r.grupos[0].papel, 'bonus');
  assert.deepEqual(r.grupos[0].dados[0].partes, [70, 5]);
  r = rola('1d100p2', de(10, [6, 8, 3, 9]));
  assert.equal(r.total, 85);
  assert.equal(r.grupos[0].papel, 'penalidade');
  // 00 com unidade 0 vale 100, então o bônus fica com 40
  assert.equal(rola('1d100b1', de(10, [1, 1, 5])).total, 40);
  assert.equal(rola('1d100p1', de(10, [1, 1, 5])).total, 100);
  assert.equal(rola('1d100b1p1', de(100, [42])).total, 42);
  assert.equal(rola('1d100b{x}', de(100, [42]), { x: 0 }).total, 42);
});

teste('d100, d%, dF e d66', () => {
  assert.deepEqual(rola('d%', de(100, [100])).grupos[0].dados[0].partes, [0, 0]);
  assert.deepEqual(rola('d100', de(100, [37])).grupos[0].dados[0].partes, [30, 7]);
  const f = rola('4dF+1', de(3, [1, 2, 3, 3]));
  assert.deepEqual(vs(f), [-1, 0, 1, 1]);
  assert.equal(f.total, 2);
  assert.equal(f.grupos[0].dado, 'dF');
  assert.equal(rola('4dFkh3', de(3, [1, 2, 3, 3])).total, 2);
  const d = rola('d66', de(6, [3, 6]));
  assert.equal(d.total, 36);
  assert.deepEqual(d.grupos[0].dados[0].partes, [3, 6]);
});

teste('sem dados: zN', () => {
  const r = rola('{x}d6kh1z2', de(6, [6, 2]), { x: 0 });
  assert.equal(r.total, 2);
  assert.equal(r.expr, '2d6kl1');
  assert.equal(r.grupos[0].semDados, true);
  assert.equal(rola('{x}d6kh1z2', de(6, [6, 2]), { x: 2 }).total, 6);
  assert.equal(rola('{x}d20kh1z', de(20, [6, 2]), { x: -1 }).total, 2);
});

teste('maior e menor', () => {
  let r = rola('maior(1d8!,1d6!)+2', faces([3, 8], [5, 6]));
  assert.equal(r.total, 7);
  assert.equal(r.fixo, 2);
  assert.deepEqual(mantidos(r, 0), []);
  assert.deepEqual(mantidos(r, 1), [5]);
  assert.equal(r.grupos[0].descartado, true);
  r = rola('menor(10,1d6+{mod})', de(6, [6]), { mod: 6 });
  assert.equal(r.total, 10);
  assert.deepEqual(mantidos(r), [6]);
  assert.equal(r.fixo, 4);
  assert.equal(rola('maior(2,5,3)').total, 5);
  assert.equal(rola('MAX(1d4,1)', de(4, [2])).total, 2);
});

teste('papéis e partes separadas', () => {
  const r = rola('1d6[ação]+2;2d10[desafio]', faces([4, 6], [3, 10], [9, 10]));
  assert.equal(r.total, 6);
  assert.deepEqual(r.partes, [{ total: 6, fixo: 2 }, { total: 12, fixo: 0 }]);
  assert.equal(r.grupos[0].papel, 'acao');
  assert.equal(r.grupos[1].papel, 'desafio');
  assert.equal(r.grupos[1].parte, 1);
});

teste('dados especiais', () => {
  const esp = { dHAB: { nome: 'Habilidade', faces: [[], ['sucesso'], ['sucesso', 'vantagem']] }, dDIF: { nome: 'Dificuldade', faces: [['falha'], ['desespero']] } };
  const r = rola('2dHAB+1dDIF', faces([3, 3], [2, 3], [1, 2]), null, esp);
  assert.equal(r.tipo, 'narrativo');
  assert.deepEqual(r.simbolos, { sucesso: 2, vantagem: 1, falha: 1 });
  assert.equal(r.total, 1);
  assert.deepEqual(r.grupos[0].dados[0].simbolos, ['sucesso', 'vantagem']);
  assert.equal(r.grupos[0].nome, 'Habilidade');
  assert.equal(rola('dhab', de(3, [2]), null, esp).total, 1);
  assert.throws(() => rola('1dHAB'), /desconhecido/);
  assert.throws(() => rola('2dHABkh1', undefined, null, esp), /desconhecido/);
  assert.throws(() => rola('d6', undefined, null, { dX: { faces: [['<b>'], []] } }), /face inválida/);
});

teste('entradas ruins viram erro amigável em português', () => {
  const ruins = [
    '', '   ', null, undefined, 42, {}, [], 'abc', '1d', 'd', '1d0', '1d1', '1d1001', '101d6', '60d6+60d6', '1d6+', '+', '*2', '1d6**2',
    '(1d6', '1d6)', '((((((', ')', '1d20 5', '1 d 6 6', '{mod', '{}', '{a b}', '1d6+{falta}', '{__proto__}d6', '{constructor}', '1d6;', ';', '1;2;3;4;5',
    '1d6!!', '1d6!!!', '1d6kh0', '1d6khkh', '1d6kh1kl1', '1d6>=', '1d6f1', '1d6par6', '1d6c6', '1d6c6:', '1d6>=2c6:1', '1d6b1', '2d100b1', '1d100b10', '1d100b1!',
    '(1d4)d6', '1d(1d6)', '1d6kh(1d4)', '-1d6d6', '(0-3)d6', 'maior(1)', 'maior(1,', 'maior()', 'maior', '1d6[', '1d6[]', '1d6[<img>]', '1d6[a][b]',
    '99999999', '1000000*1000000', '1e5d6', '1.5d6', '0x10', '1d6;alert(1)', 'process.exit()', '${1}', '`', '1d6\u0000', '💥', '1dNaN', 'Infinity',
    '1+'.repeat(150), '('.repeat(200), '-'.repeat(200), '1d6!'.repeat(50), 'maior('.repeat(33), '9'.repeat(200), '4dF!', 'd66!'
  ];
  ruins.forEach((f) => {
    const inicio = process.hrtime.bigint();
    assert.throws(() => Dados.rolar(f), (e) => e.name === 'ErroDeFormula' && e.message.length > 5 && e.message.length < 160, 'deveria recusar: ' + String(f).slice(0, 40));
    assert.ok(Number(process.hrtime.bigint() - inicio) / 1e6 < 200, 'demorou: ' + String(f).slice(0, 40));
    const v = Dados.validar(f, {});
    assert.equal(v.ok, false);
    assert.equal(typeof v.erro, 'string');
  });
});

teste('valores ruins de variáveis', () => {
  const herdado = Object.create({ mod: 5 });
  [{ mod: 1.5 }, { mod: NaN }, { mod: Infinity }, { mod: 'abc' }, { mod: '' }, { mod: null }, { mod: {} }, { mod: [3] }, { mod: true }, { mod: 1e9 }, { mod: '1d6' }, herdado].forEach((vars) => {
    assert.throws(() => rola('1d20+{mod}', undefined, vars), /\{mod\}/);
  });
  assert.throws(() => rola('{n}d6', undefined, { n: -1 }), /negativa/);
  assert.throws(() => rola('{n}d6', undefined, { n: 1000 }), /100 dados/);
});

teste('lixo aleatório nunca trava nem lança erro estranho', () => {
  const pecas = ['1', '2', '9', 'd', 'D', '6', '20', '%', 'F', '!', 'o', 'r', 'k', 'h', 'l', '>=', '<', '=', '(', ')', '[', ']', '{', '}', 'mod', '+', '-', '*', ',', ';', ' ', 'maior(', 'z', 'b', 'p', 'par', 'c', ':', 'f', 's'];
  const rnd = semente(42);
  let validas = 0;
  for (let k = 0; k < 30000; k++) {
    let f = '';
    for (let j = 0, n = 1 + Math.floor(rnd() * 10); j < n; j++) f += pecas[Math.floor(rnd() * pecas.length)];
    try {
      const r = Dados.rolar(f, { vars: { mod: 3 }, rng: rnd });
      assert.ok(Number.isFinite(r.total) && !Object.is(r.total, -0), f);
      assert.ok(r.grupos.reduce((n, g) => n + g.dados.length, 0) <= 100, f);
      assert.equal(rola(r.expr, rnd).grupos.length, r.grupos.length, f + ' => ' + r.expr);
      validas++;
    } catch (e) {
      if (e.name !== 'ErroDeFormula') { console.error('fórmula: ' + f); throw e; }
    }
  }
  assert.ok(validas > 300);
});

teste('validar', () => {
  assert.deepEqual(Dados.validar('1d20+3'), { ok: true });
  assert.deepEqual(Dados.validar('1d{lados}+{mod}'), { ok: true });
  assert.equal(Dados.validar('1d20+{mod}', {}).ok, false);
  assert.deepEqual(Dados.validar('1d20+{mod}', { mod: 1 }), { ok: true });
});

teste('limites exatos', () => {
  assert.equal(rola('100d1000', () => 0.999999).total, 100000);
  assert.equal(rola('1d6+' + '1+'.repeat(97) + '1', de(6, [1])).total, 99);
  assert.throws(() => rola('1'.repeat(201)), /200 caracteres/);
});

teste('distribuição do gerador seguro', () => {
  const n = 60000;
  const cont = {};
  for (let k = 0; k < n / 100; k++) Dados.rolar('100d6').grupos[0].dados.forEach((d) => { cont[d.v] = (cont[d.v] || 0) + 1; });
  assert.equal(Object.keys(cont).length, 6);
  // qui-quadrado com 5 graus de liberdade: passar de 40 tem chance menor que 1 em um milhão
  const qui = Object.values(cont).reduce((s, c) => s + (c - n / 6) ** 2 / (n / 6), 0);
  assert.ok(qui < 40, 'qui-quadrado ' + qui);
});

teste('bônus do d100 baixa e penalidade sobe a média', () => {
  const rnd = semente(1);
  const media = (f) => { let t = 0; for (let k = 0; k < 20000; k++) t += rola(f, rnd).total; return t / 20000; };
  assert.ok(Math.abs(media('1d100') - 50.5) < 1.5);
  assert.ok(media('1d100b1') < 37);
  assert.ok(media('1d100p1') > 64);
});

teste('no navegador vira window.Dados', () => {
  const vm = require('node:vm');
  const fonte = require('node:fs').readFileSync(require('node:path').join(__dirname, '../js/dados.js'), 'utf8');
  const caixa = { window: {}, crypto: globalThis.crypto };
  vm.runInNewContext(fonte, caixa);
  assert.ok(caixa.window.Dados.rolar('1d20').total >= 1);
  assert.ok(!/\beval\b|new Function/.test(fonte));
});

console.log('dados: ' + feitos + ' testes passaram');
