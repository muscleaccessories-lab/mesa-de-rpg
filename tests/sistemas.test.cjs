'use strict';
const assert = require('node:assert/strict');
const Dados = require('../js/dados.js');
const Sistemas = require('../js/sistemas.js');
const pesquisa = require('../docs/pesquisa/sistemas.json');
// Foram pesquisados, mas a licença não cobre uma mesa virtual aberta: Daggerheart saiu e os outros dois viraram mecânicas genéricas.
const GENERICOS = ['tres_dados', 'conta_seis'];
const FORA = ['daggerheart', 'gurps4e', 'year_zero'];

let feitos = 0;
function teste(nome, fn) {
  try { fn(); feitos++; } catch (e) { console.error('FALHOU: ' + nome); throw e; }
}
const NIVEIS = ['critico', 'sucesso', 'parcial', 'falha', 'desastre', 'neutro'];

function valores(rol, campo) {
  const v = {};
  rol.vars.forEach((x) => { v[x.id] = x[campo]; });
  return v;
}
function rolar(s, rol, vars, rng) {
  return Dados.rolar(rol.formula, { vars, rng, especiais: s.especiais });
}
// Rola com as faces dadas, na ordem em que a fórmula pede, e devolve "nivel: rotulo".
function cena(sid, rid, faces, vars) {
  const s = Sistemas.obter(sid);
  const rol = s.rolagens.find((r) => r.id === rid);
  assert.ok(rol, sid + '/' + rid + ' não existe');
  const v = Object.assign(valores(rol, 'padrao'), vars);
  const fila = faces.slice();
  // Recria o sorteio pelos lados reais: cada face vira um valor em [0,1) pela função abaixo.
  const ladosNaOrdem = [];
  const espiao = Dados.rolar(rol.formula, { vars: v, especiais: s.especiais, rng: () => 0.5 });
  espiao.grupos.forEach((g) => g.dados.forEach((d) => {
    if (d.extra) return;
    if (g.dado === 'd66') ladosNaOrdem.push(6, 6); else ladosNaOrdem.push(g.lados);
  }));
  let k = 0;
  const rng = () => {
    assert.ok(fila.length, sid + '/' + rid + ' pediu dados demais');
    let f = fila.shift();
    let lados = Array.isArray(f) ? f[1] : ladosNaOrdem[k];
    if (Array.isArray(f)) f = f[0]; else k++;
    return (f - 0.5) / lados;
  };
  const res = Dados.rolar(rol.formula, { vars: v, especiais: s.especiais, rng });
  assert.equal(fila.length, 0, sid + '/' + rid + ' não usou todas as faces');
  const l = Sistemas.ler(sid, rid, res, v);
  return Object.assign({ res }, l);
}
function espera(sid, rid, faces, vars, nivel, rotulo) {
  const l = cena(sid, rid, faces, vars);
  const onde = sid + '/' + rid + ' ' + JSON.stringify(faces) + ' ' + JSON.stringify(vars) + ' => ' + l.rotulo + ' | ' + l.detalhe;
  assert.equal(l.nivel, nivel, onde);
  if (rotulo) assert.match(l.rotulo, rotulo, onde);
  return l;
}

teste('os 23 sistemas do catálogo', () => {
  assert.deepEqual(Sistemas.lista.map((s) => s.id).sort(), pesquisa.map((s) => s.id).filter((i) => !FORA.includes(i)).concat(GENERICOS).sort());
  assert.equal(Sistemas.obter('nao_existe'), null);
  assert.equal(Sistemas.obter('__proto__'), null);
});

