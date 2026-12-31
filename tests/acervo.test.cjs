// Acervo do Chamado de Cthulhu e as ações do mestre com monstros e classes.
"use strict";
const assert = require("assert");
const { Mesa, novoEstado } = require("../js/mesa.js");
const Acervo = require("../js/acervo.js"), Sistemas = require("../js/sistemas.js"), Boneco = require("../js/boneco.js"), Dados = require("../js/dados.js");
let n = 0; const t = (nome, f) => { try { f(); n++; } catch (e) { console.error("FALHOU:", nome, "\n", e); process.exitCode = 1; } };
const coc = Sistemas.obter("coc7e"), pers = coc.ficha.pericias.map((p) => p.id), tem = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const nova = (s = "coc7e", rng) => { const m = new Mesa(novoEstado({ nome: "T", mestre: "M", sistemaId: s, codigo: "X" }), { rng }); m.entrar("a", "Ana"); m.entrar("b", "Bia"); return m; };
const fila = (...v) => () => (v.length > 1 ? v.shift() : v[0]); // cada número é a fração do dado que vai sair
const de = (face, lados) => (face - 0.5) / lados;

t("as 28 ocupações têm 8 perícias, crédito e miniatura que existem", () => {
  const l = Acervo.classes("coc7e"); assert.equal(l.length, 28); assert.equal(new Set(l.map((c) => c.id)).size, 28);
  for (const c of l) {
    const q = c.pericias.length + c.escolhas.reduce((s, [k]) => s + k, 0); assert.equal(q, 8, c.nome); assert.equal(new Set(c.pericias).size, c.pericias.length, c.nome);
    for (const p of [...c.pericias, ...c.escolhas.flatMap(([, de]) => de || [])]) assert(pers.includes(p), `${c.nome}: ${p}`);
    for (const [k, de] of c.escolhas) assert(!de || de.filter((x) => !c.pericias.includes(x)).length >= k, c.nome);
    assert(c.credito[0] >= 0 && c.credito[1] <= 99 && c.credito[0] < c.credito[1], c.nome); assert(tem(Boneco.CLASSES, c.visual)); assert(c.desc.length > 20);
    const b = { ...Boneco.padrao(c.visual), ...c.jeito }; for (const k of Object.keys(c.jeito)) assert.equal(Boneco.limpar(b)[k], b[k], `${c.nome}: ${k}`);
  }
});
t("os 30 monstros são válidos e as contas de vida, dano extra e corpo batem", () => {
  const l = Acervo.monstros("coc7e"); assert.equal(l.length, 30);
  for (const m of l) {
    for (const p of Object.keys(m.pericias)) assert(pers.includes(p), `${m.nome}: ${p}`); assert(m.tam >= 1 && m.tam <= 5); assert(m.nome.length <= 36, m.nome);
    assert(m.boneco.criatura ? tem(Boneco.FIGURAS, m.boneco.criatura) : tem(Boneco.CLASSES, m.boneco.classe), m.nome); assert(!m.sanidade || /^\d*d?\d+\/\d*d?\d+(\+\d+)?$/i.test(m.sanidade), `${m.nome}: ${m.sanidade}`);
    for (const a of m.ataques) { assert(a.valor > 0 && a.valor <= 100, m.nome); if (a.dano) { Dados.rolar(Acervo.danoDe(m, a)); Dados.rolar(Acervo.danoExtremo(m, a)); } }
    if (m.id !== "cor-do-espaco" && tem(m.atributos, "for") && tem(m.recursos, "pv")) { const p = Acervo.porte(m.atributos.for + m.atributos.tam); assert.equal(m.outros.dano_extra.toLowerCase(), String(p.dano_extra || p[0]).toLowerCase(), m.nome); assert(Math.abs(m.recursos.pv - Math.floor((m.atributos.con + m.atributos.tam) / 10)) <= 1, m.nome); }
  }
});
t("contas do investigador: vida, magia, sanidade, movimento, dano extra e corpo", () => {
  const d = (a, i, my) => Acervo.derivados("coc7e", { for: 50, con: 50, tam: 50, des: 50, apa: 50, int: 50, pod: 50, edu: 50, ...a }, i, my);
  let x = d({}); assert.deepEqual([x.recursos.pv, x.recursos.pm, x.sanidade, x.recursos.san, x.outros.mov, x.outros.dano_extra, x.outros.corpo, x.pericias.esquivar], [10, 10, 50, 99, "8", "0", "0", 25]);
  x = d({ for: 80, tam: 50, des: 70, con: 65 }, 45, 12); assert.deepEqual([x.recursos.pv, x.recursos.san, x.outros.mov, x.outros.dano_extra.toLowerCase(), x.outros.corpo.replace("+", "")], [11, 87, "8", "+1d4".slice(x.outros.dano_extra[0] === "+" ? 0 : 1), "1"]);
  assert.equal(d({ for: 40, des: 40, tam: 60 }).outros.mov, "7"); assert.equal(d({ for: 60, des: 60, tam: 50 }).outros.mov, "9"); assert.equal(Acervo.derivados("dnd5e", {}), null);
  for (const [soma, dx] of [[64, "-2"], [84, "-1"], [124, "0"], [164, "1d4"], [204, "1d6"], [205, "2d6"]]) assert.equal(d({ for: soma - 50, tam: 50 }).outros.dano_extra.replace("+", "").toLowerCase(), dx, soma);
});
t("dano: DX entra pela ficha, metade arredonda para baixo e o sucesso extremo vale o máximo", () => {
  const f = { outros: { dano_extra: "1d4" } }, faca = { dano: "1d4+2+DX", empala: true }, soco = { dano: "1d3+DX" };
  assert.equal(Acervo.danoDe(f, faca), "1d4+2+1d4"); assert.equal(Acervo.danoDe({ outros: { dano_extra: "-2" } }, faca), "1d4+2-2"); assert.equal(Acervo.danoDe({ outros: { dano_extra: "0" } }, faca), "1d4+2"); assert.equal(Acervo.danoDe({ outros: {} }, faca), "1d4+2");
  assert.equal(Acervo.danoDe(f, { dano: "1d8+DX/2" }), "1d8+metade(1d4)"); assert.equal(Acervo.danoDe(f, { dano: "DX" }), "1d4"); assert.equal(Acervo.danoDe(f, { dano: "" }), "0");
  assert.equal(Acervo.danoExtremo(f, faca), "10+1d4+2"); assert.equal(Acervo.danoExtremo(f, soco), "7");
  assert.equal(Dados.rolar("1d8+metade(1d4)", { rng: () => 0.9999 }).total, 10); assert.equal(Dados.rolar("metade(1d4)", { rng: () => 0 }).total, 0);
  assert.equal(Acervo.chanceDe({ pericias: { briga: 60 } }, { pericia: "briga" }), 60); assert.equal(Acervo.chanceDe({ pericias: {} }, { pericia: null, valor: 45 }), 45); assert.equal(Acervo.chanceDe({ pericias: {} }, { valor: null }), null);
});
t("investigador nasce com perícias, contas prontas, Sorte rolada e um ataque", () => {
  const m = nova("coc7e", () => 0.5), fid = m.aplicar("a", { a: "ficha.nova", nome: "Ana Prado", atributos: { for: 60, con: 50, tam: 50, des: 70, apa: 40, int: 60, pod: 45, edu: 80 }, outros: { ocupacao: "Jornalista", idade: 42 }, pericias: { briga: 50, encontrar: "60", inventada: 90, mythos: 5000 }, extras: [{ nome: "Coveiro", valor: "x" }, { valor: "sem nome" }] })[0].fid, f = m.e.fichas[fid];
  assert.deepEqual([f.pericias.briga, f.pericias.encontrar, f.pericias.mythos, f.pericias.esquivar, f.pericias.lingua_nativa, f.outros.idade], [50, 60, 999, 35, 80, "42"]); assert(!tem(f.pericias, "inventada")); assert.equal(f.extras.length, 1);
  assert.deepEqual([f.recursos.pv, f.recursos.pm, f.recursos.san.v], [{ v: 10, max: 10 }, { v: 9, max: 9 }, Math.min(45, f.recursos.san.max)]); assert.equal(f.recursos.sorte.v % 5, 0); assert(m.e.chat.some((x) => /Sorte de Ana Prado/.test(x.texto))); assert.equal(f.ataques[0].nome, "Mãos e pés");
  // recalcular mexe nos limites sem curar nem apagar a perda
  m.aplicar("a", { a: "ficha.campo", fid, campo: ["recursos", "pv", "v"], valor: 4 }); m.aplicar("a", { a: "ficha.campo", fid, campo: ["atributos", "con"], valor: 90 }); m.aplicar("a", { a: "ficha.derivar", fid }); assert.deepEqual(f.recursos.pv, { v: 4, max: 14 });
  assert.throws(() => m.aplicar("b", { a: "ficha.derivar", fid }));
});
t("Sanidade: desconta a perda, marca insanidade e não deixa mexer na ficha alheia", () => {
  const faz = (perda, san, ...v) => { const m = nova("coc7e"), fid = m.aplicar("a", { a: "ficha.nova", nome: "Ana" })[0].fid, f = m.e.fichas[fid]; f.recursos.san = { v: san, max: 99 }; m.rng = fila(...v); m.aplicar("a", { a: "sanidade", fid, perda, canal: "geral" }); return { f, m, ult: m.e.chat.filter((x) => x.tipo === "rolagem").pop(), avisos: m.e.chat.filter((x) => x.tipo === "aviso").map((x) => x.texto).join(" ") }; };
  let r = faz("0/1d6", 50, de(5, 10), de(3, 10), 0.99); assert([50, 44].includes(r.f.recursos.san.v)); // conforme a ordem dos dados do d100
  for (let i = 0; i < 300; i++) { r = faz("1/1d6", 50, Math.random(), Math.random(), Math.random(), Math.random()); const p = 50 - r.f.recursos.san.v, passou = r.ult.res.total <= 50 && r.ult.res.total < 96; if (passou) assert.equal(p, 1); else assert(p >= 1 && p <= 6, String(p)); if (r.ult.res.total === 100) assert.equal(p, 6); if (p >= 5) assert(/loucura/.test(r.avisos)); assert(r.ult.leitura.detalhe.includes(`Sanidade: ${r.f.recursos.san.v}`)); }
  r = faz("10/10", 6, 0.5); assert.equal(r.f.recursos.san.v, 0); assert(r.f.condicoes.includes("Insanidade permanente"));
  const m = nova(), fid = m.aplicar("a", { a: "ficha.nova", nome: "Ana" })[0].fid; for (const p of ["", "x", "1d6", "1/2/3", "99999999d9/1", null, {}]) assert.throws(() => m.aplicar("a", { a: "sanidade", fid, perda: p }), undefined, String(p)); assert.throws(() => m.aplicar("b", { a: "sanidade", fid, perda: "0/1" }));
  const d = nova("dnd5e"), fd = d.aplicar("a", { a: "ficha.nova", nome: "X" })[0].fid; assert.throws(() => d.aplicar("a", { a: "sanidade", fid: fd, perda: "0/1" }));
});
t("mestre põe monstros: fichas numeradas, peças escondidas, e nada chega aos jogadores", () => {
  const m = nova(), ev = m.aplicar("mestre", { a: "monstro.por", id: "carnical", qtd: 3, mapa: true, x: 5, y: 5 }); assert.equal(ev[0].para, "mestre"); assert.equal(ev[0].mapa, true); assert.equal(ev[0].fids.length, 3);
  const fs = ev[0].fids.map((i) => m.e.fichas[i]); assert.deepEqual(fs.map((f) => f.nome), ["Carniçal 1", "Carniçal 2", "Carniçal 3"]); assert(fs.every((f) => f.criatura && f.recursos.pv && f.ataques.length && f.sanidade && f.dono === "mestre"));
  const ps = m.e.mapa.pecas; assert(ps.every((p) => p.oculta)); for (const p of ps) for (const q of ps) assert(p === q || p.x >= q.x + q.tam || q.x >= p.x + p.tam || p.y >= q.y + q.tam || q.y >= p.y + p.tam, "peças uma em cima da outra");
  assert.equal(m.aplicar("mestre", { a: "monstro.por", id: "carnical" })[0].fids.map((i) => m.e.fichas[i].nome)[0], "Carniçal 4"); const v = JSON.stringify(m.visao("a")); assert(!/carni/i.test(v)); assert(!tem(m.visao("a"), "monstros")); assert(Array.isArray(m.visao("mestre").monstros));
  // mostrar a peça não entrega a ficha
  m.aplicar("mestre", { a: "peca.editar", id: ps[0].id, oculta: false }); const va = m.visao("a"), t1 = JSON.stringify(va); assert(t1.includes("Carniçal 1")); assert(!/Morder|sanidade|ataques|criatura":"Carni/.test(t1), t1.slice(0, 900));
  for (const a of [{ a: "monstro.por", id: "carnical" }, { a: "monstro.salvar", monstro: { nome: "X" } }, { a: "monstro.tirar", id: "x" }, { a: "classe.salvar", classe: { nome: "X" } }, { a: "classe.tirar", id: "x" }]) assert.throws(() => m.aplicar("a", a), undefined, a.a);
  assert.throws(() => m.aplicar("mestre", { a: "monstro.por", id: "nao-existe" }));
  // iniciativa, vida, perícia e ataque da ficha de monstro funcionam
  const f = fs[0]; m.aplicar("mestre", { a: "turno.abrir" }); m.aplicar("mestre", { a: "turno.iniciativa", fid: f.id, vars: Sistemas.iniciativaDaFicha("coc7e", f) }); assert.equal(m.e.turnos.ordem.length, 1); m.aplicar("mestre", { a: "ficha.soma", fid: f.id, k: "pv", n: -3 }); assert.equal(f.recursos.pv.v, f.recursos.pv.max - 3);
  m.aplicar("mestre", { a: "ficha.campo", fid: f.id, campo: ["pericias", "natacao"], valor: 40 }); assert.equal(f.pericias.natacao, 40); m.aplicar("mestre", { a: "ficha.campo", fid: f.id, campo: ["pericias", "natacao"], valor: null }); assert(!tem(f.pericias, "natacao"));
  m.aplicar("mestre", { a: "rolar", canal: "mestre", fid: f.id, formula: Acervo.danoDe(f, f.ataques[0]), rotulo: "Dano", dano: true }); assert(/de dano/.test(m.e.chat.pop().leitura.rotulo));
});
t("monstro criado pelo mestre: guarda, edita, copia para a mesa e limpa o que não presta", () => {
  for (const sid of ["coc7e", "dnd5e", "fate_core", "livre"]) {
    const m = nova(sid), at = Sistemas.obter(sid).ficha.atributos[0] || Sistemas.obter("dnd5e").ficha.atributos[0], vale = !!Sistemas.obter(sid).ficha.atributos.length;
    m.aplicar("mestre", { a: "monstro.salvar", monstro: { nome: "  Cão da névoa ", tam: 99, desc: "a".repeat(5000), atributos: { [at.id]: "12", inventado: 3, __proto__: 1 }, recursos: { pv: "7", x: 1 }, pericias: { constructor: 5 }, outros: { lixo: "x" }, ataques: [{ nome: "Morder", valor: "45", dano: "1d6" }, { dano: "1d4" }, null, 7], extras: [{ nome: "Olfato", valor: "Fareja" }, {}], sanidade: "0/1D4", boneco: { criatura: "cao", cor1: "red", cor2: "#112233", x: 1 } } });
    const x = m.e.monstros[0]; assert.equal(x.nome, "Cão da névoa"); assert.equal(x.tam, 5); assert.equal(x.desc.length, 1000); assert.deepEqual(x.atributos, vale ? { [at.id]: 12 } : {}); assert.equal(x.ataques.length, 1); assert.equal(x.extras.length, 1); assert.equal(x.sanidade, "0/1d4"); assert.equal(x.boneco.criatura, "cao"); assert(/^#/.test(x.boneco.cor1)); assert.deepEqual(Object.keys(x.outros), []);
    m.aplicar("mestre", { a: "monstro.salvar", id: x.id, monstro: { ...x, nome: "Cão" } }); assert.equal(m.e.monstros.length, 1); const [ev] = m.aplicar("mestre", { a: "monstro.por", id: x.id, mapa: true, x: 29, y: 29 }), f = m.e.fichas[ev.fids[0]], p = m.e.mapa.pecas[0]; assert.equal(f.nome, "Cão"); assert(p.x + p.tam <= m.e.mapa.cols && p.y + p.tam <= m.e.mapa.lins);
    f.atributos[at.id] = 1; assert.equal(m.e.monstros[0].atributos[at.id], vale ? 12 : undefined, "a ficha não pode mexer no modelo"); m.aplicar("mestre", { a: "monstro.tirar", id: x.id }); assert.equal(m.e.monstros.length, 0); assert(m.e.fichas[f.id]);
    assert.throws(() => m.aplicar("mestre", { a: "monstro.salvar", monstro: { nome: " " } })); assert.throws(() => m.aplicar("mestre", { a: "monstro.salvar" }));
  }
});
t("classe criada pelo mestre chega a todos, só no sistema dela", () => {
  const m = nova(); m.aplicar("mestre", { a: "classe.salvar", classe: { nome: "Coveiro", visual: "inexistente", desc: "Enterra gente.", pericias: ["encontrar", "encontrar", "x", "escutar"], credito: [60, 10], formula: "__proto__" } });
  const c = m.visao("a").mesa.classes[0]; assert.deepEqual([c.nome, c.visual, c.pericias, c.credito, c.formula], ["Coveiro", "aventureiro", ["encontrar", "escutar"], [60, 60], "edu4"]);
  m.aplicar("mestre", { a: "classe.salvar", id: c.id, classe: { ...c, nome: "Coveira" } }); assert.equal(m.e.classes.length, 1); assert.equal(m.e.classes[0].nome, "Coveira");
  m.aplicar("mestre", { a: "mesa.config", sistemaId: "dnd5e" }); assert.equal(m.visao("a").mesa.classes.length, 0); m.aplicar("mestre", { a: "mesa.config", sistemaId: "coc7e" }); m.aplicar("mestre", { a: "classe.tirar", id: c.id }); assert.equal(m.visao("a").mesa.classes.length, 0);
});
t("ataques: dono e mestre mexem, os outros não, e as armas prontas entram", () => {
  const m = nova(), fid = m.aplicar("a", { a: "ficha.nova", nome: "Ana" })[0].fid, f = m.e.fichas[fid]; let q = f.ataques.length;
  for (const [, l] of Acervo.armas("coc7e")) for (const w of l) { if (w.pericia) assert(pers.includes(w.pericia), w.nome); if (w.dano) Dados.rolar(Acervo.danoDe({ outros: { dano_extra: "1d4" } }, w)); }
  m.aplicar("a", { a: "ataque.por", fid, ataque: Acervo.armas("coc7e")[0][1][3] }); assert.equal(f.ataques.length, ++q); const at = f.ataques[q - 1]; m.aplicar("mestre", { a: "ataque.por", fid, ataque: { ...at, nome: "Faca velha" } }); assert.equal(f.ataques.length, q); assert.equal(f.ataques[q - 1].nome, "Faca velha"); assert.equal(f.ataques[q - 1].id, at.id);
  assert.throws(() => m.aplicar("b", { a: "ataque.por", fid, ataque: { nome: "X" } })); assert.throws(() => m.aplicar("b", { a: "ataque.tirar", fid, id: at.id })); assert.throws(() => m.aplicar("a", { a: "ataque.por", fid, ataque: { nome: "" } })); m.aplicar("a", { a: "ataque.tirar", fid, id: at.id }); assert.equal(f.ataques.length, q - 1);
});
t("mesa e fichas guardadas antes desta versão abrem completas", () => {
  const m = nova(), fid = m.aplicar("a", { a: "ficha.nova", nome: "Ana" })[0].fid, e = JSON.parse(JSON.stringify(m.e)), f = e.fichas[fid]; e.versao = 2; delete e.classes; delete e.monstros; delete f.ataques; for (const k of ["esquivar", "mythos"]) delete f.pericias[k]; delete f.outros.mov; f.recursos.pv.v = 3;
  const m2 = new Mesa(e), g = m2.e.fichas[fid]; assert.deepEqual([m2.e.versao, g.ataques, m2.e.classes, m2.e.monstros, g.recursos.pv.v], [3, [], [], [], 3]); for (const p of pers) assert(tem(g.pericias, p), p); for (const o of coc.ficha.outros) assert(tem(g.outros, o.id), o.id); m2.visao("a"); m2.visao("mestre");
});
t("testes de experiência e acesso de loucura", () => {
  const ver = (id, vars, ...v) => { const r = coc.rolagens.find((x) => x.id === id), res = Dados.rolar(r.formula, { vars, rng: fila(...v) }); return Sistemas.ler("coc7e", id, res, vars); };
  assert(ver("loucura", {}, 0.35, 0.65).rotulo); assert(ver("melhoria", { alvo: 40 }, 0.9, 0.9, 0.5).rotulo); assert(ver("melhoria", { alvo: 90 }, 0.1, 0.1, 0.5).rotulo);
});
t("o desastre olha o número que a dificuldade pede", () => {
  const ver = (d, dificuldade, alvo = 55) => { const r = coc.rolagens.find((x) => x.id === "teste"), vars = { alvo, dificuldade }, res = Dados.rolar(r.formula, { vars, rng: fila(de(d, 100)) }); return Sistemas.ler("coc7e", "teste", res, vars).nivel; };
  assert.equal(ver(97, 1), "falha"); assert.equal(ver(97, 2), "desastre"); assert.equal(ver(97, 3), "desastre"); assert.equal(ver(100, 1), "desastre"); assert.equal(ver(97, 1, 45), "desastre");
});
t("a melhoria de EDU e Sorte para em 99, a de perícia não", () => {
  const ver = (id, alvo, ...v) => { const r = coc.rolagens.find((x) => x.id === id), res = Dados.rolar(r.formula, { vars: { alvo }, rng: fila(...v) }); return Sistemas.ler("coc7e", id, res, { alvo }); };
  assert.match(ver("melhoria_edu", 95, de(98, 100), de(8, 10)).rotulo, /99/); assert.equal(ver("melhoria_edu", 97, de(96, 100), de(8, 10)).nivel, "falha"); assert.match(ver("melhoria", 97, de(96, 100), de(8, 10)).detalhe, /105/);
});
t("a idade rola melhorias de Educação à vista da mesa", () => {
  const m = nova("coc7e", fila(de(90, 100), de(4, 10), de(10, 100))), ev = m.aplicar("a", { a: "educacao.melhorar", valor: 60, idade: 44 });
  assert.deepEqual(ev, [{ tipo: "educacao", para: "a", valor: 64 }]); assert.match(JSON.stringify(m.e.chat), /2 melhorias de Educação: de 60 para 64/);
  assert.throws(() => m.aplicar("a", { a: "educacao.melhorar", valor: 60, idade: 17 }), /20 anos/); assert.throws(() => nova("dnd5e").aplicar("a", { a: "educacao.melhorar", valor: 60, idade: 44 }));
  assert.deepEqual([17, 25, 40, 55, 60, 88].map(Acervo.melhoriasDeEdu), [0, 1, 2, 3, 4, 4]);
});
t("Esquivar e Língua nativa saem dos atributos mesmo quando iguais ao padrão do sistema", () => {
  const m = nova(), faz = (pericias) => m.e.fichas[m.aplicar("a", { a: "ficha.nova", nome: "Ana", atributos: { des: 60, edu: 70 }, pericias })[0].fid].pericias;
  assert.equal(faz({ esquivar: 25 }).esquivar, 30); assert.equal(faz({ esquivar: 45 }).esquivar, 45); assert.equal(faz({ lingua_nativa: 50 }).lingua_nativa, 70);
});
t("a insanidade indefinida soma as perdas do mesmo dia de jogo", () => {
  const m = nova(), fid = m.aplicar("a", { a: "ficha.nova", nome: "Ana" })[0].fid, f = m.e.fichas[fid]; f.recursos.san = { v: 50, max: 99 };
  const perde = () => m.aplicar("a", { a: "sanidade", fid, perda: "4/4" });
  perde(); perde(); assert(!/indefinida/.test(JSON.stringify(m.e.chat))); perde(); assert.match(JSON.stringify(m.e.chat), /perdeu 12 de Sanidade no mesmo dia/); assert(f.sanDia.avisou);
  assert.throws(() => m.aplicar("a", { a: "dia.novo" })); m.aplicar("mestre", { a: "dia.novo" }); assert.equal(f.sanDia, null); perde(); assert.equal(f.sanDia.foi, 4);
});
t("o dano de um monstro escondido não conta o nome dele", () => {
  const m = nova(), l = Acervo.monstros("coc7e"), fid = m.aplicar("mestre", { a: "monstro.por", id: l[0].id, mapa: true })[0].fids[0], f = m.e.fichas[fid], pc = m.e.mapa.pecas.find((p) => p.fid === fid);
  const rola = () => { m.aplicar("mestre", { a: "rolar", fid, formula: "1d6", rotulo: "Dano: " + f.nome, canal: "geral", dano: true }); return m.mensagens("a").slice(-1)[0]; };
  pc.oculta = true; let r = rola(); assert(!JSON.stringify(r).includes(f.nome), JSON.stringify(r)); assert.equal(r.rotulo, "Dano");
  pc.oculta = false; r = rola(); assert.equal(r.nome, f.nome);
});
t("monstro grande continua grande quando a peça sai da ficha", () => {
  const g = Acervo.monstros("coc7e").find((x) => x.tam > 1), m = nova(), fid = m.aplicar("mestre", { a: "monstro.por", id: g.id })[0].fids[0];
  m.aplicar("mestre", { a: "peca.nova", fid, x: 3, y: 3 }); assert.equal(m.e.mapa.pecas.find((p) => p.fid === fid).tam, g.tam);
});
t("dano extra mal escrito na ficha não derruba o ataque", () => {
  for (const dx of ["1d", "d", "+-", "abc", "1d4d6", "--2"]) { const f = { outros: { dano_extra: dx } }; Dados.rolar(Acervo.danoDe(f, { dano: "1d6+DX" }), {}); Dados.rolar(Acervo.danoExtremo(f, { dano: "1d6+DX", empala: true }), {}); }
});
t("as regras resumidas não têm travessão nem campo vazio", () => { const l = Acervo.regras("coc7e"); assert(l.length >= 14); for (const [a, b] of l) { assert(a && b.length); for (const x of b) assert(x && !/[–—]/.test(x), x); } assert(!/[–—]/.test(JSON.stringify([Acervo.classes("coc7e"), Acervo.monstros("coc7e"), Acervo.armas("coc7e")]))); });
console.log(`acervo: ${n} testes passaram`);
