"use strict";
const assert = require("assert");
const { Mesa, novoEstado } = require("../js/mesa.js");
const Sistemas = require("../js/sistemas.js");
let n = 0; const t = (nome, f) => { try { f(); n++; } catch (e) { console.error("FALHOU:", nome, "\n", e); process.exitCode = 1; } };
const nova = (s = "dnd5e") => { const m = new Mesa(novoEstado({ nome: "T", mestre: "M", sistemaId: s, codigo: "X" })); m.entrar("a", "Ana"); m.entrar("b", "Bia"); return m; };
const recusa = (f, re) => assert.throws(f, re);
const fichaDe = (m, quem, nome = "F") => m.aplicar(quem, { a: "ficha.nova", nome })[0].fid;

t("no máximo 6 jogadores, trancada e removido", () => {
  const m = nova(); for (const p of ["c", "d", "e", "f"]) m.entrar(p, p);
  recusa(() => m.entrar("g", "g"), /6 jogadores/);
  assert.equal(new Set(Object.values(m.e.jogadores).map((j) => j.cor)).size, 6);
  m.aplicar("mestre", { a: "jogador.remover", pid: "f" }); recusa(() => m.entrar("f", "f"), /retirou/);
  m.aplicar("mestre", { a: "mesa.config", trancada: true }); recusa(() => m.entrar("h", "h"), /trancada/);
  assert.equal(m.entrar("a", "Ana 2"), false);
});
t("chat privado não vaza para outro jogador", () => {
  const m = nova();
  m.aplicar("a", { a: "chat", canal: "mestre", texto: "segredo da Ana" });
  m.aplicar("a", { a: "chat", canal: "b", texto: "tentando falar com b" });
  m.aplicar("mestre", { a: "chat", canal: "a", texto: "resposta" });
  m.aplicar("mestre", { a: "rolar", formula: "1d20", canal: "mestre" });
  const b = JSON.stringify([m.mensagens("b"), m.visao("b")]);
  for (const s of ["segredo", "tentando", "resposta", "rolagem"]) assert(!b.includes(s), s);
  assert.equal(m.mensagens("a").filter((x) => x.canal === "a").length, 3);
  assert(!JSON.stringify(m.mensagens("a")).includes('"rolagem"'));
});
t("anexo privado só abre para quem recebeu", () => {
  const m = nova(), id = "ab".repeat(16);
  m.aplicar("mestre", { a: "chat", canal: "a", anexo: { id, nome: "mapa.png", tipo: "image/png", tam: 10 } });
  assert(m.podeVerArquivo("a", id)); assert(!m.podeVerArquivo("b", id));
});
t("jogador só mexe no que é dele", () => {
  const m = nova(), fa = fichaDe(m, "a", "Aria"), fm = fichaDe(m, "mestre", "Ogro");
  recusa(() => m.aplicar("b", { a: "ficha.campo", fid: fa, campo: ["nome"], valor: "x" }), /não é sua/);
  recusa(() => m.aplicar("b", { a: "item.por", fid: fa, item: { nome: "x" } }), /não é sua/);
  recusa(() => m.aplicar("a", { a: "rolar", formula: "1d20", fid: fm }), /não é sua/);
  for (const a of ["turno.abrir", "mapa.config", "peca.nova", "audio", "efeito", "cena", "jogador.remover", "ficha.dono"]) recusa(() => m.aplicar("a", { a }), /Só o mestre/);
  m.aplicar("mestre", { a: "peca.nova", fid: fm }); const p = m.e.mapa.pecas[0];
  recusa(() => m.aplicar("a", { a: "peca.mover", id: p.id, x: 1, y: 1 }), /não é sua/);
  recusa(() => m.aplicar("zz", { a: "chat", texto: "oi" }), /não está/);
  recusa(() => m.aplicar("a", { a: "constructor" }), /desconhecido/); recusa(() => m.aplicar("a", { a: "__proto__" }), /desconhecido/);
});
t("campos perigosos são barrados", () => {
  const m = nova(), f = fichaDe(m, "a");
  for (const k of ["__proto__", "constructor", "naoexiste"]) recusa(() => m.aplicar("a", { a: "ficha.campo", fid: f, campo: ["atributos", k], valor: 1 }), /inválido/);
  recusa(() => m.aplicar("a", { a: "ficha.campo", fid: f, campo: ["dono"], valor: "b" }), /inválido/);
  recusa(() => m.aplicar("a", { a: "ficha.campo", fid: "__proto__", campo: ["nome"], valor: "b" }), /não existe/);
  assert.equal({}.polluted, undefined);
});
t("ficha do mestre e peças ocultas não chegam ao jogador", () => {
  const m = nova(), fm = fichaDe(m, "mestre", "Dragão secreto");
  m.aplicar("mestre", { a: "peca.nova", fid: fm, x: 3, y: 3, oculta: true });
  m.aplicar("mestre", { a: "turno.abrir" }); m.aplicar("mestre", { a: "turno.por", nome: "Dragão secreto", valor: 30, oculta: true });
  m.aplicar("mestre", { a: "mesa.config", notas: "Dragão secreto mora aqui" });
  assert(!JSON.stringify(m.visao("a")).includes("Dragão secreto")); assert.equal(m.visao("a").turnos.vez, "oculta");
  m.aplicar("mestre", { a: "peca.editar", id: m.e.mapa.pecas[0].id, oculta: false });
  assert.equal(m.visao("a").mapa.pecas.length, 1); assert.equal(m.visao("a").mapa.pecas[0].vida, undefined);
  m.aplicar("mestre", { a: "mapa.config", nevoa: true }); assert.equal(m.visao("a").mapa.pecas.length, 0);
  m.aplicar("mestre", { a: "mapa.nevoa", abrir: true, casas: [[3, 3]] }); assert.equal(m.visao("a").mapa.pecas.length, 1);
});
t("turnos: só passa quem está na vez, rodada avança, remover o atual", () => {
  const m = nova(), fa = fichaDe(m, "a", "Aria"), fb = fichaDe(m, "b", "Brum");
  recusa(() => m.aplicar("a", { a: "turno.iniciativa", fid: fa }), /não abriu/);
  m.aplicar("mestre", { a: "turno.abrir" });
  m.aplicar("a", { a: "turno.iniciativa", fid: fa }); m.aplicar("b", { a: "turno.iniciativa", fid: fb });
  const id = (f) => m.e.turnos.ordem.find((o) => o.fid === f).id;
  m.aplicar("mestre", { a: "turno.editar", id: id(fa), valor: 20 }); m.aplicar("mestre", { a: "turno.editar", id: id(fb), valor: 10 });
  m.aplicar("mestre", { a: "turno.ir", id: id(fa) });
  recusa(() => m.aplicar("b", { a: "turno.passar" }), /sua vez/);
  m.aplicar("a", { a: "turno.passar" }); m.aplicar("b", { a: "turno.passar" });
  assert.equal(m.e.turnos.rodada, 2); assert.equal(m.vezAtual().fid, fa);
  m.aplicar("mestre", { a: "turno.tirar", id: id(fa) }); assert.equal(m.vezAtual().fid, fb);
  m.aplicar("b", { a: "ficha.apagar", fid: fb }); assert.equal(m.e.turnos.vez, null);
});
t("inventário: criar, editar, entregar", () => {
  const m = nova(), fa = fichaDe(m, "a", "Aria"), fb = fichaDe(m, "b", "Brum");
  m.aplicar("a", { a: "item.por", fid: fa, item: { nome: "Poção", qtd: 3, peso: 0.5 } });
  const i = m.e.fichas[fa].inventario[0];
  m.aplicar("a", { a: "item.dar", fid: fa, id: i.id, para: fb, qtd: 2 });
  assert.equal(m.e.fichas[fa].inventario[0].qtd, 1); assert.equal(m.e.fichas[fb].inventario[0].qtd, 2);
  m.aplicar("a", { a: "item.dar", fid: fa, id: i.id, para: fb, qtd: 99 });
  assert.equal(m.e.fichas[fa].inventario.length, 0); assert.equal(m.e.fichas[fb].inventario[0].qtd, 3);
});
t("ficha e rolagem funcionam em todos os sistemas", () => {
  for (const s of Sistemas.lista) {
    const m = nova(s.id), f = fichaDe(m, "a", "Teste");
    for (const r of s.rolagens) m.aplicar("a", { a: "rolar", rolagem: r.id, fid: f });
    m.aplicar("mestre", { a: "turno.abrir" }); m.aplicar("a", { a: "turno.iniciativa", fid: f, valor: 5 });
    assert.equal(m.e.turnos.ordem.length, 1, s.id); JSON.parse(JSON.stringify(m.visao("b")));
  }
});
t("fórmula maliciosa é recusada sem travar", () => {
  const m = nova();
  for (const f of ["999999d6", "1d", "((((", "a".repeat(5000), "1d6!>=".repeat(40), ""]) recusa(() => m.aplicar("a", { a: "rolar", formula: f }), /./);
});
t("baralho não repete carta até acabar", () => {
  const m = nova(); for (let i = 0; i < 54; i++) m.aplicar("a", { a: "carta" });
  assert.equal(new Set(m.e.chat.filter((x) => x.tipo === "carta").map((x) => x.carta)).size, 54);
});
t("youtube só aceita id válido", () => {
  const m = nova(); recusa(() => m.aplicar("mestre", { a: "audio", video: "x\"><script>" }), /inválido/);
  m.aplicar("mestre", { a: "audio", video: "dQw4w9WgXcQ", tocando: true }); assert(m.e.audio.tocando);
});
t("personagem secreto do mestre não aparece na ordem nem no aviso de entrega", () => {
  const m = nova(), v = fichaDe(m, "mestre", "VILAO"), l = fichaDe(m, "a", "Lira");
  m.aplicar("mestre", { a: "peca.nova", fid: v, x: 1, y: 1, oculta: true }); m.aplicar("mestre", { a: "turno.abrir" }); m.aplicar("mestre", { a: "turno.iniciativa", fid: v });
  m.aplicar("a", { a: "item.por", fid: l, item: { nome: "Anel", qtd: 1 } }); m.aplicar("mestre", { a: "item.dar", fid: l, id: m.e.fichas[l].inventario[0].id, para: v, qtd: 1 });
  assert(!JSON.stringify([m.visao("a"), m.mensagens("a")]).includes("VILAO"));
  m.aplicar("mestre", { a: "peca.editar", id: m.e.mapa.pecas[0].id, oculta: false }); assert.equal(m.visao("a").turnos.ordem.length, 1);
  m.aplicar("mestre", { a: "mapa.config", nevoa: true }); assert.equal(m.visao("a").turnos.ordem.length, 0);
});
t("personagem do mestre sem peça no mapa fica fora da ordem até ele mostrar", () => {
  const m = nova(), v = fichaDe(m, "mestre", "VILAO"); m.aplicar("mestre", { a: "turno.abrir" }); m.aplicar("mestre", { a: "turno.iniciativa", fid: v });
  assert(!JSON.stringify(m.visao("a")).includes("VILAO")); assert.equal(m.visao("mestre").turnos.ordem[0].oculta, true);
  m.aplicar("mestre", { a: "turno.editar", id: m.e.turnos.ordem[0].id, oculta: false }); assert.equal(m.visao("a").turnos.ordem.length, 1);
  m.aplicar("mestre", { a: "turno.encerrar" }); m.aplicar("mestre", { a: "peca.nova", fid: v, x: 1, y: 1, oculta: true }); m.aplicar("mestre", { a: "turno.abrir" }); m.aplicar("mestre", { a: "turno.iniciativa", fid: v });
  m.aplicar("mestre", { a: "peca.apagar", id: m.e.mapa.pecas[0].id }); assert(!JSON.stringify(m.visao("a").turnos).includes("VILAO"));
});
t("voltar um turno não sorteia cartas de novo; monstro avulso fica no meio dos grupos", () => {
  let m = nova("savage_worlds"); for (const [q, n] of [["a", "Lira"], ["b", "Brok"]]) fichaDe(m, q, n); m.aplicar("mestre", { a: "turno.abrir" }); for (const f of Object.values(m.e.fichas)) m.aplicar(f.dono, { a: "turno.iniciativa", fid: f.id });
  const anda = (p) => m.aplicar("mestre", { a: "turno.andar", passo: p }), o = () => JSON.stringify(m.e.turnos.ordem); anda(1); anda(1); const antes = o(); anda(-1); assert.equal(m.e.turnos.rodada, 1); anda(1); assert.equal(m.e.turnos.rodada, 2); assert.equal(o(), antes);
  m = nova("olddragon2"); const f = fichaDe(m, "a", "Passa"); m.aplicar("mestre", { a: "turno.abrir" }); m.aplicar("a", { a: "turno.iniciativa", fid: f, vars: { alvo: 20 } }); m.aplicar("mestre", { a: "turno.por", nome: "Ogro", valor: 10 }); assert.equal(m.e.turnos.ordem[0].nome, "Passa");
});
t("somas, limites e campos estranhos", () => {
  const m = nova(), f = fichaDe(m, "a"), r = () => m.e.fichas[f].recursos.pv;
  for (let i = 0; i < 3; i++) m.aplicar("a", { a: "ficha.soma", fid: f, k: "pv", n: -1 }); assert.equal(r().v, 7);
  m.aplicar("a", { a: "ficha.soma", fid: f, k: "pv", n: 50 }); assert.equal(r().v, 10);
  m.aplicar("a", { a: "ficha.soma", fid: f, k: "espacos_magia", n: -5 }); assert.equal(m.e.fichas[f].recursos.espacos_magia.v, 0);
  for (const k of ["toString", "valueOf", "hasOwnProperty"]) { recusa(() => m.aplicar("a", { a: "ficha.campo", fid: f, campo: ["recursos", k, "v"], valor: 1 }), /inválido/); recusa(() => m.aplicar("a", { a: "ficha.campo", fid: f, campo: ["atributos", k], valor: 1 }), /inválido/); recusa(() => m.aplicar("a", { a: "ficha.soma", fid: f, k, n: 1 }), /inválido/); }
  recusa(() => m.aplicar("a", { a: "ficha.campo", fid: f, campo: ["retrato"], valor: ["ab".repeat(16)] }), /inválida/);
  recusa(() => m.aplicar("b", { a: "ficha.soma", fid: f, k: "pv", n: -1 }), /não é sua/);
});
t("nome repetido ganha número e retirar tranca a mesa", () => {
  const m = nova(); m.entrar("c", "ana"); m.entrar("d", "M"); assert.equal(m.e.jogadores.c.nome, "ana 2"); assert.equal(m.e.jogadores.d.nome, "M 2");
  m.entrar("a", "Ana"); assert.equal(m.e.jogadores.a.nome, "Ana");
  m.aplicar("mestre", { a: "jogador.remover", pid: "c" }); recusa(() => m.entrar("z", "ana"), /trancada/); assert.equal(m.entrar("a", "Ana"), false);
});
t("iniciativa: uma vez por jogador, cartas novas por rodada e ordem por grupos", () => {
  let m = nova("savage_worlds"), f = fichaDe(m, "a", "Lira"), g = fichaDe(m, "b", "Brok"); m.aplicar("mestre", { a: "turno.abrir" });
  m.aplicar("a", { a: "turno.iniciativa", fid: f, valor: 999 }); m.aplicar("b", { a: "turno.iniciativa", fid: g }); assert(m.e.turnos.ordem.every((o) => o.valor < 16));
  recusa(() => m.aplicar("a", { a: "turno.iniciativa", fid: f }), /já está/);
  assert.equal(m.e.turnos.vez, m.e.turnos.ordem[0].id);
  m.aplicar("mestre", { a: "turno.andar", passo: 1 }); m.aplicar("mestre", { a: "turno.andar", passo: 1 }); assert.equal(m.e.turnos.rodada, 2);
  const av = m.e.chat[m.e.chat.length - 1].texto; assert.match(av, /Rodada 2, cartas novas.*Lira.*Brok|Rodada 2, cartas novas.*Brok.*Lira/); assert(m.e.turnos.ordem[0].valor >= m.e.turnos.ordem[1].valor); assert.equal(m.e.turnos.vez, m.e.turnos.ordem[0].id);
  m = nova("olddragon2"); f = fichaDe(m, "a", "Passa"); g = fichaDe(m, "b", "Falha"); const o = fichaDe(m, "mestre", "Orc"); m.aplicar("mestre", { a: "turno.abrir" });
  m.aplicar("b", { a: "turno.iniciativa", fid: g, vars: { alvo: 0 } }); m.aplicar("mestre", { a: "turno.iniciativa", fid: o }); m.aplicar("a", { a: "turno.iniciativa", fid: f, vars: { alvo: 20 } });
  assert.deepEqual(m.e.turnos.ordem.map((x) => x.nome), ["Passa", "Orc", "Falha"]);
});
const Boneco = require("../js/boneco.js");
t("personagem nasce com visual, atributos e itens, e nada fora do catálogo entra", () => {
  const m = nova(), veneno = JSON.parse('{"classe":"__proto__","especie":"constructor","arma":"<img src=x>","roupa":["placas"],"pele":"red;x","cor1":"#ABCDEF","lixo":{"a":1},"cabelo":7}');
  const fid = m.aplicar("a", { a: "ficha.nova", nome: "Lira", boneco: { ...Boneco.padrao("mago"), especie: "elfo" }, resumo: "Elfa, Maga", atributos: { int: 99, for: "8", inventado: 5, des: "x" }, outros: { classe: "Mago", ca: "30", outro: "x" }, itens: ["Cajado", " ", 5, { a: 1 }] })[0].fid, f = m.e.fichas[fid];
  assert.deepEqual([f.boneco.classe, f.boneco.especie, f.resumo, f.atributos.int, f.atributos.for, f.atributos.des, f.outros.classe, f.outros.ca], ["mago", "elfo", "Elfa, Maga", 30, 8, 10, "Mago", "30"]);
  assert(!("inventado" in f.atributos) && !("outro" in f.outros)); assert.equal(f.inventario[0].nome, "Cajado"); assert(f.inventario[0].equipado);
  m.aplicar("a", { a: "ficha.campo", fid, campo: ["boneco"], valor: veneno }); const b = m.e.fichas[fid].boneco;
  assert.deepEqual(Object.keys(b).sort(), Object.keys(Boneco.padrao("guerreiro")).sort()); assert.deepEqual([b.classe, b.especie, b.arma, b.cor1], ["guerreiro", "humano", "espada", "#abcdef"]); assert.match(b.pele, /^#[0-9a-f]{6}$/);
  recusa(() => m.aplicar("b", { a: "ficha.campo", fid, campo: ["boneco"], valor: null }), /./);
  m.aplicar("a", { a: "ficha.campo", fid, campo: ["boneco"], valor: null }); assert.equal(m.e.fichas[fid].boneco, null);
});
t("o mesmo pedido de personagem não cria dois", () => {
  const m = nova(), p = { a: "ficha.nova", nome: "Lira", pedido: "abc-123-def" }, [x] = m.aplicar("a", p), [y] = m.aplicar("a", p); assert.equal(x.fid, y.fid); assert.equal(y.pedido, p.pedido); assert.equal(Object.keys(m.e.fichas).length, 1);
  assert.notEqual(m.aplicar("b", p)[0].fid, x.fid); m.aplicar("mestre", { a: "ficha.copiar", fid: x.fid }); assert.equal(Object.values(m.e.fichas).filter((f) => f.pedido === "a:abc-123-def").length, 1); assert(!JSON.stringify(m.visao("b").fichas[x.fid]).includes("abc-123"));
  for (const ruim of [7, { a: 1 }, "x", "a b c d e f g"]) { const n = Object.keys(m.e.fichas).length; m.aplicar("mestre", { a: "ficha.nova", nome: "N", pedido: ruim }); m.aplicar("mestre", { a: "ficha.nova", nome: "N", pedido: ruim }); assert.equal(Object.keys(m.e.fichas).length, n + 2); }
});
t("a miniatura aparece para a mesa, a do mestre escondida não", () => {
  const m = nova(), criar = (q, nome, classe) => m.aplicar(q, { a: "ficha.nova", nome, boneco: Boneco.padrao(classe) })[0].fid, l = criar("a", "Lira", "mago"), o = criar("mestre", "Orc", "barbaro");
  m.aplicar("a", { a: "peca.minha", fid: l, x: 1, y: 1 }); m.aplicar("mestre", { a: "peca.nova", fid: o, x: 3, y: 3, oculta: true }); m.aplicar("mestre", { a: "peca.nova", nome: "Baú", x: 5, y: 5, boneco: { classe: "monge" } });
  const v = m.visao("b"); assert.equal(v.fichas[l].boneco.classe, "mago"); assert(v.fichas[l].publica && !v.fichas[l].atributos); assert.deepEqual(v.mapa.pecas.map((p) => p.boneco.classe), ["mago", "monge"]); assert(!JSON.stringify(v).includes("barbaro"));
  const bau = m.e.mapa.pecas[2]; recusa(() => m.aplicar("b", { a: "peca.editar", id: bau.id, boneco: null }), /./); m.aplicar("mestre", { a: "peca.editar", id: bau.id, boneco: null }); assert.equal(bau.boneco, null);
  // mesa guardada antes das miniaturas continua abrindo
  delete m.e.fichas[l].boneco; for (const p of m.e.mapa.pecas) delete p.boneco; const velha = new Mesa(JSON.parse(JSON.stringify(m.e))); assert.equal(velha.visao("b").mapa.pecas[0].boneco, null); assert.equal(velha.visao("a").fichas[l].boneco || null, null);
});
t("atributos sorteados pela mesa, na frente de todos", () => {
  for (const [s, min, max] of [["dnd5e", 3, 18], ["olddragon2", 3, 18], ["coc7e", 15, 90], ["mork_borg", -3, 3]]) for (let i = 0; i < 40; i++) {
    const m = nova(s), [ev] = m.aplicar("a", { a: "atributos.sortear" }), l = Sistemas.obter(s).ficha.atributos;
    assert.deepEqual([ev.tipo, ev.para, ev.valores.length], ["atributos", "a", l.length]); for (const v of ev.valores) assert(v >= min && v <= max, s + " " + v);
    if (s === "coc7e") { assert(ev.valores.every((v) => v % 5 === 0)); assert(ev.valores[l.findIndex((x) => x.id === "tam")] >= 40); }
    const ult = m.mensagens("b").pop(); assert.match(ult.texto, /^Ana sorteou atributos/);
  }
  recusa(() => nova("fate_core").aplicar("a", { a: "atributos.sortear" }), /não são sorteados/);
  const m = nova(); m.aplicar("mestre", { a: "atributos.sortear" }); assert(!JSON.stringify(m.mensagens("a")).includes("sorteou"));
});
t("toda classe só usa peças que existem, em todos os sistemas", () => {
  for (const [id, c] of Object.entries(Boneco.CLASSES)) { for (const k of ["roupa", "cabeca", "arma", "outra", "costas", "efeito"]) for (const p of c[k]) assert(p in Boneco.PECAS[k], `${id} ${k} ${p}`); assert.deepEqual([...c.ordem].sort(), ["car", "con", "des", "for", "int", "sab"]); assert.deepEqual(Boneco.limpar(Boneco.padrao(id)), Boneco.padrao(id)); for (let i = 0; i < 30; i++) { const b = Boneco.sortear(id); assert.deepEqual(Boneco.limpar(b), b); } }
  for (const s of Sistemas.lista) { const l = Boneco.classesDe(s.id); assert(l.length > 2, s.id); assert.equal(new Set(l.map((x) => x.id)).size, l.length, s.id); for (const x of l) assert(x.nome && Boneco.CLASSES[x.id], s.id); }
});
t("mesa antiga cresce uma vez só, pelo meio; tamanho escolhido e mapa com imagem ficam como estão", () => {
  const velha = (o) => { const e = novoEstado({ nome: "T", mestre: "M", sistemaId: "dnd5e", codigo: "X" }); e.versao = 1; Object.assign(e.mapa, { cols: 20, lins: 15, abertas: { "19,14": 1 }, pecas: [{ id: "p", x: 0, y: 14, tam: 1 }] }, o); return new Mesa(e).e; };
  const v = velha(); assert.deepEqual([v.mapa.cols, v.mapa.lins, v.mapa.pecas[0].x, v.mapa.pecas[0].y, v.mapa.abertas], [30, 30, 5, 21, { "24,21": 1 }]);
  const m = new Mesa(v); m.aplicar("mestre", { a: "mapa.config", cols: 20, lins: 15 }); assert.deepEqual([m.e.mapa.pecas[0].x, m.e.mapa.pecas[0].y], [5, 14]); assert.equal(new Mesa(m.e).e.mapa.cols, 20);
  assert.equal(velha({ cols: 24 }).mapa.lins, 15); assert.equal(velha({ imagem: "a".repeat(32) }).mapa.cols, 20);
  m.aplicar("mestre", { a: "mapa.config", cols: 30, lins: 30, centro: true }); m.aplicar("mestre", { a: "mapa.config", cols: 5, lins: 5, centro: true }); assert(m.e.mapa.pecas.every((p) => p.x >= 0 && p.y >= 0 && p.x < 5 && p.y < 5)); assert(Object.keys(m.e.mapa.abertas).every((k) => k.split(",").every((c) => c >= 0 && c < 5)));
});
t("mapa que encolhe não revela quem estava na névoa", () => {
  const m = nova(); m.aplicar("mestre", { a: "peca.nova", nome: "Goblin", x: 15, y: 3 }); m.aplicar("mestre", { a: "mapa.config", nevoa: true }); m.aplicar("mestre", { a: "mapa.nevoa", abrir: true, casas: [[15, 6], [15, 7]] }); assert.equal(m.visao("a").mapa.pecas.length, 0);
  m.aplicar("mestre", { a: "mapa.config", cols: 30, lins: 17, centro: true }); assert.equal(m.visao("a").mapa.pecas.length, 0); assert.equal(m.e.mapa.pecas[0].oculta, true);
  m.aplicar("mestre", { a: "mapa.config", nevoa: false }); assert.deepEqual(m.visao("a").mapa.abertas, {}); assert(Object.keys(m.visao("mestre").mapa.abertas).length);
});
t("pôr e tirar imagem de mapa não faz as peças andarem", () => {
  const m = nova(); m.aplicar("mestre", { a: "peca.nova", nome: "Baú", x: 15, y: 15 });
  for (let i = 0; i < 3; i++) { m.aplicar("mestre", { a: "mapa.config", cols: 30, lins: 17, centro: true }); m.aplicar("mestre", { a: "mapa.config", cols: 30, lins: 30, centro: true }); }
  assert.deepEqual([m.e.mapa.pecas[0].x, m.e.mapa.pecas[0].y], [15, 15]);
});
console.log(`mesa: ${n} testes passaram`);