teste('forma de cada sistema', () => {
  Sistemas.lista.forEach((s) => {
    assert.deepEqual(JSON.parse(JSON.stringify(s)), s, s.id + ' precisa ser JSON puro');
    ['nome', 'familia', 'licenca', 'turnos', 'observacoes'].forEach((c) => assert.ok(typeof s[c] === 'string' && s[c], s.id + '.' + c));
    assert.ok(s.credito === null || s.credito.length > 40, s.id);
    if (/CC-BY|ORC|Open License/.test(s.licenca)) assert.ok(s.credito, s.id + ': licença aberta exige crédito');
    assert.ok(['rolagem', 'cartas', 'livre'].includes(s.iniciativa.tipo));
    assert.ok(['maior', 'menor'].includes(s.iniciativa.ordem));
    if (s.iniciativa.tipo === 'rolagem') {
      const r = s.rolagens.find((x) => x.id === s.iniciativa.rolagem);
      assert.equal(r && r.formula, s.iniciativa.formula, s.id + ': iniciativa');
    } else assert.equal(s.iniciativa.formula, null);
    assert.ok(Array.isArray(s.condicoes) && s.condicoes.every((c) => c && c === c.trim()));
    s.dados.forEach((d) => assert.ok(Dados.validar(d, undefined, s.especiais).ok, s.id + ' ' + d));
    const f = s.ficha;
    [f.atributos, f.pericias, f.recursos, f.outros, s.rolagens].forEach((l) => {
      assert.equal(new Set(l.map((x) => x.id)).size, l.length, s.id + ': id repetido');
      l.forEach((x) => { assert.match(x.id, /^[a-z][a-z0-9_]*$/); assert.ok(x.nome && x.nome === x.nome.trim()); });
    });
    f.atributos.concat(f.recursos).forEach((x) => {
      const min = x.min === undefined ? 0 : x.min;
      assert.ok(min <= x.padrao && x.padrao <= x.max && min < x.max, s.id + '.' + x.id);
    });
    f.pericias.forEach((p) => assert.ok(p.atributo === null || f.atributos.some((a) => a.id === p.atributo), s.id + '.' + p.id));
    f.recursos.forEach((r) => assert.ok(['barra', 'caixas', 'contador'].includes(r.tipo), s.id + '.' + r.id));
    f.outros.forEach((o) => assert.ok(['texto', 'numero'].includes(o.tipo), s.id + '.' + o.id));
    assert.ok(!/[\u2013\u2014]/.test(JSON.stringify(s)), s.id + ' tem travessão');
  });
});

teste('nada da ficha pesquisada se perdeu', () => {
  pesquisa.forEach((p) => {
    const s = Sistemas.obter(p.id);
    if (p.id === 'livre' || FORA.includes(p.id)) return;
    assert.deepEqual(s.ficha.atributos.map((a) => a.id), p.ficha.atributos.map((a) => a.id), p.id);
    p.ficha.pericias.forEach((a) => assert.ok(s.ficha.pericias.some((x) => x.id === a.id), p.id + '.' + a.id));
    p.ficha.atributos.forEach((a, k) => {
      assert.equal(s.ficha.atributos[k].min, a.min, p.id + '.' + a.id);
      assert.equal(s.ficha.atributos[k].max, a.max, p.id + '.' + a.id);
    });
    assert.equal(s.fonte, p.fonte);
  });
});

