"use strict";
// Os três visuais da mesa: cada sistema cai num deles, nenhuma peça falta e nenhuma cor da fantasia sobra nos outros.
const assert = require("assert"), fs = require("fs"), path = require("path");
const Temas = require("../js/temas.js"), Sistemas = require("../js/sistemas.js"), { Mesa, novoEstado, FUNDOS, VISUAIS, CORES } = require("../js/mesa.js");
const raiz = path.join(__dirname, ".."), ler = (f) => fs.readFileSync(path.join(raiz, f), "utf8"), existe = (f) => fs.existsSync(path.join(raiz, f));
let n = 0; const t = (nome, f) => { try { f(); n++; } catch (e) { console.error("FALHOU:", nome, "\n", e); process.exitCode = 1; } };

t("cada sistema tem o seu visual", () => {
  assert.deepEqual(Temas.lista, VISUAIS);
  const por = {}; for (const s of Sistemas.lista) (por[Temas.de(s.id)] ||= []).push(s.id);
  assert.deepEqual(por.anos20.sort(), ["blades", "coc7e"]);
  assert.deepEqual(por.sombrio.sort(), ["cyberpunk_red", "genesys_swffg", "ordem_paranormal", "shadowrun6", "vtm5", "wod_classico"]);
  assert(por.fantasia.includes("dnd5e") && por.fantasia.includes("tormenta20") && por.fantasia.includes("livre"));
  for (const x of [undefined, "", "nada", "constructor", "__proto__"]) { assert.equal(Temas.de(x, x), "fantasia"); assert.equal(Temas.de("coc7e", x), "anos20"); }
  assert.equal(Temas.de("coc7e", "sombrio"), "sombrio"); assert.equal(Temas.de("dnd5e", "anos20"), "anos20");
});
t("o mestre escolhe o visual e todos recebem", () => {
  const m = new Mesa(novoEstado({ nome: "T", mestre: "M", sistemaId: "coc7e", codigo: "X", fundo: Temas.fundoDe("coc7e") })); m.entrar("a", "Ana");
  assert.equal(m.visao("a").mapa.fundo, "ladrilho"); assert.equal(m.visao("a").mesa.visual, "");
  m.aplicar("mestre", { a: "mesa.config", visual: "sombrio" }); assert.equal(m.visao("a").mesa.visual, "sombrio"); assert.equal(m.visao("mestre").mesa.visual, "sombrio");
  for (const v of ["neon", "constructor", 3, {}]) assert.throws(() => m.aplicar("mestre", { a: "mesa.config", visual: v }), /Visual/);
  assert.throws(() => m.aplicar("a", { a: "mesa.config", visual: "fantasia" })); assert.equal(m.e.visual, "sombrio");
  m.aplicar("mestre", { a: "mesa.config", visual: "" }); assert.equal(m.visao("a").mesa.visual, "");
  const velha = novoEstado({ nome: "V", mestre: "M", sistemaId: "dnd5e", codigo: "Y" }); for (const v of ["neon", 3, null, { toString: null }, ["sombrio"]]) { const c = novoEstado({ nome: "V", mestre: "M", sistemaId: "coc7e", codigo: "Y" }); c.visual = v; c.mapa.fundo = v; const q = new Mesa(c).visao("mestre"); assert.equal(q.mesa.visual, ""); assert.equal(q.mapa.fundo, "pergaminho"); assert.equal(Temas.de("coc7e", v), "anos20"); }
  delete velha.visual; assert.equal(new Mesa(velha).visao("mestre").mesa.visual, "");
  assert.equal(novoEstado({ nome: "V", mestre: "M", codigo: "Z", fundo: "lava" }).mapa.fundo, novoEstado({ nome: "V", mestre: "M", codigo: "Z" }).mapa.fundo);
});
t("todo piso existe no mapa, no estilo e na figura", () => {
  const mapa = ler("js/mapa.js"), css = ler("css/jogo.css"), app = ler("js/app.js");
  for (const f of FUNDOS) { assert(existe(`arte/t-${f}.webp`), f); assert(css.includes(`.f-${f} { background-image: url(../arte/t-${f}.webp)`), f); assert(new RegExp(`\\b${f}: \\{ cor:`).test(mapa), f); assert(new RegExp(`NOME_FUNDO = [^;]*\\b${f}:`).test(app), f); }
  for (const id of Temas.lista) assert(FUNDOS.includes(Temas.TEMAS[id].fundo), id);
});
t("nenhuma peça falta em arte/", () => {
  const soFantasia = /^(t-|capa|logo|cantos)/, base = fs.readdirSync(path.join(raiz, "arte")).filter((f) => f.endsWith(".webp") && !soFantasia.test(f));
  for (const id of ["anos20", "sombrio"]) for (const f of base) if (!(id === "anos20" && f === "bt-verde.webp")) assert(existe(Temas.TEMAS[id].pasta + f), id + " " + f); // o verde dos anos 1920 é o próprio botão forte
  for (const f of ["css/mesa.css", "css/jogo.css", "css/temas.css"]) for (const [, u] of ler(f).matchAll(/url\((\.\.\/[^)]+)\)/g)) assert(existe(path.join("css", u)), `${f}: ${u}`);
});
t("toda variável da fantasia tem valor próprio nos outros visuais", () => {
  const vars = (css, sel) => { const i = css.indexOf(sel + " {"); assert(i >= 0, sel); let k = css.indexOf("{", i), fundo = 0, aspas = false; const ini = k + 1; for (; k < css.length; k++) { const c = css[k]; if (c === '"') aspas = !aspas; if (aspas) continue; if (c === "{") fundo++; else if (c === "}" && !--fundo) break; } return new Set([...css.slice(ini, k).matchAll(/(?:^|[;\s])(--[a-z0-9]+):/g)].map((x) => x[1])); };
  const jogo = vars(ler("css/jogo.css"), ":root"), css = ler("css/temas.css"); assert(jogo.size >= 50);
  for (const id of ["anos20", "sombrio"]) { const v = vars(css, `[data-tema="${id}"]`); assert.deepEqual([...jogo, "--titulo"].filter((x) => !v.has(x)), [], id); }
  const chaves = (o) => Object.keys(o).sort(); for (const id of Temas.lista) { assert.deepEqual(chaves(Temas.TEMAS[id]), chaves(Temas.TEMAS.fantasia), id); for (const k of ["metal", "vida", "conta"]) assert.equal(Temas.TEMAS[id][k].length, Temas.TEMAS.fantasia[k].length); }
});
t("o nome de cada pessoa se lê no papel de qualquer mesa", () => {
  const lum = (c) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const antes = Temas.cores; for (const id of Temas.lista) { Temas.cores = Temas.TEMAS[id]; for (const c of [...CORES, "#33291f", "#6b625a", "#000000", "#ffffff"]) { const a = lum(Temas.legivel(c)), b = lum(Temas.cores.papel); assert((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) >= 4, `${id} ${c}`); } }
  assert.equal(Temas.legivel("red"), "red"); Temas.cores = antes;
});
console.log(`temas: ${n} grupos passaram`);
