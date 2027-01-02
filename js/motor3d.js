/* Motor 3D: abre os pacotes de modelos, constrói peças e personagens, calcula a luz das tochas e ensina os materiais a respeitar luz e névoa. */
(function (raiz) {
  "use strict";
  const T = raiz.THREE, P = raiz.Pecas3D, LUZ = 5, G = Math.PI / 180;
  const linear = Float32Array.from({ length: 256 }, (_, i) => { const v = i / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));

  // ---------- pacotes ----------
  async function abrir(url) {
    const r = await fetch(url); if (!r.ok) throw new Error("não veio " + url);
    const b = await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer(), n = new DataView(b).getUint32(0, true), cab = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)));
    return { ...cab, b, o: 4 + n };
  }
  // Vira listas soltas: posição, normal, cor e papel de cada ponto.
  function malha(pac, nome) {
    const m = pac.malhas[nome]; if (!m) return null;
    const q = new Uint16Array(pac.b, pac.o + m.p, m.n * 3), nr = new Int8Array(pac.b, pac.o + m.nr, m.n * 3), pos = new Float32Array(m.n * 3), nor = new Float32Array(m.n * 3);
    for (let i = 0; i < m.n * 3; i++) { pos[i] = m.min[i % 3] + q[i] / 65535 * m.tam[i % 3]; nor[i] = nr[i] / 127; }
    return { n: m.n, pos, nor, cor: new Uint8Array(pac.b, pac.o + m.c, m.n * 4), idx: new Uint16Array(pac.b, pac.o + m.x, m.i), j: m.j != null ? new Uint8Array(pac.b, pac.o + m.j, m.n * 4) : null, w: m.w != null ? new Uint8Array(pac.b, pac.o + m.w, m.n * 4) : null, osso: m.osso };
  }
  // ---------- formas ----------
  const PAPEL = { pele: 1, cabelo: 2, c1: 3, c2: 4 }, M = new T.Matrix4(), Q = new T.Quaternion(), EU = new T.Euler(), V = new T.Vector3(), UM = new T.Vector3(1, 1, 1);
  // Peça feita de formas vira o mesmo tipo de lista dos pacotes, com um degradê leve de cima para baixo, como o dos modelos prontos.
  function forma([t, cor, x, y, z, d, o]) {
    let g;
    if (t === "b") g = new T.BoxGeometry(d[0], d[1], d[2]);
    else if (t === "c") g = new T.CylinderGeometry(d[0], d[1], d[2], d[3]);
    else if (t === "e") { g = o.corte ? new T.SphereGeometry(d[0], 12, 5, 0, 6.2832, 0, 1.62) : o.n === 1 ? new T.IcosahedronGeometry(d[0], 0) : new T.SphereGeometry(d[0], d[0] > 0.3 ? 12 : 8, d[0] > 0.3 ? 8 : 6); g.scale(1, d[1], d[2]); }
    else g = new T.TorusGeometry(d[0], d[1], 6, 20, d[2] * G);
    M.compose(V.set(x, y, z), Q.setFromEuler(EU.set((o.rx || 0) * G, (o.ry || 0) * G, (o.rz || 0) * G)), UM); g.applyMatrix4(M);
    if (g.index && (t === "b" || d[3] < 7 || o.n === 1)) { const s = g.toNonIndexed(); s.computeVertexNormals(); g = s; }
    const n = g.attributes.position.count, pos = g.attributes.position.array, nor = g.attributes.normal.array, c = new Uint8Array(n * 4), idx = g.index ? g.index.array : Uint16Array.from({ length: n }, (_, i) => i);
    let a = 1e9, b = -1e9; for (let i = 0; i < n; i++) { a = Math.min(a, pos[i * 3 + 1]); b = Math.max(b, pos[i * 3 + 1]); }
    const pp = PAPEL[cor] || 0, k = pp ? [170, 170, 170] : hex(cor), alto = Math.max(1e-4, b - a);
    for (let i = 0; i < n; i++) { const f = o.e ? 1 : 0.8 + 0.3 * (pos[i * 3 + 1] - a) / alto; for (let j = 0; j < 3; j++) c[i * 4 + j] = Math.min(255, k[j] * f); c[i * 4 + 3] = o.e ? LUZ + 10 * pp : pp; }
    g.dispose(); return { n, pos: Float32Array.from(pos), nor: Float32Array.from(nor), cor: c, idx, forca: o.e || 0, brilha: o.vidro ? 2 : o.br ? 1 : 0, tom: o.k || 1 };
  }
  const formas = (l) => l.map(forma);

  // Une várias peças numa malha só. `tinta` troca os papéis pelas cores do personagem; `mat` leva cada peça ao lugar; `osso` prende a peça num osso.
  function unir(pecas, { tinta, esqueleto } = {}) {
    let n = 0, ni = 0; for (const p of pecas) { n += p.n; ni += p.idx.length; }
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), cor = new Float32Array(n * 3), bri = new Float32Array(n), idx = n > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), si = esqueleto && new Uint8Array(n * 4), sw = esqueleto && new Float32Array(n * 4);
    let a = 0, b = 0; const N = new T.Vector3();
    for (const p of pecas) {
      // média de brilho de cada papel nesta peça: a cor nova entra no meio do degradê que já existia
      const soma = {}, q = {}; for (let i = 0; i < p.n; i++) { const k = p.cor[i * 4 + 3]; if (k) { soma[k] = (soma[k] || 0) + p.cor[i * 4] * 0.3 + p.cor[i * 4 + 1] * 0.59 + p.cor[i * 4 + 2] * 0.11; q[k] = (q[k] || 0) + 1; } }
      for (let i = 0; i < p.n; i++) {
        V.fromArray(p.pos, i * 3); N.fromArray(p.nor, i * 3); if (p.mat) { V.applyMatrix4(p.mat); N.transformDirection(p.mat); } V.toArray(pos, (a + i) * 3); N.toArray(nor, (a + i) * 3);
        const k0 = p.cor[i * 4 + 3], aceso = k0 % 10 === LUZ, k = aceso ? Math.floor(k0 / 10) : k0, nova = k && (p.tinta && p.tinta[k] || tinta && tinta[k]);
        for (let j = 0; j < 3; j++) { let v = p.cor[i * 4 + j]; if (nova) { const l = p.cor[i * 4] * 0.3 + p.cor[i * 4 + 1] * 0.59 + p.cor[i * 4 + 2] * 0.11, f = aceso ? 1 : Math.max(0.55, Math.min(1.5, l / (soma[k0] / q[k0] || 1))); v = Math.min(255, nova[j] * f * (p.tom || 1)); } cor[(a + i) * 3 + j] = linear[Math.round(v)]; }
        bri[a + i] = aceso ? p.forca || 1 : -(p.brilha || 0);
        if (esqueleto) { if (p.j) for (let j = 0; j < 4; j++) { si[(a + i) * 4 + j] = p.j[i * 4 + j]; sw[(a + i) * 4 + j] = p.w[i * 4 + j] / 255; } else { si[(a + i) * 4] = p.osso; sw[(a + i) * 4] = 1; } }
      }
      for (let i = 0; i < p.idx.length; i++) idx[b + i] = p.idx[i] + a;
      a += p.n; b += p.idx.length;
    }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("normal", new T.BufferAttribute(nor, 3)); g.setAttribute("color", new T.BufferAttribute(cor, 3)); g.setAttribute("brilho", new T.BufferAttribute(bri, 1)); g.setIndex(new T.BufferAttribute(idx, 1));
    if (esqueleto) { g.setAttribute("skinIndex", new T.BufferAttribute(si, 4)); g.setAttribute("skinWeight", new T.BufferAttribute(sw, 4)); }
    return g;
  }

  // ---------- gente ----------
  const CORPO = { placas: "knight", malha: "knight", couro: "ladino", tunica: "mago", manto: "mago", peles: "barbaro", gibao: "ladino", quimono: "mago", nobre: "mago", sobretudo: "mago", jaqueta: "ladino", colete: "ladino", jaleco: "mago", traje: "knight", blindagem: "knight" };
  const METAL = { placas: "#a9b4bd", malha: "#878d95", traje: "#e3e6e6", blindagem: "#3d434d", colete: "#2f3328" }, COUROS = { colete: "#3b3a30", jaleco: "#4a5258", blindagem: "#22252b", traje: "#5a6068", sobretudo: "#3a2a20" };
  const PRONTAS = { espada: "1h_sword", espadao: "2h_sword", adaga: "knife", machado: "1h_axe", machadao: "2h_axe", besta: "2h_crossbow", cajado: "2h_staff", varinha: "1h_wand" };
  const SEGURA = { grimorio: "spellbook", escudo_redondo: "round_shield", escudo: "badge_shield", adaga: "solto_dagger" };
  const CABEM = { elmo_fechado: "knight_helmet", elmo_chifres: "skeleton_warrior_helmet", pontudo: "mage_hat" };
  const GESTO = { espadao: ["pronto", "corta2"], machadao: ["pronto", "gira"], lanca: ["pronto", "corta2"], foice: ["parado", "corta"], arco: ["parado", "atira2"], besta: ["parado", "atira2"], rifle: ["parado", "atira2"], espingarda: ["parado", "atira2"], pistola: ["parado", "atira"], laser: ["parado", "atira"], cajado: ["parado", "magia"], cristal: ["parado", "magia"], varinha: ["parado", "magia"], alaude: ["parado", "ergue"], nada: ["solto", "soco"] };
  const ALTURA = { anao: 0.86, pequenino: 0.76, orc: 1.1, elfo: 1.05, draconico: 1.08 }, LARGURA = { esguio: 0.9, curvo: 0.96, forte: 1.1, largo: 1.16 };
  const escuro = (c, k) => c.map((v) => v * k);
  let gente = null, ossos = null, clipes = null; const figuras = new Map();
  async function trazerGente(url) {
    if (gente) return gente;
    const g = await abrir(url); ossos = { lig: g.inv.map((v) => new T.Matrix4().fromArray(v).invert()), ind: Object.fromEntries(g.ossos.map((o, i) => [o.n, i])) };
    clipes = {};
    for (const [k, m] of Object.entries(g.mov)) {
      const nq = g.ossos.length, r = new Int16Array(g.b, g.o + m.r, m.q * nq * 4), t = new Float32Array(g.b, g.o + m.t, m.q * m.tb.length * 3), tempo = Float32Array.from({ length: m.q }, (_, i) => i / (m.q - 1) * m.dur), faixas = [];
      for (let b = 0; b < nq; b++) { const v = new Float32Array(m.q * 4); for (let i = 0; i < m.q; i++) for (let j = 0; j < 4; j++) v[i * 4 + j] = r[(i * nq + b) * 4 + j] / 32767; faixas.push(new T.QuaternionKeyframeTrack(g.ossos[b].n + ".quaternion", tempo, v)); }
      m.tb.forEach((b, c) => { const v = new Float32Array(m.q * 3); for (let i = 0; i < m.q; i++) for (let j = 0; j < 3; j++) v[i * 3 + j] = t[(i * m.tb.length + c) * 3 + j]; faixas.push(new T.VectorKeyframeTrack(g.ossos[b].n + ".position", tempo, v)); });
      clipes[k] = new T.AnimationClip(k, m.dur, faixas);
    }
    gente = g; return g;
  }
  function montarGente(b) {
    const chave = JSON.stringify(b); if (figuras.has(chave)) return figuras.get(chave);
    const c1 = hex(b.cor1), c2 = hex(b.cor2), esq = b.especie === "esqueleto", aut = b.especie === "automato", pele = aut ? [150, 162, 172] : hex(b.pele), corpo = CORPO[b.roupa] || "ladino";
    const tinta = { 1: pele, 2: hex(b.corCabelo), 3: b.roupa === "jaleco" ? [232, 236, 232] : b.roupa === "blindagem" ? escuro(c1, 0.8) : c1, 4: c2, 6: METAL[b.roupa] ? hex(METAL[b.roupa]) : null, 7: COUROS[b.roupa] ? hex(COUROS[b.roupa]) : null };
    const l = [], pega = (n, extra) => { const m = malha(gente, n); if (m) { if (m.osso != null && !m.j) m.mat = ossos.lig[m.osso]; l.push(Object.assign(m, extra)); } return m; };
    const poe = (fs, osso, antes) => { const i = ossos.ind[osso], mat = antes ? ossos.lig[i].clone().multiply(antes) : ossos.lig[i]; for (const f of formas(fs)) l.push(Object.assign(f, { osso: i, mat })); };
    const capuz = b.cabeca === "capuz"; if (b.especie === "draconico") tinta[1] = pele.map((v, i) => v * 0.35 + [52, 112, 78][i] * 0.65);
    if (esq) { const t = { knight: "esqg", mago: "esqm", ladino: "esql", barbaro: "esq" }[corpo]; pega(t + "_corpo"); pega(t + "_cabeca"); if (gente.malhas[t + "_manta"]) pega(t + "_manta"); if (capuz) pega("skeleton_rogue_hood"); }
    else {
      pega(corpo + "_corpo"); pega(capuz ? "cabeca_capuz" : "cabeca");
      const cobre = ["elmo", "elmo_fechado", "elmo_chifres", "tatico", "capuz", "bandana"].includes(b.cabeca), chapeu = ["aba", "fedora", "cartola", "pontudo"].includes(b.cabeca);
      if (!cobre && !aut && b.cabelo !== "careca" && b.especie !== "draconico") {
        const base = { curto: "cabelo_knight", espetado: chapeu ? "cabelo_knight" : null, medio: "cabelo_mago", longo: "cabelo_ladino", rabo: "cabelo_knight", trancas: "cabelo_ladino", coque: "cabelo_knight", cacheado: chapeu ? "cabelo_mago" : null, moicano: null }[b.cabelo];
        if (base) { pega(base); if (base !== "cabelo_knight" && !chapeu) pega("cabelo_knight"); } // os cabelos feitos para usar com chapéu não têm topo: o curto fecha a cabeça
        else if (["espetado", "cacheado"].includes(b.cabelo)) pega("cabelo_knight");
        if (P.CABELO[b.cabelo] && !(chapeu && ["espetado", "cacheado", "moicano", "coque"].includes(b.cabelo))) poe(P.CABELO[b.cabelo](), "head");
      } else if (cobre && !capuz && ["longo", "rabo", "trancas"].includes(b.cabelo)) poe(P.CABELO[b.cabelo](), "head");
      if (!aut && b.barba !== "nenhuma") { if (["cheia", "curta", "longa"].includes(b.barba)) { const m = pega("barba"); if (b.barba === "curta") { const o = ossos.lig[ossos.ind.head]; m.mat = new T.Matrix4().makeTranslation(0, 1.5, 0).multiply(new T.Matrix4().makeScale(0.97, 0.72, 0.97)).multiply(new T.Matrix4().makeTranslation(0, -1.5, 0)); void o; } } if (P.BARBA[b.barba]) poe(P.BARBA[b.barba](), "head"); }
      if (P.ROSTO[b.rosto]) poe(P.ROSTO[b.rosto](), "head");
      if (P.ESPECIE[b.especie] && !(b.cabeca === "elmo_fechado")) poe(P.ESPECIE[b.especie](), "head");
      if (P.ROUPA[b.roupa]) for (const [osso, l2] of Object.entries(P.ROUPA[b.roupa]())) { const i = ossos.ind[osso]; for (const f of formas(l2)) l.push(Object.assign(f, { osso: i })); }
      if (["felino", "infernal", "draconico"].includes(b.especie)) poe(P.COSTAS.rabo(), "chest");
    }
    if (CABEM[b.cabeca]) { if (b.cabeca === "pontudo") pega("mage_hat"); else pega(CABEM[b.cabeca], b.cabeca === "elmo_fechado" ? { tinta: { 6: null } } : undefined); }
    else if (P.CABECA[b.cabeca]) poe(P.CABECA[b.cabeca](), "head");
    if (PRONTAS[b.arma]) pega(PRONTAS[b.arma]); else if (P.ARMA[b.arma]) { if (b.arma === "arco") poe(P.ARMA.arco(), "handslot_l", new T.Matrix4().makeRotationY(-Math.PI / 2)); else poe(P.ARMA[b.arma](), "handslot_r"); }
    if (b.arma === "arco") pega("solto_arrow", { osso: ossos.ind.handslot_r, mat: ossos.lig[ossos.ind.handslot_r] });
    else if (SEGURA[b.outra]) { const i = ossos.ind.handslot_l, n = SEGURA[b.outra]; pega(n, n.startsWith("solto") ? { osso: i, mat: ossos.lig[i] } : undefined); } else if (P.OUTRA[b.outra]) poe(P.OUTRA[b.outra](), "handslot_l", b.outra === "tocha" ? new T.Matrix4().makeRotationX(-Math.PI / 2 * 1.1) : null); else if (b.outra === "pistola") poe(P.ARMA.pistola(), "handslot_l");
    if (b.costas === "capa") pega("knight_cape"); else if (b.costas === "capa_rasgada") pega("skeleton_rogue_cape", { tinta: { 3: escuro(c1, 0.7) } }); else if (b.costas === "aljava") { const i = ossos.ind.chest; pega("solto_quiver", { osso: i, mat: ossos.lig[i].clone().multiply(new T.Matrix4().compose(new T.Vector3(0.1, 0.05, -0.42), new T.Quaternion().setFromEuler(new T.Euler(0, 0, -0.5)), new T.Vector3(1.15, 1.15, 1.15))) }); } else if (P.COSTAS[b.costas]) poe(P.COSTAS[b.costas](), "chest");
    const g = unir(l, { tinta, esqueleto: true }); g.boundingSphere = new T.Sphere(new T.Vector3(0, 1.1, 0), 2.6);
    const [parado, golpe] = GESTO[b.arma] || ["parado", "corta"], alt = ALTURA[b.especie] || 1, lar = LARGURA[b.corpo] || 1;
    const f = { g, parado, golpe, escala: [0.56 * alt * lar, 0.56 * alt, 0.56 * alt * lar], alto: 0.56 * alt * (b.cabeca === "pontudo" ? 2.7 : b.cabeca === "cartola" ? 2.85 : 2.35), luz: b.outra === "tocha" ? ["#ff9a40", 5, 1.1] : b.outra === "lanterna" ? ["#ffd08a", 5, 1] : b.arma === "cristal" || b.outra === "orbe" ? [b.cor2, 2.6, 0.6] : null };
    figuras.set(chave, f); return f;
  }
  // ---------- monstros ----------
  const bichos = new Map();
  function montarBicho(b) {
    const chave = JSON.stringify(b); if (bichos.has(chave)) return bichos.get(chave);
    const c = [hex(b.cor1), hex(b.cor2)], igual = raiz.Bichos3D.PARECIDOS[b.criatura]; let f;
    if (igual) {
      const cor = ([k, q]) => (typeof q === "string" ? hex(q) : c[q]).map((v) => Math.min(255, v * k)), tinta = { 1: c[0], 2: c[0], 3: cor(igual.c1), 4: cor(igual.c2), 6: cor(igual.c2), 7: igual.couro ? cor(igual.couro) : null }, l = [malha(gente, igual.corpo + "_corpo")];
      const poe = (fs, osso) => { const i = ossos.ind[osso]; for (const g of formas(raiz.Bichos3D.junta(fs))) l.push(Object.assign(g, { osso: i, mat: ossos.lig[i], tinta: { 3: c[0], 4: c[1] } })); };
      poe(igual.cabeca(), "head"); if (igual.mao) for (const q of ["l", "r"]) { const i = ossos.ind["hand_" + q], m = ossos.lig[ossos.ind["handslot_" + q]]; for (const g of formas(raiz.Bichos3D.junta(igual.mao()))) l.push(Object.assign(g, { osso: i, mat: m, tinta: { 3: c[0], 4: c[1] } })); } if (igual.peito) poe(igual.peito(), "chest");
      const g = unir(l, { tinta, esqueleto: true }), k = 0.56 * (igual.tam || 1); g.boundingSphere = new T.Sphere(new T.Vector3(0, 1.1, 0), 3);
      f = { g, parado: igual.anda || "parado", golpe: igual.golpe, escala: [k, k, k], alto: k * 2.5, luz: null };
    } else {
      const m = raiz.Bichos3D.FEITOS[b.criatura](), os = m.ossos.map((o) => { const q = new T.Bone(); q.position.fromArray(o.p); q.rotation.set(o.r[0] * G, o.r[1] * G, o.r[2] * G); return q; }); m.ossos.forEach((o, i) => { if (o.pai >= 0) os[o.pai].add(os[i]); }); os[0].updateMatrixWorld(true);
      const l = m.formas.map(([i, d]) => Object.assign(forma(d), { osso: i, mat: os[i].matrixWorld })), g = unir(l, { tinta: { 3: c[0], 4: c[1] }, esqueleto: true });
      f = { g, bicho: m, escala: [0.56, 0.56, 0.56], alto: 0.56 * (m.alto + (m.voa || 0)), luz: m.luz ? [b.cor2, m.luz, 1] : null };
    }
    bichos.set(chave, f); return f;
  }
  function esqueletoBicho(m) {
    const os = m.ossos.map((o) => { const k = new T.Bone(); k.position.fromArray(o.p); k.rotation.set(o.r[0] * G, o.r[1] * G, o.r[2] * G); return k; }); m.ossos.forEach((o, i) => { if (o.pai >= 0) os[o.pai].add(os[i]); }); os[0].updateMatrixWorld(true);
    return { raiz: os[0], os, sk: new T.Skeleton(os) };
  }
  // Move cada osso: balanço de quem está parado, passo de quem anda e o bote de quem ataca. t em segundos, `passo` é a fase da marcha, `a` quanto anda, `g` quanto do golpe.
  function mexer(m, os, t, passo, a, g) {
    for (let i = 1; i < os.length; i++) {
      const o = m.ossos[i], q = o.m, r = os[i].rotation, d = (e) => (q[e] ? q[e][0] * Math.sin(t * q[e][1] + q[e][2]) : 0), an = Math.sin(passo + (q.at || 0)) * a;
      r.set((o.r[0] + d("x") + (q.ax || 0) * an + (q.gx || 0) * g) * G, (o.r[1] + d("y") + (q.ay || 0) * an + (q.gy || 0) * g) * G + (q.gira ? t * q.gira : 0), (o.r[2] + d("z") + (q.az || 0) * an + (q.gz || 0) * g) * G);
      if (q.sobe) os[i].position.y = o.p[1] + q.sobe[0] * Math.sin(t * q.sobe[1]) + Math.abs(an) * 0.05; if (q.incha) { const k = q.incha[0] * Math.sin(t * q.incha[1]); os[i].scale.set(1 + k, 1 - k, 1 + k); }
    }
  }
  // Esvazia o guarda-roupa, menos o que está em uso na mesa.
  const guardadas = () => figuras.size + bichos.size, esquecer = (usadas) => { const s = new Set(usadas); for (const m of [figuras, bichos]) for (const [k, f] of m) if (!s.has(f)) { f.g.dispose(); m.delete(k); } };
  function esqueleto() {
    const os = gente.ossos.map((o, i) => { const k = new T.Bone(); k.name = o.n; k.position.fromArray(gente.pos[i]); k.quaternion.fromArray(gente.rot[i]); return k; }); gente.ossos.forEach((o, i) => { if (o.pai >= 0) os[o.pai].add(os[i]); });
    return { raiz: os[0], sk: new T.Skeleton(os, gente.inv.map((v) => new T.Matrix4().fromArray(v))) };
  }

  // ---------- luz das tochas ----------
  const PASSO = 6; // pontos de luz por casa
  // Pinta, vista de cima, a luz que chega em cada ponto do mapa, com as paredes fazendo sombra. Guarda também de onde ela vem, para o relevo responder.
  function acender(cols, lins, luzes, muros) {
    const W = cols * PASSO, H = lins * PASSO, n = W * H, cor = new Float32Array(n * 3), dir = new Float32Array(n * 2), peso = new Float32Array(n), par = new Uint8Array(n);
    const bloco = (x0, y0, x1, y1) => { for (let y = Math.max(0, Math.round(y0 * PASSO)); y < Math.min(H, Math.round(y1 * PASSO)); y++) for (let x = Math.max(0, Math.round(x0 * PASSO)); x < Math.min(W, Math.round(x1 * PASSO)); x++) par[y * W + x] = 1; };
    for (const m of muros) for (const d of m.t) { if (d === "L") bloco(m.x, m.y - 0.17, m.x + 1, m.y + 0.17); if (d === "O") bloco(m.x - 1, m.y - 0.17, m.x, m.y + 0.17); if (d === "S") bloco(m.x - 0.17, m.y, m.x + 0.17, m.y + 1); if (d === "N") bloco(m.x - 0.17, m.y - 1, m.x + 0.17, m.y); }
    for (const l of luzes) {
      const c = hex(l.cor).map((v) => linear[v] * l.forca), R = l.raio, X = l.x * PASSO, Y = l.y * PASSO, r = R * PASSO;
      for (let y = Math.max(0, Math.floor(Y - r)); y < Math.min(H, Y + r); y++) for (let x = Math.max(0, Math.floor(X - r)); x < Math.min(W, X + r); x++) {
        const dx = x + 0.5 - X, dy = y + 0.5 - Y, d = Math.hypot(dx, dy); if (d >= r) continue;
        let tapa = 0; const q = Math.ceil(d / 1.3); for (let i = 1; i < q; i++) { const a = Math.floor(X + dx * i / q), b = Math.floor(Y + dy * i / q); if (a >= 0 && b >= 0 && a < W && b < H && par[b * W + a] && ++tapa > 2) break; }
        if (tapa > 2) continue;
        const k = d / r, f = (1 - k * k) ** 2 / (1 + (d / PASSO) ** 2 * 0.22) * (1 - tapa * 0.3), i = y * W + x;
        for (let j = 0; j < 3; j++) cor[i * 3 + j] += c[j] * f; dir[i * 2] -= dx / (d + 1.5) * f * l.forca; dir[i * 2 + 1] -= dy / (d + 1.5) * f * l.forca; peso[i] += f * l.forca;
      }
    }
    // sombra de canto: quanto mais parede em volta, mais escuro o chão
    const sombra = new Float32Array(n); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0, q = 0; for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) { const i = x + a, j = y + b; if (i < 0 || j < 0 || i >= W || j >= H) continue; q++; s += par[j * W + i]; } sombra[y * W + x] = par[y * W + x] ? 1 : 1 - 0.75 * s / q; }
    const A = new Uint8Array(n * 4), B = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) { for (let j = 0; j < 3; j++) A[i * 4 + j] = Math.min(255, Math.sqrt(cor[i * 3 + j] / 3) * 255); A[i * 4 + 3] = sombra[i] * 255; const p = peso[i] || 1; B[i * 4] = 127.5 + dir[i * 2] / p * 127; B[i * 4 + 1] = 127.5 + dir[i * 2 + 1] / p * 127; B[i * 4 + 3] = 255; }
    const tex = (d) => { const t = new T.DataTexture(d, W, H, T.RGBAFormat); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t; };
    return { luz: tex(A), dir: tex(B) };
  }

  // ---------- materiais ----------
  const GLSL = `
uniform vec2 uTam; uniform sampler2D uLuz, uDir, uNevoa, uDetalhe; uniform float uTempo, uTocha, uVeu, uTemNevoa, uCheio; uniform vec3 uCorNevoa, uOlho, uFora; uniform vec4 uVivaP[4]; uniform vec3 uVivaC[4]; uniform vec4 uCorpos[10]; uniform int uQuantos;
varying vec3 vMundo; varying float vBrilho;
float sorte(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float nuvem(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(sorte(i), sorte(i+vec2(1,0)), f.x), mix(sorte(i+vec2(0,1)), sorte(i+vec2(1,1)), f.x), f.y); }
float coberto(vec2 p){ if (uTemNevoa < .5) return 0.; float n = texture2D(uNevoa, p / uTam).r; float f = nuvem(p*1.7 + uTempo*.12); if (uVeu > .9) return smoothstep(.08, .46, n + f * .12 * step(.02, n)); n += (f - .5) * .3 * step(.02, n); return smoothstep(.34, .62, n); }
vec3 iluminar(vec3 cor, vec3 n, vec3 p){
  vec2 uv = p.xz / uTam; vec4 a = texture2D(uLuz, uv); vec2 d = texture2D(uDir, uv).rg * 2. - 1.; vec3 l = a.rgb * a.rgb * 3.;
  float treme = 1. + .07 * sin(uTempo*9. + p.x*.7) * sin(uTempo*5.3 + p.z*.9) + .04 * sin(uTempo*17.);
  vec3 dir = normalize(vec3(d.x, .55, d.y)); float k = .28 + .9 * max(0., dot(n, dir)); k *= mix(1., .8, smoothstep(1.2, 2.6, p.y));
  vec3 s = l * k * treme * uTocha;
  for (int i = 0; i < 4; i++) { vec3 v = uVivaP[i].xyz - p; float q = length(v), r = uVivaP[i].w; if (r > 0. && q < r) { float f = 1. - q*q/(r*r); s += uVivaC[i] * f * f * (.3 + .8 * max(0., dot(n, v / q))) / (1. + q*q*.25) * treme; } }
  return cor * s;
}`;
  const uni = {
    uTam: { value: new T.Vector2(30, 30) }, uLuz: { value: null }, uDir: { value: null }, uNevoa: { value: null }, uDetalhe: { value: null }, uTempo: { value: 0 }, uTocha: { value: 1 }, uVeu: { value: 1 }, uTemNevoa: { value: 0 }, uCheio: { value: 0.1 }, uCorNevoa: { value: new T.Color("#0b0a10") }, uOlho: { value: new T.Vector3() }, uFora: { value: new T.Color("#050407") },
    uVivaP: { value: [0, 1, 2, 3].map(() => new T.Vector4()) }, uVivaC: { value: [0, 1, 2, 3].map(() => new T.Vector3()) }, uCorpos: { value: Array.from({ length: 10 }, () => new T.Vector4()) }, uQuantos: { value: 0 },
  };
  // Acrescenta a um material comum a luz do mapa, a névoa e o escuro de fora da mesa. `some`: a parede se abre quando tapa um personagem. `textura`: grão de pedra nos modelos lisos. `chao`: relevo tirado do próprio desenho.
  function ensinar(mat, { some, textura, chao, gente: pessoa, vulto } = {}) {
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uni);
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vMundo; varying float vBrilho;\n" + (chao || mat.userData.semBrilho ? "" : "attribute float brilho;")).replace("#include <project_vertex>", `#include <project_vertex>\n{ vec4 wm = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\n wm = instanceMatrix * wm;\n#endif\n vMundo = (modelMatrix * wm).xyz; vBrilho = ${chao || mat.userData.semBrilho ? "0." : "brilho"}; }`);
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\n" + GLSL)
        .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>\n${some ? `if (vMundo.y > .35) { float abre = 0.; vec3 r = vMundo - uOlho; for (int i = 0; i < 10; i++) { if (i >= uQuantos) break; vec3 c = uCorpos[i].xyz - uOlho; float cc = dot(c, c), t = dot(r, c) / cc; if (t < .985) { float d = length(r - c * t) / max(t, .01); abre = max(abre, 1. - smoothstep(uCorpos[i].w * .8, uCorpos[i].w * 1.35, d)); } } if (abre > 0.) { vec2 q = mod(floor(gl_FragCoord.xy), 4.); float b = mod(q.x * 2. + q.y * 3. + floor(q.x * .5) * 5. + floor(q.y * .5) * 7., 16.) / 16.; if (abre * .96 > b) discard; } }` : ""}`)
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${chao ? `{ vec2 e = vec2(1. / 1400.); vec3 q = vec3(.3, .59, .11); float h = dot(texture2D(map, vMapUv).rgb, q), hx = dot(texture2D(map, vMapUv + vec2(e.x, 0.)).rgb, q), hy = dot(texture2D(map, vMapUv + vec2(0., e.y)).rgb, q); vec3 nr = normalize(vec3((h - hx) * 3.2, 1., (hy - h) * 3.2)); normal = normalize((viewMatrix * vec4(nr, 0.)).xyz); }` : ""}${textura ? `{ vec3 nw = abs(inverseTransformDirection(normal, viewMatrix)); nw /= nw.x + nw.y + nw.z; float g = texture2D(uDetalhe, vMundo.zy * .31).g * nw.x + texture2D(uDetalhe, vMundo.xz * .31).g * nw.y + texture2D(uDetalhe, vMundo.xy * .31).g * nw.z; diffuseColor.rgb *= mix(1., .45 + g * 1.45, .62 * (1. - clamp(vBrilho, 0., 1.))); }` : ""}`)
        .replace("#include <opaque_fragment>", `{ vec3 nM = inverseTransformDirection(normal, viewMatrix); ${pessoa ? `{ vec2 q = mod(floor(gl_FragCoord.xy), 4.); float b = mod(q.x * 2. + q.y * 3. + floor(q.x * .5) * 5. + floor(q.y * .5) * 7., 16.) / 16.; ${vulto ? "if (b > .42) discard;" : "if (vBrilho < -1.5 && b > .06 + .8 * pow(1. - abs(dot(nM, normalize(uOlho - vMundo))), 2.)) discard;"} }` : ""} vec2 uv = vMundo.xz / uTam; float fora = max(max(-uv.x, uv.x - 1.) * uTam.x, max(-uv.y, uv.y - 1.) * uTam.y);
  float canto = texture2D(uLuz, uv).a; if (fora < .3) outgoingLight *= mix(canto, 1., smoothstep(.2, 1.3, vMundo.y) * .8);
  if (fora < 1.) outgoingLight += iluminar(diffuseColor.rgb, nM, vMundo);
  ${pessoa ? "{ vec3 olho = normalize(uOlho - vMundo); float borda = pow(1. - max(0., dot(nM, olho)), 3.); outgoingLight += borda * (diffuseColor.rgb * .5 + .12) * (.35 + .65 * max(0., nM.y)); outgoingLight += diffuseColor.rgb * uCheio * (.35 + .65 * max(0., dot(nM, olho))); }" : ""}
  outgoingLight += diffuseColor.rgb * max(0., vBrilho) * 1.25; if (vBrilho < -.5) outgoingLight += vec3(.10, .07, .07) * pow(max(0., 1. - normalize(uOlho - vMundo).y), 2.);
  float nv = coberto(clamp(vMundo.xz, vec2(.5), uTam - .5)) * uVeu * (1. - smoothstep(.6, 1.6, fora)); vec3 fumo = uCorNevoa * (.55 + 1.1 * nuvem(vMundo.xz * .55 + uTempo * .06) + .5 * nuvem(vMundo.xz * 1.9 - uTempo * .09)); outgoingLight = mix(outgoingLight, fumo, nv);
  outgoingLight = mix(outgoingLight, uFora, smoothstep(0.2, 7., fora) * .96); }
#include <opaque_fragment>`);
    };
    mat.customProgramCacheKey = () => [some, textura, chao, pessoa, vulto, mat.userData.semBrilho].map(Number).join();
    return mat;
  }
  raiz.Motor3D = { abrir, malha, formas, unir, trazerGente, montarGente, montarBicho, guardadas, esquecer, esqueletoBicho, mexer, esqueleto, acender, ensinar, uni, GLSL, hex, linear, get clipes() { return clipes; } };
})(window);