teste('toda rolagem roda com padrão, mínimos e máximos, em dado baixo, médio, alto e real', () => {
  let n = 0;
  Sistemas.lista.forEach((s) => s.rolagens.forEach((rol) => {
    const onde = s.id + '/' + rol.id;
    assert.deepEqual(Dados.validar(rol.formula, undefined, s.especiais), { ok: true }, onde);
    const declaradas = rol.vars.filter((x) => !x.foraDaFormula).map((x) => x.id).sort();
    assert.deepEqual(Dados.variaveis(rol.formula, s.especiais).sort(), declaradas, onde + ': variáveis');
    rol.vars.forEach((x) => {
      assert.ok(x.min <= x.max, onde);
      assert.ok(x.padrao === null ? x.foraDaFormula : x.padrao >= x.min && x.padrao <= x.max, onde + '.' + x.id);
      assert.ok([null, 'atributo', 'pericia', 'recurso'].includes(x.origem), onde + '.' + x.id);
    });
    ['padrao', 'min', 'max'].forEach((campo) => [() => 0, () => 0.5, () => 0.999, undefined, undefined].forEach((rng) => {
      const v = valores(rol, campo);
      const r = rolar(s, rol, v, rng);
      assert.deepEqual(JSON.parse(JSON.stringify(r)), r, onde);
      [v, {}, null, undefined, { cd: 'x' }].forEach((vars) => {
        const l = Sistemas.ler(s.id, rol.id, r, vars);
        assert.ok(NIVEIS.includes(l.nivel), onde + ' ' + l.nivel);
        assert.ok(typeof l.rotulo === 'string' && l.rotulo && typeof l.detalhe === 'string', onde);
        assert.ok(!/undefined|NaN|null|Infinity|\[object/.test(l.rotulo + l.detalhe), onde + ': ' + l.rotulo + ' ' + l.detalhe);
        n++;
      });
    }));
  }));
  assert.ok(n > 5000);
});

teste('dnd5e', () => {
  espera('dnd5e', 'teste', [10], { mod: 5, cd: 15 }, 'sucesso');
  espera('dnd5e', 'teste', [9], { mod: 5, cd: 15 }, 'falha');
  espera('dnd5e', 'teste', [20], { mod: 0, cd: 25 }, 'falha');
  espera('dnd5e', 'teste', [10], { mod: 5 }, 'neutro', /15/);
  espera('dnd5e', 'ataque', [20], { mod: 0, cd: 30 }, 'critico');
  espera('dnd5e', 'ataque', [1], { mod: 20, cd: 5 }, 'desastre');
  espera('dnd5e', 'ataque', [12], { mod: 3, cd: 15 }, 'sucesso');
  espera('dnd5e', 'ataque_vantagem', [1, 20], { cd: 15 }, 'critico');
  espera('dnd5e', 'ataque_desvantagem', [1, 20], { cd: 15 }, 'desastre');
  espera('dnd5e', 'morte', [20], {}, 'critico');
  espera('dnd5e', 'morte', [1], {}, 'desastre');
  espera('dnd5e', 'morte', [10], {}, 'sucesso');
  espera('dnd5e', 'morte', [9], {}, 'falha');
  assert.equal(cena('dnd5e', 'dano_critico', [8, 1], { mod: 3 }).res.total, 12);
});

teste('pf2e: quatro graus', () => {
  espera('pf2e', 'teste', [15], { mod: 10, cd: 15 }, 'critico');
  espera('pf2e', 'teste', [14], { mod: 10, cd: 15 }, 'sucesso');
  espera('pf2e', 'teste', [4], { mod: 10, cd: 15 }, 'falha');
  espera('pf2e', 'teste', [5], { mod: 0, cd: 15 }, 'desastre');
  espera('pf2e', 'teste', [6], { mod: 0, cd: 15 }, 'falha');
  espera('pf2e', 'teste', [20], { mod: 0, cd: 25 }, 'sucesso');
  espera('pf2e', 'teste', [20], { mod: 0, cd: 20 }, 'critico');
  espera('pf2e', 'teste', [1], { mod: 20, cd: 15 }, 'falha');
  espera('pf2e', 'teste', [1], { mod: 30, cd: 15 }, 'sucesso');
  assert.equal(cena('pf2e', 'dano_critico', [5], { mod: 4 }).res.total, 18);
});

teste('tormenta20', () => {
  espera('tormenta20', 'pericia', [20], { cd: 60 }, 'sucesso', /automático/);
  espera('tormenta20', 'pericia', [1], { mod: 50, cd: 5 }, 'falha', /automática/);
  espera('tormenta20', 'pericia', [10], { mod: 5, cd: 15 }, 'sucesso');
  espera('tormenta20', 'ataque', [18], { mod: 5, cd: 20, margem: 18 }, 'critico');
  espera('tormenta20', 'ataque', [18], { mod: 5, cd: 20 }, 'sucesso');
  espera('tormenta20', 'ataque', [18], { mod: 0, cd: 30, margem: 18 }, 'falha');
  espera('tormenta20', 'ataque', [20], { mod: 0, cd: 60 }, 'critico');
  espera('tormenta20', 'ataque', [1], { mod: 50, cd: 5 }, 'desastre');
  assert.equal(cena('tormenta20', 'dano_critico', [1, 2, 3], { mult: 3, mod: 4 }).res.total, 10);
});

teste('olddragon2', () => {
  espera('olddragon2', 'atributo', [12], { alvo: 12 }, 'sucesso');
  espera('olddragon2', 'atributo', [13], { alvo: 12 }, 'falha');
  espera('olddragon2', 'atributo', [13], { alvo: 12, ajuste: 2 }, 'sucesso');
  espera('olddragon2', 'protecao', [1], { alvo: 3, ajuste: -5 }, 'sucesso');
  espera('olddragon2', 'protecao', [20], { alvo: 20 }, 'falha');
  espera('olddragon2', 'atributo', [13], {}, 'neutro');
  espera('olddragon2', 'ataque', [20], { cd: 40 }, 'critico');
  espera('olddragon2', 'ataque', [1], { cd: 1 }, 'desastre');
  espera('olddragon2', 'iniciativa', [9], { alvo: 12 }, 'sucesso', /antes/);
});

teste('coc7e', () => {
  const p = (d, v, n, r) => espera('coc7e', 'teste', [d], v, n, r);
  p(1, { alvo: 60 }, 'critico');
  p(12, { alvo: 60 }, 'sucesso', /extremo/);
  p(13, { alvo: 60 }, 'sucesso', /difícil/);
  p(30, { alvo: 60 }, 'sucesso', /difícil/);
  p(31, { alvo: 60 }, 'sucesso', /regular/);
  p(61, { alvo: 60 }, 'falha');
  p(96, { alvo: 60 }, 'falha');
  p(100, { alvo: 60 }, 'desastre');
  p(96, { alvo: 49 }, 'desastre');
  p(95, { alvo: 49 }, 'falha');
  p(96, { alvo: 50 }, 'falha');
  p(40, { alvo: 60, dificuldade: 2 }, 'falha');
  p(20, { alvo: 60, dificuldade: 2 }, 'sucesso');
  p(40, {}, 'neutro');
  const b = espera('coc7e', 'bonus', [[6, 10], [8, 10], [3, 10]], { alvo: 60 }, 'sucesso', /difícil/);
  assert.equal(b.res.total, 25);
  espera('coc7e', 'penalidade', [[6, 10], [8, 10], [3, 10]], { alvo: 60 }, 'falha');
  assert.equal(cena('coc7e', 'gerar_alta', [3, 4], {}).res.total, 65);
  assert.equal(cena('coc7e', 'iniciativa', [], { des: 70 }).res.total, 70);
});

teste('vtm5', () => {
  // parada 5, Fome 2: três dados normais e depois dois de Fome
  const t = (d, cd, n, r) => espera('vtm5', 'teste', d, { parada: 5, fome: 2, cd }, n, r);
  assert.equal(t([10, 10, 2, 3, 4], 4, 'critico', /^Sucesso crítico/).res.total, 4);
  t([10, 2, 2, 10, 4], 4, 'critico', /confuso/);
  t([10, 7, 2, 3, 4], 2, 'sucesso');
  t([10, 7, 2, 3, 4], 3, 'falha');
  t([7, 7, 2, 1, 4], 3, 'desastre', /bestial/);
  t([7, 7, 2, 1, 4], 2, 'sucesso');
  t([2, 3, 4, 5, 5], 1, 'falha', /total/);
  t([2, 3, 4, 1, 5], undefined, 'desastre', /bestial/);
  t([7, 3, 4, 2, 5], undefined, 'neutro');
  const f = cena('vtm5', 'teste', [6, 6], { parada: 2, fome: 5 });
  assert.deepEqual(f.res.grupos.map((g) => g.papel), ['fome']);
  espera('vtm5', 'despertar', [5], {}, 'falha');
  espera('vtm5', 'despertar', [6], {}, 'sucesso');
});

teste('wod_classico', () => {
  const t = (d, n, r, v) => espera('wod_classico', 'teste', d, Object.assign({ parada: d.length }, v), n, r);
  t([1, 2, 3, 4], 'desastre');
  t([2, 3, 4, 5], 'falha');
  t([7, 1, 3, 4], 'falha');
  t([7, 8, 1, 4], 'sucesso', /marginal/);
  t([7, 8, 9, 4], 'sucesso', /completo/);
  t([7, 8, 9, 10, 6], 'critico', /fenomenal/);
  t([1, 2], 'sucesso', /marginal/, { auto: 1 });
  t([9, 10], 'sucesso', /marginal/, { dificuldade: 10 });
});

teste('shadowrun6', () => {
  const t = (d, cd, n, r) => espera('shadowrun6', 'teste', d, { parada: d.length, cd }, n, r);
  t([5, 6, 2, 3], 2, 'sucesso');
  t([5, 2, 2, 3], 2, 'falha');
  t([1, 1, 1, 5], 1, 'parcial', /falha técnica/);
  t([1, 1, 1, 5], 2, 'falha', /falha técnica/);
  t([1, 1, 1, 2], 1, 'desastre', /crítica/);
  t([1, 1, 5, 2], 1, 'sucesso');
  t([5, 5, 2, 3], undefined, 'neutro', /2 acertos/);
  assert.equal(cena('shadowrun6', 'explosiva', [6, [5, 6]], { parada: 1, edge: 0 }).res.total, 2);
});

teste('savage_worlds', () => {
  const t = (d, v, n, r) => espera('savage_worlds', 'traco', d, Object.assign({ traco: 8 }, v), n, r);
  t([1, 1], {}, 'desastre');
  t([1, 5], {}, 'sucesso');
  t([3, 2], {}, 'falha');
  t([7, 2], {}, 'sucesso');
  t([[8, 8], [3, 8], [2, 6]], {}, 'critico', /1 ampliação/);
  t([[8, 8], [5, 8], [2, 6]], {}, 'critico', /2 ampliações/);
  t([7, 2], { cd: 8 }, 'falha');
  espera('savage_worlds', 'extra', [1], { mod: 5 }, 'falha');
  espera('savage_worlds', 'dano_distancia', [4, 5], { cd: 5 }, 'critico');
  espera('savage_worlds', 'dano_distancia', [2, 3], { cd: 5 }, 'sucesso');
  espera('savage_worlds', 'dano_distancia', [2, 2], { cd: 5 }, 'falha');
});

teste('tres_dados', () => {
  const t = (d, alvo, n, det) => { const l = espera('tres_dados', 'teste', d, { alvo }, n); if (det) assert.match(l.detalhe, det); };
  t([3, 3, 4], 12, 'sucesso', /sucesso 2/);
  t([5, 5, 4], 12, 'falha', /falha 2/);
  t([1, 1, 2], 3, 'critico');
  t([1, 2, 2], 15, 'critico');
  t([1, 2, 2], 14, 'sucesso');
  t([2, 2, 2], 16, 'critico');
  t([2, 2, 2], 15, 'sucesso');
  t([6, 6, 6], 30, 'desastre');
  t([6, 6, 5], 15, 'desastre');
  t([6, 6, 5], 20, 'falha');
  t([5, 5, 5], 5, 'desastre');
  t([3, 3, 4], undefined, 'neutro');
});

teste('tocar na ficha abre a rolagem certa com os valores certos', () => {
  const ficha = (sid, muda) => { const m = Sistemas.obter(sid).ficha, f = { atributos: {}, pericias: {}, recursos: {}, outros: {} }; m.atributos.forEach((a) => { f.atributos[a.id] = a.padrao; }); m.pericias.forEach((a) => { f.pericias[a.id] = a.padrao; }); m.recursos.forEach((a) => { f.recursos[a.id] = { v: a.padrao, max: a.max }; }); for (const [k, v] of Object.entries(muda || {})) { const [g, i] = k.split('.'); if (g === 'recursos') f.recursos[i].v = v; else f[g][i] = v; } return f; };
  const t = (sid, muda, tipo, id, rol, vars) => { const x = Sistemas.rolagemDaFicha(sid, ficha(sid, muda), tipo, id); assert.equal(x.id, rol, sid); for (const k of Object.keys(vars)) assert.equal(x.vars[k], vars[k], sid + '.' + k); };
  t('dnd5e', { 'atributos.des': 17 }, 'atributo', 'des', 'teste', { mod: 3 });
  t('olddragon2', { 'atributos.for': 14 }, 'atributo', 'for', 'atributo', { alvo: 14 });
  t('cypher', {}, 'atributo', 'potencia', 'tarefa', { reducao: undefined });
  t('savage_worlds', { 'pericias.lutar': 6, 'atributos.agi': 8 }, 'pericia', 'lutar', 'traco', { traco: 6 });
  t('genesys_swffg', { 'atributos.vigor': 2 }, 'atributo', 'vigor', 'teste', { verdes: 2, amarelos: 0 });
  t('conta_seis', { 'atributos.forca': 2 }, 'atributo', 'forca', 'teste', { base: 2, pericia: 0 });
  t('tormenta20', { 'atributos.for': 4, 'pericias.luta': 2, 'outros.nivel': '5' }, 'pericia', 'luta', 'pericia', { mod: 8 });
  t('ordem_paranormal', { 'atributos.agi': 3, 'pericias.pontaria': 5 }, 'pericia', 'pontaria', 'pericia', { atributo: 3, mod: 5 });
  t('coc7e', { 'pericias.escutar': 60 }, 'pericia', 'escutar', 'teste', { alvo: 60 });
  t('blades', {}, 'pericia', Sistemas.obter('blades').ficha.pericias[0].id, 'acao', { acao: 0 });
  // tudo que a ficha preenche cabe nos limites da rolagem
  Sistemas.lista.forEach((s) => [['atributo', s.ficha.atributos], ['pericia', s.ficha.pericias]].forEach(([tipo, l]) => l.forEach((x) => { const r = Sistemas.rolagemDaFicha(s.id, ficha(s.id), tipo, x.id), rol = s.rolagens.find((k) => k.id === r.id); Object.keys(r.vars).forEach((k) => { const v = rol.vars.find((q) => q.id === k); assert.ok(r.vars[k] >= v.min && r.vars[k] <= v.max, `${s.id} ${x.id} ${k}=${r.vars[k]}`); if (v.opcoes) assert.ok(v.opcoes.includes(r.vars[k]), s.id + x.id); }); })));
  assert.deepEqual(Sistemas.iniciativaDaFicha('pf2e', ficha('pf2e', { 'pericias.percepcao': 5, 'atributos.sab': 3 })), { mod: 8 });
  assert.deepEqual(Sistemas.iniciativaDaFicha('olddragon2', ficha('olddragon2', { 'atributos.sab': 15 })), { alvo: 15 });
  const rec = (sid, rid, muda) => Sistemas.recursosDaFicha(Sistemas.obter(sid).rolagens.find((r) => r.id === rid), ficha(sid, muda));
  assert.deepEqual(rec('coc7e', 'sanidade', { 'recursos.san': 42 }), { alvo: 42 });
  assert.deepEqual(rec('coc7e', 'sorte', { 'recursos.sorte': 33 }), { alvo: 33 });
  assert.deepEqual(rec('ironsworn', 'progresso', { 'recursos.progresso': 22 }), { progresso: 5 });
  assert.deepEqual(rec('vtm5', 'teste', { 'recursos.fome': 3 }), { fome: 3 });
});

teste('acertos da revisão: crítico e dano', () => {
  espera('cyberpunk_red', 'dano', [6, 6, 2], {}, 'critico', /Ferimento Crítico/);
  espera('cyberpunk_red', 'dano', [6, 5, 2], {}, 'neutro');
  espera('ordem_paranormal', 'ataque', [19], { cd: 15, margem: 19 }, 'critico');
  espera('ordem_paranormal', 'ataque', [18], { cd: 15, margem: 19 }, 'sucesso');
  espera('ordem_paranormal', 'ataque', [20], { cd: 30 }, 'falha');
  assert.equal(cena('olddragon2', 'dano_critico', [5], { mod: 3 }).res.total, 13);
  assert.equal(cena('shadowrun6', 'explosiva', [5, 5, 1], { parada: 2, edge: 1 }).res.total, 2);
});

teste('fate_core e fae', () => {
  [['fate_core', 'pericia'], ['fae', 'abordagem']].forEach(([s, r]) => {
    // faces do dF: 1 é menos, 2 é branco, 3 é mais
    const t = (d, v, n, rot) => espera(s, r, d, v, n, rot);
    t([1, 1, 2, 2], { mod: 3, cd: 2 }, 'falha');
    t([2, 2, 2, 2], { mod: 2, cd: 2 }, 'parcial', /Empate/);
    t([3, 2, 2, 2], { mod: 3, cd: 2 }, 'sucesso');
    t([3, 3, 2, 2], { mod: 3, cd: 2 }, 'critico', /estilo/);
    t([3, 2, 2, 2], { mod: 3 }, 'neutro', /Ótimo/);
    t([1, 1, 1, 1], { mod: 0 }, 'neutro', /abaixo de Terrível/);
  });
});

teste('pbta', () => {
  espera('pbta', 'movimento', [5, 4], { mod: 1 }, 'sucesso');
  espera('pbta', 'movimento', [5, 4], { mod: 0 }, 'parcial');
  espera('pbta', 'movimento', [4, 3], { mod: 0 }, 'parcial');
  espera('pbta', 'movimento', [3, 3], { mod: 0 }, 'falha');
});

teste('blades', () => {
  const t = (d, n) => espera('blades', 'acao', d, { acao: d.length }, n);
  t([6, 6, 1], 'critico');
  t([6, 2], 'sucesso');
  t([4, 2], 'parcial');
  t([5], 'parcial');
  t([3, 1], 'falha');
  espera('blades', 'acao', [6, 6], { acao: 0 }, 'sucesso');
  espera('blades', 'acao', [6, 2], { acao: 0 }, 'falha');
  assert.match(espera('blades', 'resistencia', [4, 2], { atributo: 2 }, 'parcial').detalhe, /2 de estresse/);
  espera('blades', 'resistencia', [6, 6], { atributo: 2 }, 'critico');
});

teste('ironsworn', () => {
  const t = (d, m, n, r) => espera('ironsworn', 'acao', d, { mod: m }, n, r);
  t([5, 3, 6], 2, 'sucesso', /forte/);
  t([5, 3, 7], 2, 'parcial', /fraco/);
  t([5, 7, 8], 2, 'falha', /^Erro$/);
  t([5, 3, 3], 2, 'critico', /oportunidade/);
  t([5, 9, 9], 2, 'desastre', /complicação/);
  assert.equal(t([6, 10, 9], 10, 'parcial').res.total, 10);
  espera('ironsworn', 'progresso', [3, 6], { progresso: 7 }, 'sucesso');
  espera('ironsworn', 'progresso', [3, 7], { progresso: 7 }, 'parcial');
});

teste('cyberpunk_red', () => {
  const t = (d, v, n) => espera('cyberpunk_red', 'teste', d, v, n);
  t([5], { mod: 11, cd: 15 }, 'sucesso');
  t([5], { mod: 10, cd: 15 }, 'falha');
  assert.equal(t([10, [10, 10]], { mod: 10, cd: 24 }, 'critico').res.total, 30);
  assert.equal(t([1, [6, 10]], { mod: 10, cd: 13 }, 'desastre').res.total, 5);
  t([5], { mod: 10 }, 'neutro');
});

teste('genesys_swffg', () => {
  // verde d8, amarelo d12, roxo d8
  const base = { verdes: 1, amarelos: 1, roxos: 1 };
  const t = (d, v, n, r) => espera('genesys_swffg', 'teste', d, Object.assign({}, base, v), n, r);
  const l = t([4, 7, 2], {}, 'sucesso', /vantagem/); // 2 sucessos, sucesso + vantagem, falha
  assert.equal(l.res.total, 2);
  assert.match(l.detalhe, /2 sucessos, 1 vantagem/);
  t([2, 1, 2], {}, 'falha', /^Falha$/); // um sucesso contra uma falha: cancela
  t([2, 2, 4], {}, 'parcial', /ameaça/);
  t([1, 12, 1], {}, 'critico', /triunfo/);
  t([1, 12, 3], {}, 'falha', /triunfo/);
  t([5, 1, 2], {}, 'falha', /vantagem/);
  t([1, 1, 12], { roxos: 0, vermelhos: 1 }, 'desastre', /desespero/);
  t([4, 1, 12], { roxos: 0, vermelhos: 1 }, 'parcial', /desespero/);
  espera('genesys_swffg', 'teste', [], { verdes: 0, amarelos: 0, roxos: 0 }, 'neutro');
  espera('genesys_swffg', 'forca', [7, 12], { forca: 2 }, 'neutro', /2 de luz, 2 de sombra/);
  const s = Sistemas.obter('genesys_swffg').especiais;
  const lados = { dBON: 6, dREV: 6, dHAB: 8, dDIF: 8, dPRO: 12, dDES: 12, dFOR: 12 };
  const nome = { vazio: [], 'ameaça': ['ameaca'], 'lado sombrio': ['sombra'], 'lado luminoso': ['luz'] };
  pesquisa.find((p) => p.id === 'genesys_swffg').dados_especiais.forEach((d) => {
    assert.equal(s[d.id].faces.length, lados[d.id]);
    const esperado = d.faces.map((f) => f.split('+').flatMap((x) => nome[x] || [x]));
    assert.deepEqual(s[d.id].faces, esperado, d.id);
  });
});

teste('mork_borg', () => {
  espera('mork_borg', 'teste', [12], {}, 'sucesso');
  espera('mork_borg', 'teste', [11], {}, 'falha');
  espera('mork_borg', 'ataque', [20], { cd: 30 }, 'critico');
  espera('mork_borg', 'ataque', [1], { mod: 10, cd: 8 }, 'desastre');
  espera('mork_borg', 'defesa', [1], { mod: 10, cd: 8 }, 'desastre');
  espera('mork_borg', 'defesa', [12], {}, 'sucesso');
  espera('mork_borg', 'iniciativa_grupo', [3], {}, 'falha', /inimigos/);
  espera('mork_borg', 'iniciativa_grupo', [4], {}, 'sucesso', /personagens/);
  espera('mork_borg', 'fim_do_mundo', [1], {}, 'desastre');
});

teste('conta_seis', () => {
  const t = (rid, d, v, n, r) => espera('conta_seis', rid, d, v, n, r);
  t('teste', [6, 2, 3, 6], {}, 'sucesso', /2 sucessos/);
  t('teste', [5, 2, 3, 4], {}, 'falha');
  t('teste', [6, 2, 3, 4, 1], { estresse: 1 }, 'parcial');
  t('teste', [5, 2, 3, 4, 1], { estresse: 1 }, 'desastre', /pânico/);
  assert.match(t('forcar', [1, 6, 2], {}, 'sucesso').detalhe, /base em 1/);
  t('artefato', [11], { lados: 12 }, 'critico', /2 sucessos/);
  t('artefato', [7], {}, 'sucesso');
  t('artefato', [5], {}, 'falha');
  assert.equal(cena('conta_seis', 'd66', [4, 2], {}).res.total, 42);
});

teste('ordem_paranormal', () => {
  const t = (d, v, n) => espera('ordem_paranormal', 'pericia', d, v, n);
  t([4, 15, 9], { atributo: 3, mod: 5, cd: 20 }, 'sucesso');
  t([4, 14, 9], { atributo: 3, mod: 5, cd: 20 }, 'falha');
  t([4, 19], { atributo: 0, mod: 5, cd: 20 }, 'falha');
  t([4], {}, 'neutro');
});

teste('3det_victory', () => {
  const t = (d, v, n, r) => espera('3det_victory', 'teste', d, Object.assign({ dados: d.length }, v), n, r);
  assert.equal(t([6, 2], { mod: 3, cd: 14 }, 'critico').res.total, 14);
  t([4, 2], { mod: 3, cd: 9 }, 'sucesso');
  t([4, 2], { mod: 3, cd: 10 }, 'falha');
  t([1, 1], { mod: 5, cd: 2 }, 'desastre');
  t([4], { mod: 3 }, 'neutro');
  espera('3det_victory', 'ataque', [5, 2], { mod: 4, resistencia: 3 }, 'sucesso', /4 de dano/);
  espera('3det_victory', 'ataque', [2, 5], { mod: 1, resistencia: 3 }, 'falha', /Defendido/);
  espera('3det_victory', 'ataque', [6, 2], { mod: 4, resistencia: 3 }, 'critico', /9 de dano/);
  espera('3det_victory', 'ataque', [1, 2], { mod: 9, resistencia: 3 }, 'desastre');
});

teste('cypher', () => {
  const t = (d, v, n, r) => espera('cypher', 'tarefa', [d], v, n, r);
  t(12, { dificuldade: 4 }, 'sucesso');
  t(11, { dificuldade: 4 }, 'falha');
  t(9, { dificuldade: 4, reducao: 1 }, 'sucesso');
  t(1, { dificuldade: 0 }, 'desastre', /Intrusão/);
  t(19, { dificuldade: 4 }, 'critico', /menor/);
  t(20, { dificuldade: 6 }, 'critico', /maior/);
  t(20, { dificuldade: 7 }, 'falha');
  assert.match(t(17, { dificuldade: 4 }, 'sucesso').detalhe, /\+1 de dano/);
  t(14, {}, 'neutro', /4/);
});

teste('livre', () => {
  espera('livre', 'soma', [12], { cd: 12 }, 'sucesso');
  espera('livre', 'soma', [11], { cd: 12 }, 'falha');
  espera('livre', 'soma', [11], {}, 'neutro');
  espera('livre', 'parada', [5, 6, 1, 2, 3], { cd: 2 }, 'sucesso');
  espera('livre', 'abaixo', [50], { alvo: 50 }, 'sucesso');
  espera('livre', 'abaixo', [51], { alvo: 50 }, 'falha');
});

teste('modificadores de atributo', () => {
  const m = Sistemas.modificador;
  assert.deepEqual([1, 9, 10, 11, 20].map((v) => m('dnd5e', v)), [-5, -1, 0, 0, 5]);
  assert.deepEqual([3, 5, 8, 9, 12, 14, 16, 18, 20].map((v) => m('olddragon2', v)), [-3, -2, -1, 0, 0, 1, 2, 3, 4]);
  assert.equal(m('pbta', 16, 'str'), 2);
  assert.equal(m('pbta', 2, 'cool'), 2);
  assert.equal(m('pf2e', 4), 4);
  assert.equal(m('dnd5e', 'x'), 0);
});

teste('leitura aguenta resultado malformado vindo da rede', () => {
  const ruins = [null, undefined, 5, 'x', {}, { total: 'x' }, { total: 10 }, { total: 10, grupos: null }, { total: 10, grupos: [null] }, { total: 10, grupos: [{}] }, { total: 10, grupos: [{ dados: [null] }] }, { total: 10, grupos: [], simbolos: { sucesso: 'x' } }];
  Sistemas.lista.forEach((s) => s.rolagens.forEach((r) => ruins.forEach((x) => {
    const l = Sistemas.ler(s.id, r.id, x, {});
    assert.ok(NIVEIS.includes(l.nivel) && typeof l.rotulo === 'string');
  })));
  const veneno = { total: 5, grupos: ['esperanca', 'medo', 'desafio', null].map((papel) => ({ papel, lados: 20, dados: [{ v: '<img>', mantido: true }, { v: '<b>', mantido: true }] })) };
  Sistemas.lista.forEach((s) => s.rolagens.forEach((r) => assert.ok(!/</.test(JSON.stringify(Sistemas.ler(s.id, r.id, veneno, { cd: '<i>' }))))));
  assert.equal(Sistemas.ler('x', 'y', { total: 3, grupos: [] }).nivel, 'neutro');
  assert.equal(Sistemas.ler('dnd5e', '__proto__', { total: 3, grupos: [] }).nivel, 'neutro');
});

teste('no navegador vira window.Sistemas', () => {
  const vm = require('node:vm');
  const fonte = require('node:fs').readFileSync(require('node:path').join(__dirname, '../js/sistemas.js'), 'utf8');
  const caixa = { window: {} };
  vm.runInNewContext(fonte, caixa);
  assert.equal(caixa.window.Sistemas.lista.length, 23);
  assert.ok(!/\beval\b|new Function|[\u2013\u2014]/.test(fonte));
});

console.log('sistemas: ' + feitos + ' testes passaram');
