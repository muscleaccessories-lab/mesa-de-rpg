/* Regras da mesa: todo o estado fica no aparelho do mestre, que valida cada pedido
   e monta para cada jogador só o que ele pode ver. Sem DOM, para poder testar no Node. */
(function (raiz) {
  "use strict";
  const Dados = raiz.Dados || (typeof require === "function" ? require("./dados.js") : null);
  const Boneco = raiz.Boneco || (typeof require === "function" ? require("./boneco.js") : null);
  const Sistemas = raiz.Sistemas || (typeof require === "function" ? require("./sistemas.js") : null);
  const Cenarios = raiz.Cenarios || (typeof require === "function" ? require("./cenarios.js") : null);
  const Acervo = raiz.Acervo || (typeof require === "function" ? require("./acervo.js") : null);

  const MAX_JOGADORES = 6;
  const MAX_MENSAGENS = 1500;
  const CORES = ["#d8402f", "#2b6fd6", "#e0a100", "#7b4bc4", "#1f9d74", "#d9628f"];
  const FUNDOS = ["pergaminho", "pedra", "grama", "areia", "agua", "madeira", "ladrilho", "concreto", "asfalto"];
  const VISUAIS = ["fantasia", "anos20", "sombrio"]; // js/temas.js; vazio quer dizer "o do sistema"
  const EFEITOS = ["espada", "porta", "trovao", "tambor", "moedas", "magia", "rugido", "sino", "passos", "vitoria"];
  const CHAVE = /^[A-Za-z0-9_-]{1,40}$/;
  const BLOB = /^[a-f0-9]{32}$/;

  class Recusa extends Error {}
  const recusar = (t) => { throw new Recusa(t); };
  const id = () => {
    const b = new Uint8Array(8);
    (raiz.crypto || globalThis.crypto).getRandomValues(b);
    return [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  };
  const texto = (v, max) => String(v == null ? "" : v).slice(0, max);
  const numero = (v, min, max, padrao) => {
    if (v === "" || v == null) return padrao;
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : padrao;
  };
  const inteiro = (v, min, max, padrao) => {
    const n = numero(v, min, max, padrao);
    return typeof n === "number" ? Math.round(n) : n;
  };
  const chave = (v) => {
    const s = String(v);
    if (!CHAVE.test(s) || s === "__proto__" || s === "constructor" || s === "prototype") recusar("Campo inválido.");
    return s;
  };
  const cor = (v, padrao) => (/^#[0-9a-f]{6}$/i.test(v || "") ? v : padrao);
  const blob = (v) => (v == null || v === "" ? null : typeof v === "string" && BLOB.test(v) ? v : recusar("Imagem inválida."));

  // Ordem do baralho comum: valor e, no empate, espadas, copas, ouros, paus. Curinga vem antes de todos.
  function valorDaCarta(c) {
    if (c.startsWith("Curinga")) return 15;
    const [v, n] = c.split(" de ");
    return ({ J: 11, Q: 12, K: 13, A: 14 }[v] || Number(v)) + (n ? { espadas: 0.4, copas: 0.3, ouros: 0.2, paus: 0.1 }[n] : 0);
  }

  const LADO = 30; // a mesa nasce com 30 x 30 casas: cobre a tela inteira de qualquer aparelho
  // Muda o tamanho do mapa pelo meio: peças e casas reveladas continuam no mesmo lugar em relação ao centro.
  function crescer(m, cols, lins) {
    const dx = Math.trunc((cols - m.cols) / 2), dy = Math.trunc((lins - m.lins) / 2), abertas = {};
    for (const p of m.pecas) { p.x = Math.max(0, p.x + dx); p.y = Math.max(0, p.y + dy); }
    for (const k in m.abertas) { const [x, y] = k.split(","), a = Number(x) + dx, b = Number(y) + dy; if (a >= 0 && b >= 0 && a < cols && b < lins) abertas[`${a},${b}`] = 1; }
    m.abertas = abertas; m.cols = cols; m.lins = lins;
  }

  const tem = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  function novoEstado({ nome, mestre, sistemaId, codigo, fundo }) {
    return {
      versao: 3, codigo, nome: texto(nome, 60).trim() || "Nossa mesa", mestre: texto(mestre, 24).trim() || "Mestre",
      sistemaId: Sistemas.obter(sistemaId) ? sistemaId : "livre", visual: "", trancada: false,
      jogadores: {}, removidos: [], fichas: {},
      mapa: { fundo: FUNDOS.includes(fundo) ? fundo : "pergaminho", imagem: null, cenario: "", luz: "", cols: LADO, lins: LADO, grade: true, medida: "1,5 m", nevoa: false, abertas: {}, pecas: [] },
      turnos: { ativo: false, rodada: 1, vez: null, ordem: [] },
      relogios: [], audio: { video: null, tocando: false, pos: 0, em: 0, repetir: true },
      cena: null, baralho: { tipo: null, restam: [] }, notas: "", chat: [], proxima: 1,
      classes: [], monstros: [], // o que o mestre criou para esta mesa
    };
  }

  function novaFicha(sistemaId, dono, nome) {
    const m = Sistemas.obter(sistemaId).ficha;
    const f = {
      id: id(), dono, nome: texto(nome, 40).trim() || "Sem nome", sistemaId, retrato: null, boneco: null, resumo: "",
      atributos: {}, pericias: {}, recursos: {}, outros: {}, extras: [], condicoes: [], inventario: [], ataques: [], moedas: "", notas: "",
    };
    for (const a of m.atributos) f.atributos[a.id] = a.padrao == null ? 0 : a.padrao;
    for (const p of m.pericias) f.pericias[p.id] = p.padrao == null ? 0 : p.padrao;
    for (const r of m.recursos) {
      const max = r.max == null ? 10 : r.max;
      f.recursos[r.id] = { v: r.padrao == null ? (r.tipo === "barra" ? max : 0) : r.padrao, max };
    }
    for (const o of m.outros) f.outros[o.id] = "";
    return f;
  }

  // Ficha antiga recebe os campos que o sistema ganhou depois que ela nasceu. Nada do que já estava escrito muda.
  function completar(f) {
    const m = Sistemas.obter(f.sistemaId).ficha, nova = novaFicha(f.sistemaId, f.dono, f.nome);
    if (!Array.isArray(f.ataques)) f.ataques = [];
    if (f.criatura) return;
    const eram = Object.keys(f.pericias).length;
    for (const p of ["atributos", "pericias", "recursos", "outros"]) for (const x of m[p]) if (!tem(f[p], x.id)) f[p][x.id] = nova[p][x.id];
    const d = Object.keys(f.pericias).length > eram && Acervo.derivados(f.sistemaId, f.atributos);
    if (d) Object.assign(f.pericias, d.pericias);
  }

  // ---------- modelos de monstro e classes da mesa ----------
  const numeros = (o, lista, min, max) => { const r = {}; if (o && typeof o === "object") for (const x of lista) if (tem(o, x.id) && o[x.id] !== "" && o[x.id] != null) { const n = numero(o[x.id], min, max, null); if (n != null) r[x.id] = n; } return r; };
  const PERDA = /^\s*(\d*d?\d+(?:\+\d+)?)\s*\/\s*(\d*d?\d+(?:\+\d+)?)\s*$/i;
  // Os dois lados são conferidos antes de rolar: um dado impossível não pode falhar no meio do teste.
  const perda = (v) => { const m = PERDA.exec(texto(v, 24)); if (!m) return ""; const p = [m[1].toLowerCase(), m[2].toLowerCase()]; try { p.forEach((x) => Dados.rolar(x)); } catch (_) { return ""; } return p.join("/"); };
  function limparAtaque(a, sid) {
    const nome = texto(a && a.nome, 60).trim(); if (!nome) return null;
    const pericia = typeof a.pericia === "string" && Sistemas.obter(sid).ficha.pericias.some((p) => p.id === a.pericia) ? a.pericia : null;
    return { id: id(), nome, pericia, valor: pericia ? null : numero(a.valor, -999, 999, null), dano: texto(a.dano, 60).trim(), nota: texto(a.nota, 300), empala: !!a.empala };
  }
  function limparMonstro(m, sid) {
    const s = Sistemas.obter(sid).ficha, o = m && typeof m === "object" ? m : {}, lista = (l, max) => (Array.isArray(l) ? l.slice(0, max) : []), outros = {};
    for (const x of s.outros) if (o.outros && typeof o.outros === "object" && tem(o.outros, x.id)) { const t = texto(o.outros[x.id], 120).trim(); if (t) outros[x.id] = t; }
    return {
      nome: texto(o.nome, 36).trim() || recusar("Dê um nome para o monstro."), desc: texto(o.desc, 1000), tam: inteiro(o.tam, 1, 5, 1), boneco: Boneco.limpar(o.boneco),
      atributos: numeros(o.atributos, s.atributos, -9999, 9999), pericias: numeros(o.pericias, s.pericias, -9999, 9999), recursos: numeros(o.recursos, s.recursos, 0, 9999), outros,
      ataques: lista(o.ataques, 12).map((a) => limparAtaque(a, sid)).filter(Boolean), sanidade: perda(o.sanidade),
      extras: lista(o.extras, 20).map((x) => ({ nome: texto(x && x.nome, 60).trim(), valor: texto(x && x.valor, 500) })).filter((x) => x.nome),
    };
  }
  function limparClasse(c, sid) {
    const s = Sistemas.obter(sid).ficha, o = c && typeof c === "object" ? c : {};
    const r = { nome: texto(o.nome, 40).trim() || recusar("Dê um nome para a classe."), visual: tem(Boneco.CLASSES, o.visual) ? o.visual : "aventureiro", desc: texto(o.desc, 600), pericias: (Array.isArray(o.pericias) ? [...new Set(o.pericias)] : []).filter((p) => s.pericias.some((x) => x.id === p)).slice(0, 12) };
    if (Acervo.classes(sid).length) { const min = inteiro(o.credito && o.credito[0], 0, 99, 0); r.credito = [min, Math.max(min, inteiro(o.credito && o.credito[1], 0, 99, 99))]; r.formula = tem(Acervo.FORMULAS, o.formula) ? o.formula : "edu4"; }
    return r;
  }

  class Mesa {
    constructor(estado, op = {}) {
      this.e = estado;
      // Cópia importada pode ter sido mexida à mão.
      if (!VISUAIS.includes(estado.visual)) estado.visual = ""; if (!FUNDOS.includes(estado.mapa.fundo)) estado.mapa.fundo = "pergaminho";
      // Mesa de antes dos lugares em 3D, com jogo em andamento: continua só com o chão que o mestre escolheu, sem parede nova no meio das peças.
      if (estado.mapa.cenario === undefined && (estado.mapa.pecas.length || !["pergaminho", "ladrilho", "concreto"].includes(estado.mapa.fundo))) estado.mapa.cenario = "liso"; if (!Cenarios.IDS.includes(estado.mapa.cenario)) estado.mapa.cenario = ""; if (!Cenarios.LUZES.includes(estado.mapa.luz)) estado.mapa.luz = "";
      this.agora = op.agora || (() => Date.now());
      this.rng = op.rng;
      // Mesas antigas nasciam com 20 x 15 casas, que deixavam faixas vazias na tela.
      if (!(estado.versao >= 2)) { const m = estado.mapa; if (!m.imagem && m.cols === 20 && m.lins === 15) crescer(m, LADO, LADO); }
      if (!(estado.versao >= 3)) { for (const k of ["classes", "monstros"]) if (!Array.isArray(estado[k])) estado[k] = []; for (const f of Object.values(estado.fichas)) completar(f); estado.versao = 3; }
    }

    // ---------- quem é quem ----------
    entrar(pid, nome) {
      const e = this.e;
      if (e.removidos.includes(pid)) recusar("O mestre retirou você desta mesa.");
      const pedido = texto(nome, 21).trim() || "Jogador", outros = [e.mestre, ...Object.entries(e.jogadores).filter(([p]) => p !== pid).map(([, j]) => j.nome)].map((n) => n.toLowerCase());
      let limpo = pedido; for (let i = 2; outros.includes(limpo.toLowerCase()); i++) limpo = `${pedido} ${i}`; // ninguém se passa pelo mestre nem por um colega
      if (e.jogadores[pid]) { e.jogadores[pid].nome = limpo; return false; }
      if (e.trancada) recusar("A mesa está trancada. Peça para o mestre destrancar.");
      const usados = Object.values(e.jogadores).map((j) => j.cor);
      if (usados.length >= MAX_JOGADORES) recusar("A mesa já tem 6 jogadores.");
      e.jogadores[pid] = { nome: limpo, cor: CORES.find((c) => !usados.includes(c)) || CORES[0], desde: this.agora() };
      this.aviso(`${limpo} sentou à mesa.`);
      return true;
    }
    nomeDe(quem) { return quem === "mestre" ? this.e.mestre : (this.e.jogadores[quem] || {}).nome || "Jogador"; }

    postar(m) {
      const e = this.e;
      const msg = { n: e.proxima++, em: this.agora(), ...m };
      e.chat.push(msg);
      if (e.chat.length > MAX_MENSAGENS) e.chat.splice(0, e.chat.length - MAX_MENSAGENS);
      return msg;
    }
    aviso(t, canal = "geral") { return this.postar({ canal, tipo: "aviso", texto: t }); }

    // Contas que o jogo tira dos atributos. nova: a ficha acabou de nascer e recebe tudo; senão só os limites e o que estava abaixo da conta mudam.
    derivar(f, nova) {
      const d = Acervo.derivados(f.sistemaId, f.atributos, f.outros.idade, f.pericias.mythos);
      if (!d) return false;
      for (const k of Object.keys(d.recursos)) { const r = f.recursos[k]; if (!r) continue; const cheio = r.v >= r.max; r.max = d.recursos[k]; if (nova) r.v = k === "san" ? Math.min(d.sanidade, r.max) : r.max; else if (r.v > r.max || (cheio && k !== "san")) r.v = r.max; }
      Object.assign(f.outros, d.outros);
      for (const k of Object.keys(d.pericias)) if (tem(f.pericias, k)) f.pericias[k] = nova ? d.pericias[k] : Math.max(d.pericias[k], f.pericias[k]);
      return true;
    }
    // Casa livre mais perto de onde se pediu, para as peças novas não nascerem uma em cima da outra.
    vaga(x, y, tam) {
      const m = this.e.mapa, livre = (a, b, f) => a >= 0 && b >= 0 && a + tam <= m.cols && b + tam <= m.lins && !m.pecas.some((p) => a < p.x + p.tam + f && p.x < a + tam + f && b < p.y + p.tam + f && p.y < b + tam + f);
      // Primeiro com uma casa de folga, para os nomes não se cobrirem; se o mapa estiver cheio, encostadas.
      for (const [f, longe] of [[1, 8], [0, Math.max(m.cols, m.lins)]]) for (let d = 0; d < longe; d++) for (let b = y - d; b <= y + d; b++) for (let a = x - d; a <= x + d; a++) if (Math.max(Math.abs(a - x), Math.abs(b - y)) === d && livre(a, b, f)) return { x: a, y: b };
      return { x: Math.max(0, Math.min(x, m.cols - tam)), y: Math.max(0, Math.min(y, m.lins - tam)) };
    }

    ficha(fid, quem) {
      const f = Object.prototype.hasOwnProperty.call(this.e.fichas, fid) ? this.e.fichas[fid] : null;
      if (!f) recusar("Essa ficha não existe mais.");
      if (quem !== "mestre" && f.dono !== quem) recusar("Essa ficha não é sua.");
      return f;
    }
    donoDaPeca(p) { const f = p.fid && this.e.fichas[p.fid]; return f ? f.dono : null; }
    vezAtual() { const t = this.e.turnos; return t.ativo ? t.ordem.find((o) => o.id === t.vez) || null : null; }

    // ---------- pedidos ----------
    /* Devolve eventos passageiros ({tipo, ...}) que não ficam no estado. */
    aplicar(quem, a) {
      if (!a || typeof a !== "object") recusar("Pedido inválido.");
      if (quem !== "mestre" && !this.e.jogadores[quem]) recusar("Você não está nesta mesa.");
      const nome = String(a.a || "");
      const livre = Object.prototype.hasOwnProperty.call(PARA_TODOS, nome) ? PARA_TODOS[nome] : null;
      const so = Object.prototype.hasOwnProperty.call(SO_MESTRE, nome) ? SO_MESTRE[nome] : null;
      if (!livre && !so) recusar("Pedido desconhecido.");
      if (so && quem !== "mestre") recusar("Só o mestre pode fazer isso.");
      return (livre || so).call(this, quem, a) || [];
    }

    canalDe(quem, canal) {
      if (canal === "geral" || canal == null) return "geral";
      if (quem !== "mestre") return quem; // o jogador só tem um canal privado: o dele com o mestre
      if (canal === "mestre") return "mestre";
      if (!this.e.jogadores[canal]) recusar("Esse jogador não está na mesa.");
      return canal;
    }

    // ---------- o que cada um vê ----------
    ve(quem, m) { return quem === "mestre" || m.canal === "geral" || m.canal === quem; }
    ultimaPara(quem) {
      const c = this.e.chat;
      for (let i = c.length - 1; i >= 0; i--) if (this.ve(quem, c[i])) return c[i].n;
      return 0;
    }
    mensagens(quem, desde = 0) { return this.e.chat.filter((m) => m.n > desde && this.ve(quem, m)).slice(-300); }

    casaAberta(p) {
      const m = this.e.mapa;
      if (!m.nevoa) return true;
      for (let y = 0; y < p.tam; y++) for (let x = 0; x < p.tam; x++) if (m.abertas[`${p.x + x},${p.y + y}`]) return true;
      return false;
    }

    visao(quem, online = {}) {
      const e = this.e, mestre = quem === "mestre";
      const jogadores = Object.entries(e.jogadores).map(([pid, j]) => ({ id: pid, nome: j.nome, cor: j.cor, online: !!online[pid] }));
      const fichas = {};
      for (const f of Object.values(e.fichas)) {
        if (mestre || f.dono === quem) fichas[f.id] = f;
        else if (f.dono !== "mestre") {
          const barra = Sistemas.obter(f.sistemaId).ficha.recursos.find((r) => r.tipo === "barra");
          fichas[f.id] = { id: f.id, dono: f.dono, nome: f.nome, retrato: f.retrato, boneco: f.boneco || null, resumo: f.resumo, condicoes: f.condicoes, sistemaId: f.sistemaId, publica: true,
            barra: barra && f.recursos[barra.id] ? { nome: barra.nome, ...f.recursos[barra.id] } : null };
        }
      }
      const vePeca = (p) => mestre || this.donoDaPeca(p) === quem || (!p.oculta && this.casaAberta(p));
      const pecas = e.mapa.pecas.filter(vePeca).map((p) => {
        const f = p.fid && e.fichas[p.fid];
        const r = { ...p, dono: f ? f.dono : null };
        if (f) {
          r.retrato = f.retrato; r.boneco = f.boneco || null; r.condicoes = f.condicoes;
          const b = Sistemas.obter(f.sistemaId).ficha.recursos.find((x) => x.tipo === "barra");
          if (b && f.recursos[b.id] && (mestre || f.dono !== "mestre" || p.mostrarVida)) r.vida = { ...f.recursos[b.id] };
        }
        return r;
      });
      // Personagem do mestre que ninguém vê no mapa também não aparece na ordem de turnos, até o mestre mostrar.
      const some = (o) => { const f = o.fid && e.fichas[o.fid]; return o.oculta == null ? !!f && this.escondida(f) : o.oculta; };
      const turnos = { ...e.turnos, ordem: e.turnos.ordem.filter((o) => mestre || !some(o)).map((o) => ({ ...o, oculta: some(o) })) };
      if (!mestre && turnos.vez && !turnos.ordem.some((o) => o.id === turnos.vez)) turnos.vez = "oculta";
      const v = {
        mesa: { nome: e.nome, mestre: e.mestre, sistemaId: e.sistemaId, visual: e.visual || "", trancada: e.trancada, jogadores, classes: e.classes.filter((c) => c.sid === e.sistemaId) },
        fichas, mapa: { ...e.mapa, abertas: mestre || e.mapa.nevoa ? e.mapa.abertas : {}, pecas }, turnos,
        relogios: e.relogios.filter((r) => mestre || !r.oculto), audio: e.audio, cena: e.cena,
      };
      if (mestre) { v.notas = e.notas; v.monstros = e.monstros.filter((m) => m.sid === e.sistemaId); }
      return v;
    }
    // Personagem do mestre que os jogadores não enxergam no mapa.
    escondida(f) { return f.dono === "mestre" && !this.e.mapa.pecas.some((p) => p.fid === f.id && !p.oculta && this.casaAberta(p)); }
    podeVerArquivo(quem, bid) {
      if (!BLOB.test(bid)) return false;
      if (quem === "mestre") return true;
      return JSON.stringify(this.visao(quem)).includes(bid) || this.mensagens(quem).some((m) => m.anexo && m.anexo.id === bid)
        || this.e.chat.some((m) => m.anexo && m.anexo.id === bid && this.ve(quem, m));
    }
    arquivosEmUso() { return new Set(JSON.stringify(this.e).match(/[a-f0-9]{32}/g) || []); }

    avancar(passo) {
      const t = this.e.turnos;
      if (!t.ativo || !t.ordem.length) return;
      t.andou = true;
      let i = t.ordem.findIndex((o) => o.id === t.vez) + passo;
      if (i >= t.ordem.length) { i = 0; t.rodada++; if ((Sistemas.obter(this.e.sistemaId).iniciativa || {}).porRodada && t.rodada > (t.cartas || 1)) { t.cartas = t.rodada; this.novasCartas(); } }
      if (i < 0) { if (t.rodada === 1) return; i = t.ordem.length - 1; t.rodada--; }
      t.vez = t.ordem[i].id;
    }
    // Jogos em que a ordem muda a cada rodada: todos tiram outra carta. Depois de um curinga, o baralho é embaralhado.
    novasCartas() {
      const t = this.e.turnos, visao = this.visao("ninguem").turnos.ordem.map((o) => o.id), ditas = [];
      if (this.e.baralho.curinga) this.e.baralho = { tipo: null, restam: [] };
      for (const o of t.ordem) { const { carta } = this.sacar("comum54"); o.valor = valorDaCarta(carta); if (visao.includes(o.id)) ditas.push(`${o.nome}, ${carta}`); }
      this.ordenar();
      this.aviso(`Rodada ${t.rodada}, cartas novas. ${ditas.join("; ")}.`);
    }
    porNaOrdem(item) {
      const t = this.e.turnos;
      const igual = t.ordem.find((o) => (item.fid && o.fid === item.fid));
      if (igual) Object.assign(igual, { valor: item.valor, nome: item.nome });
      else { if (t.ordem.length >= 60) recusar("A ordem de turnos está cheia."); t.ordem.push({ id: id(), oculta: false, ...item }); }
      this.ordenar();
    }
    ordenar() {
      const menor = (Sistemas.obter(this.e.sistemaId).iniciativa || {}).ordem === "menor";
      const t = this.e.turnos; t.ordem.sort((a, b) => (menor ? a.valor - b.valor : b.valor - a.valor));
      if (t.ativo && t.ordem.length && !t.andou) t.vez = t.ordem[0].id; // até alguém agir, a vez é de quem estiver no topo
    }
    sacar(qual, embaralhar) {
      const tipo = qual === "1a10" ? "1a10" : "comum54";
      const b = this.e.baralho;
      if (b.tipo !== tipo || !b.restam.length || embaralhar) {
        b.curinga = false;
        b.tipo = tipo;
        b.restam = tipo === "1a10" ? [...Array(10)].map((_, i) => String(i + 1))
          : ["paus", "ouros", "copas", "espadas"].flatMap((n) => ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"].map((v) => `${v} de ${n}`)).concat(["Curinga preto", "Curinga vermelho"]);
      }
      const r = b.restam.length > 1 ? Dados.rolar(`1d${b.restam.length}`, { rng: this.rng }).total - 1 : 0;
      const carta = b.restam.splice(r, 1)[0];
      if (carta.startsWith("Curinga")) b.curinga = true;
      return { carta, restam: b.restam.length };
    }
    rolarNome(rid) { return (Sistemas.obter(this.e.sistemaId).rolagens.find((x) => x.id === rid) || {}).nome || "Rolagem"; }
    rolarFormula(quem, a) {
      const s = Sistemas.obter(this.e.sistemaId);
      const r = a.rolagem ? s.rolagens.find((x) => x.id === a.rolagem) : null;
      if (a.rolagem && !r) recusar("Essa rolagem não existe neste sistema.");
      const vars = {};
      if (r) for (const v of r.vars) {
        const dado = a.vars && typeof a.vars === "object" ? a.vars[v.id] : null;
        vars[v.id] = inteiro(dado, v.min == null ? -999 : v.min, v.max == null ? 999 : v.max, v.padrao);
        if (vars[v.id] == null && !v.foraDaFormula) vars[v.id] = 0;
      }
      const formula = r ? r.formula : texto(a.formula, 200);
      let res;
      try { res = Dados.rolar(formula, { vars, especiais: s.especiais || undefined, rng: this.rng }); } catch (err) { recusar(err.message); }
      const leitura = r ? Sistemas.ler(s.id, r.id, res, vars) : a.dano && res.tipo === "soma" ? { rotulo: `${Math.max(0, res.total)} de dano`, nivel: "neutro", detalhe: "" } : null;
      return { res, leitura, rotulo: texto(a.rotulo, 60) || (r ? r.nome : ""), vars };
    }
  }

  // Pedidos que qualquer pessoa da mesa pode fazer (cada um confere o dono).
  const PARA_TODOS = {
    chat(quem, a) {
      const t = texto(a.texto, 4000).trim();
      let anexo = null;
      if (a.anexo) anexo = { id: blob(a.anexo.id) || recusar("Anexo inválido."), nome: texto(a.anexo.nome, 120) || "arquivo", tipo: texto(a.anexo.tipo, 80), tam: inteiro(a.anexo.tam, 0, 1e9, 0) };
      if (!t && !anexo) recusar("Escreva algo ou anexe um arquivo.");
      this.postar({ canal: this.canalDe(quem, a.canal), tipo: "fala", de: quem, nome: this.nomeDe(quem), texto: t, anexo });
    },
    rolar(quem, a) {
      const { res, leitura, rotulo } = this.rolarFormula(quem, a), canal = this.canalDe(quem, a.canal);
      const f = a.fid ? this.ficha(a.fid, quem) : null, segredo = f && canal !== "mestre" && this.escondida(f); // o dado aparece, mas não conta quem está escondido
      this.postar({ canal, tipo: "rolagem", de: quem, nome: f && !segredo ? f.nome : this.nomeDe(quem), rotulo: segredo ? (a.rolagem ? this.rolarNome(a.rolagem) : a.dano ? "Dano" : "Rolagem") : rotulo, res, leitura, fid: f && !segredo ? f.id : undefined, dano: a.dano ? 1 : undefined });
    },
    carta(quem, a) {
      const { carta, restam } = this.sacar(a.tipo, a.embaralhar);
      this.postar({ canal: this.canalDe(quem, a.canal), tipo: "carta", de: quem, nome: this.nomeDe(quem), carta, restam });
    },
    "ficha.nova"(quem, a) {
      const dono = quem === "mestre" ? (a.dono && this.e.jogadores[a.dono] ? a.dono : "mestre") : quem;
      // Pedido repetido (o mestre demorou e a pessoa tocou de novo) devolve a ficha que já nasceu, sem criar outra.
      const pedido = typeof a.pedido === "string" && /^[\w-]{6,40}$/.test(a.pedido) ? `${quem}:${a.pedido}` : null, ja = pedido && Object.values(this.e.fichas).find((f) => f.pedido === pedido);
      if (ja) return [{ tipo: "fichaNova", para: quem, fid: ja.id, pedido: a.pedido }];
      const minhas = Object.values(this.e.fichas).filter((f) => f.dono === dono).length;
      if (minhas >= (dono === "mestre" ? 200 : 6)) recusar("Limite de fichas atingido.");
      const f = novaFicha(this.e.sistemaId, dono, a.nome);
      // O criador de personagem manda tudo de uma vez: miniatura, resumo, atributos e os itens que ela carrega.
      if (pedido) f.pedido = pedido;
      f.boneco = Boneco.limpar(a.boneco); f.resumo = texto(a.resumo, 120);
      if (a.atributos && typeof a.atributos === "object") for (const x of Sistemas.obter(f.sistemaId).ficha.atributos) if (tem(a.atributos, x.id)) f.atributos[x.id] = numero(a.atributos[x.id], x.min == null ? -9999 : x.min, x.max == null ? 9999 : x.max, f.atributos[x.id]);
      if (a.outros && typeof a.outros === "object") for (const o of Sistemas.obter(f.sistemaId).ficha.outros) if (tem(a.outros, o.id)) f.outros[o.id] = o.tipo === "numero" ? String(numero(a.outros[o.id], 0, 999, "")) : texto(a.outros[o.id], 300);
      for (const x of Array.isArray(a.extras) ? a.extras.slice(0, 8) : []) { const nome = texto(x && x.nome, 60).trim(); if (nome) f.extras.push({ id: id(), nome, valor: texto(x.valor, 600) }); }
      const derivou = this.derivar(f, true);
      // As perícias enviadas entram depois das contas: valem elas, nunca abaixo do que o atributo já dá.
      for (const [k, v] of Object.entries(numeros(a.pericias, Sistemas.obter(f.sistemaId).ficha.pericias, -999, 999))) f.pericias[k] = derivou && ["esquivar", "lingua_nativa"].includes(k) ? Math.max(f.pericias[k], v) : v;
      if (derivou && f.pericias.mythos > 0) this.derivar(f, false);
      if (derivou) { const sorte = () => Dados.rolar("3d6*5", { rng: this.rng }).total, anos = Number(f.outros.idade); f.recursos.sorte.v = anos >= 15 && anos < 20 ? Math.max(sorte(), sorte()) : sorte(); f.ataques.push(limparAtaque(Acervo.armas(f.sistemaId)[0][1][0], f.sistemaId)); this.aviso(`Sorte de ${f.nome}: ${f.recursos.sorte.v}.`, dono === "mestre" ? "mestre" : "geral"); }
      for (const n of Array.isArray(a.itens) ? a.itens.slice(0, 8) : []) { const nome = texto(n, 80).trim(); if (nome) f.inventario.push({ id: id(), nome, qtd: 1, peso: 0, desc: "", equipado: true }); }
      this.e.fichas[f.id] = f;
      return [{ tipo: "fichaNova", para: quem, fid: f.id, pedido: pedido ? a.pedido : undefined }];
    },
    // O sorteio acontece aqui, no aparelho do mestre, e a mesa vê o resultado: ninguém refaz escondido até sair um valor bom.
    "atributos.sortear"(quem) {
      const s = Sistemas.obter(this.e.sistemaId), c = Sistemas.criacao(s.id);
      if (!c || !c.sorteio) recusar("Neste sistema os atributos não são sorteados.");
      const valores = s.ficha.atributos.map((x) => c.converter(Dados.rolar(typeof c.sorteio === "string" ? c.sorteio : c.sorteio[x.id], { rng: this.rng }).total));
      if (c.livre) valores.sort((x, y) => y - x);
      this.aviso(`${this.nomeDe(quem)} sorteou atributos: ${valores.join(", ")}.`, quem === "mestre" ? "mestre" : "geral");
      return [{ tipo: "atributos", para: quem, valores }];
    },
    // As melhorias de Educação que a idade dá, roladas à vista da mesa enquanto a pessoa ainda monta o investigador.
    "educacao.melhorar"(quem, a) {
      if (this.e.sistemaId !== "coc7e") recusar("Neste sistema a idade não muda os atributos.");
      const antes = inteiro(a.valor, 0, 99, 50), anos = inteiro(a.idade, 0, 120, 20), n = Acervo.melhoriasDeEdu(anos); let v = antes;
      if (!n) recusar("Antes dos 20 anos não há melhoria de Educação.");
      for (let i = 0; i < n; i++) if (Dados.rolar("1d100", { rng: this.rng }).total > v) v = Math.min(99, v + Dados.rolar("1d10", { rng: this.rng }).total);
      this.aviso(`${this.nomeDe(quem)} rolou ${n === 1 ? "1 melhoria" : n + " melhorias"} de Educação: ${v > antes ? `de ${antes} para ${v}` : `continua ${antes}`}.`, quem === "mestre" ? "mestre" : "geral");
      return [{ tipo: "educacao", para: quem, valor: v }];
    },
    "ficha.campo"(quem, a) {
      const f = this.ficha(a.fid, quem);
      const [parte, k, sub] = Array.isArray(a.campo) ? a.campo : [];
      if (parte === "nome") f.nome = texto(a.valor, 40).trim() || f.nome;
      else if (parte === "resumo") f.resumo = texto(a.valor, 120);
      else if (parte === "notas") f.notas = texto(a.valor, 20000);
      else if (parte === "moedas") f.moedas = texto(a.valor, 80);
      else if (parte === "retrato") f.retrato = blob(a.valor);
      else if (parte === "boneco") f.boneco = Boneco.limpar(a.valor);
      else if (parte === "atributos" || parte === "pericias") {
        const c = chave(k);
        if (!tem(f[parte], c) && !Sistemas.obter(f.sistemaId).ficha[parte].some((x) => x.id === c)) recusar("Campo inválido.");
        if (f.criatura && parte === "pericias" && a.valor === null) { delete f.pericias[c]; return; } // o monstro só guarda as perícias que tem
        f[parte][c] = numero(a.valor, -9999, 9999, 0);
      } else if (parte === "recursos") {
        const r = tem(f.recursos, chave(k)) ? f.recursos[k] : null;
        if (!r || (sub !== "v" && sub !== "max")) recusar("Campo inválido.");
        r[sub] = numero(a.valor, sub === "max" ? 0 : -9999, 9999, 0);
      } else if (parte === "outros") {
        const c = chave(k);
        if (!tem(f.outros, c)) recusar("Campo inválido.");
        f.outros[c] = texto(a.valor, 2000);
      } else if (parte === "condicoes") {
        if (!Array.isArray(a.valor)) recusar("Campo inválido.");
        f.condicoes = [...new Set(a.valor.map((c) => texto(c, 40).trim()).filter(Boolean))].slice(0, 20);
      } else recusar("Campo inválido.");
    },
    // Soma em vez de gravar o valor pronto, para toques rápidos e mestre e jogador ao mesmo tempo não se atropelarem.
    "ficha.soma"(quem, a) {
      const f = this.ficha(a.fid, quem), r = tem(f.recursos, chave(a.k)) ? f.recursos[a.k] : recusar("Campo inválido."), n = numero(a.n, -9999, 9999, 0);
      const def = Sistemas.obter(f.sistemaId).ficha.recursos.find((x) => x.id === a.k) || {}, min = def.min != null ? def.min : def.tipo === "barra" ? -9999 : 0;
      r.v = n > 0 ? Math.max(r.v, Math.min(def.tipo === "contador" ? 9999 : r.max, r.v + n)) : Math.min(r.v, Math.max(min, r.v + n));
    },
    "item.soma"(quem, a) {
      const f = this.ficha(a.fid, quem), i = f.inventario.find((x) => x.id === a.id) || recusar("Esse item não está mais no inventário.");
      i.qtd = Math.max(1, Math.min(99999, i.qtd + inteiro(a.n, -9999, 9999, 0)));
    },
    "extra.por"(quem, a) {
      const f = this.ficha(a.fid, quem);
      const x = f.extras.find((i) => i.id === a.id);
      const novo = { nome: texto(a.nome, 60).trim() || "Campo", valor: texto(a.valor, 600) };
      if (x) Object.assign(x, novo);
      else { if (f.extras.length >= 60) recusar("Limite de campos atingido."); f.extras.push({ id: id(), ...novo }); }
    },
    "extra.tirar"(quem, a) { const f = this.ficha(a.fid, quem); f.extras = f.extras.filter((i) => i.id !== a.id); },
    "ataque.por"(quem, a) {
      const f = this.ficha(a.fid, quem), novo = limparAtaque(a.ataque, f.sistemaId) || recusar("Dê um nome para o ataque."), x = f.ataques.find((i) => i.id === (a.ataque || {}).id);
      if (x) Object.assign(x, novo, { id: x.id });
      else { if (f.ataques.length >= 30) recusar("Limite de ataques atingido."); f.ataques.push(novo); }
    },
    "ataque.tirar"(quem, a) { const f = this.ficha(a.fid, quem); f.ataques = f.ataques.filter((i) => i.id !== a.id); },
    "ficha.derivar"(quem, a) { if (!this.derivar(this.ficha(a.fid, quem), false)) recusar("Neste sistema não há essa conta."); },
    // Teste de Sanidade com a perda já descontada: "0/1d6" é quanto se perde ao passar e ao falhar.
    sanidade(quem, a) {
      const f = this.ficha(a.fid, quem), r = f.recursos.san, canal = this.canalDe(quem, a.canal);
      if (!r || f.sistemaId !== this.e.sistemaId || f.sistemaId !== "coc7e") recusar("Esta ficha não usa Sanidade nesta mesa.");
      const [boa, ruim] = (perda(a.perda) || recusar("Escreva a perda assim: 0/1D6.")).split("/"), antes = Math.max(0, r.v);
      const { res, leitura } = this.rolarFormula(quem, { rolagem: "sanidade", vars: { alvo: antes } }), passou = leitura.nivel === "sucesso" || leitura.nivel === "critico", formula = passou ? boa : ruim;
      let p; try { p = Dados.rolar(formula, { rng: leitura.nivel === "desastre" ? () => 0.9999999 : this.rng }); } catch (err) { recusar(err.message); }
      const perdeu = Math.min(antes, Math.max(0, p.total)); r.v = antes - perdeu;
      // A insanidade indefinida soma tudo o que se perdeu no mesmo dia de jogo. O mestre começa um dia novo quando quiser.
      const dia = f.sanDia && f.sanDia.foi > 0 ? f.sanDia : (f.sanDia = { de: antes, foi: 0, avisou: false }); dia.foi += perdeu;
      this.postar({ canal, tipo: "rolagem", de: quem, nome: f.nome, rotulo: "Sanidade", res, leitura: { rotulo: passou ? "Passou" : leitura.nivel === "desastre" ? "Desastre" : "Falhou", nivel: leitura.nivel, detalhe: `${perdeu ? `Perdeu ${perdeu} (${formula.toUpperCase()}).` : "Não perdeu nada."} Sanidade: ${r.v}.` } });
      const poe = (c) => { if (!f.condicoes.includes(c)) f.condicoes.push(c); };
      if (perdeu && !r.v) { poe("Insanidade permanente"); this.aviso(`${f.nome} chegou a 0 de Sanidade e se perdeu para sempre.`, canal); }
      else if (perdeu >= 5) this.aviso(`${f.nome} perdeu 5 ou mais de uma vez. Teste de INT: se passar, começa um acesso de loucura.`, canal);
      if (r.v && perdeu && !dia.avisou && dia.foi >= dia.de / 5) { dia.avisou = true; poe("Insanidade indefinida"); this.aviso(`${f.nome} perdeu ${dia.foi} de Sanidade no mesmo dia, um quinto ou mais do que tinha: insanidade indefinida.`, canal); }
    },
    "ficha.apagar"(quem, a) {
      const f = this.ficha(a.fid, quem);
      delete this.e.fichas[f.id];
      this.e.mapa.pecas = this.e.mapa.pecas.filter((p) => p.fid !== f.id);
      const t = this.e.turnos;
      if (t.ordem.some((o) => o.fid === f.id)) this.tirarDaOrdem((o) => o.fid === f.id);
    },
    "item.por"(quem, a) {
      const f = this.ficha(a.fid, quem), d = a.item || {};
      const dados = {
        nome: texto(d.nome, 80).trim() || recusar("Dê um nome para o item."), qtd: inteiro(d.qtd, 0, 99999, 1), peso: numero(d.peso, 0, 99999, 0),
        desc: texto(d.desc, 1000), equipado: !!d.equipado,
      };
      const i = f.inventario.find((x) => x.id === d.id);
      if (i) Object.assign(i, dados);
      else { if (f.inventario.length >= 200) recusar("Inventário cheio."); f.inventario.push({ id: id(), ...dados }); }
    },
    "item.tirar"(quem, a) { const f = this.ficha(a.fid, quem); f.inventario = f.inventario.filter((x) => x.id !== a.id); },
    "item.dar"(quem, a) {
      const f = this.ficha(a.fid, quem), i = f.inventario.find((x) => x.id === a.id);
      const alvo = Object.prototype.hasOwnProperty.call(this.e.fichas, a.para) ? this.e.fichas[a.para] : null;
      if (!i || !alvo || alvo === f || (quem !== "mestre" && alvo.dono === "mestre")) recusar("Não dá para entregar esse item.");
      if (alvo.inventario.length >= 200) recusar("O inventário de quem recebe está cheio.");
      const q = inteiro(a.qtd, 1, Math.max(1, i.qtd), 1);
      i.qtd -= q;
      if (i.qtd <= 0) f.inventario = f.inventario.filter((x) => x !== i);
      const mesmo = alvo.inventario.find((x) => x.nome === i.nome && x.desc === i.desc && x.peso === i.peso);
      if (mesmo) mesmo.qtd += q; else alvo.inventario.push({ ...i, id: id(), qtd: q, equipado: false });
      const t = `${f.nome} entregou ${q > 1 ? q + " x " : ""}${i.nome} para ${alvo.nome}.`;
      if (f.dono === "mestre") this.aviso(t, alvo.dono); else if (alvo.dono === "mestre") this.aviso(t, "mestre"); else this.aviso(t);
    },
    "peca.mover"(quem, a) {
      const m = this.e.mapa, p = m.pecas.find((x) => x.id === a.id);
      if (!p) recusar("Essa peça não está mais no mapa.");
      if (quem !== "mestre" && this.donoDaPeca(p) !== quem) recusar("Essa peça não é sua.");
      p.x = inteiro(a.x, 0, m.cols - p.tam, p.x); p.y = inteiro(a.y, 0, m.lins - p.tam, p.y);
    },
    "peca.minha"(quem, a) {
      const f = this.ficha(a.fid, quem), m = this.e.mapa;
      if (m.pecas.some((p) => p.fid === f.id)) recusar("Esse personagem já está no mapa.");
      if (m.pecas.length >= 200) recusar("O mapa já tem peças demais.");
      const j = this.e.jogadores[f.dono];
      m.pecas.push({ id: id(), fid: f.id, nome: f.nome, cor: j ? j.cor : "#4a4f57", ...((tam) => ({ tam, x: inteiro(a.x, 0, m.cols - tam, 0), y: inteiro(a.y, 0, m.lins - tam, 0) }))(inteiro(f.tam, 1, 5, 1)), oculta: false, mostrarVida: false });
    },
    apontar(quem, a) {
      const m = this.e.mapa, j = this.e.jogadores[quem];
      return [{ tipo: "apontar", x: numero(a.x, 0, m.cols, 0), y: numero(a.y, 0, m.lins, 0), cor: j ? j.cor : "#ffffff", nome: this.nomeDe(quem) }];
    },
    "turno.passar"(quem) {
      const o = this.vezAtual();
      if (!o || (quem !== "mestre" && (!o.fid || !this.e.fichas[o.fid] || this.e.fichas[o.fid].dono !== quem))) recusar("Ainda não é a sua vez.");
      this.avancar(1);
    },
    "turno.iniciativa"(quem, a) {
      const f = this.ficha(a.fid, quem), s = Sistemas.obter(this.e.sistemaId), ini = s.iniciativa || {};
      if (quem !== "mestre" && !this.e.turnos.ativo) recusar("O mestre ainda não abriu o combate.");
      if (quem !== "mestre" && this.e.turnos.ordem.some((o) => o.fid === f.id)) recusar("Sua iniciativa já está na mesa. Só o mestre pode mudar.");
      let valor;
      if (ini.rolagem) {
        const { res, leitura } = this.rolarFormula(quem, { rolagem: ini.rolagem, vars: a.vars });
        // Onde quem passa age antes dos monstros e quem falha age depois, os do mestre ficam no meio.
        valor = ini.grupos ? (f.dono === "mestre" ? 1 : leitura && leitura.nivel === "sucesso" ? 2 : 0) : res.total + (res.simbolos ? ((res.simbolos.vantagem || 0) - (res.simbolos.ameaca || 0)) / 100 : 0);
        this.postar({ canal: f.dono === "mestre" ? "mestre" : "geral", tipo: "rolagem", de: quem, nome: f.nome, rotulo: "Iniciativa", res, leitura });
      } else if (ini.tipo === "cartas" && (quem !== "mestre" || a.valor == null || a.valor === "")) {
        const { carta, restam } = this.sacar(ini.baralho);
        valor = valorDaCarta(carta);
        this.postar({ canal: f.dono === "mestre" ? "mestre" : "geral", tipo: "carta", de: quem, nome: f.nome, carta, restam });
      } else valor = numero(a.valor, -999, 999, 0);
      this.porNaOrdem({ fid: f.id, nome: f.nome, valor, oculta: null });
      if (this.e.turnos.ativo && !this.e.turnos.vez) this.e.turnos.vez = this.e.turnos.ordem[0].id;
    },
  };

  Mesa.prototype.tirarDaOrdem = function (teste) {
    const t = this.e.turnos;
    const i = t.ordem.findIndex((o) => o.id === t.vez), atualSai = i >= 0 && teste(t.ordem[i]);
    const depois = atualSai ? t.ordem.slice(i + 1).concat(t.ordem.slice(0, i)).find((o) => !teste(o)) : null;
    t.ordem = t.ordem.filter((o) => !teste(o));
    if (atualSai) t.vez = depois ? depois.id : null;
  };

  const SO_MESTRE = {
    "mesa.config"(_q, a) {
      const e = this.e;
      if (a.nome != null) e.nome = texto(a.nome, 60).trim() || e.nome;
      if (a.trancada != null) e.trancada = !!a.trancada;
      if (a.notas != null) e.notas = texto(a.notas, 50000);
      if (a.sistemaId != null) {
        if (!Sistemas.obter(a.sistemaId)) recusar("Sistema desconhecido.");
        e.sistemaId = a.sistemaId;
      }
      if (a.visual != null) { if (a.visual !== "" && !VISUAIS.includes(a.visual)) recusar("Visual desconhecido."); e.visual = a.visual; }
    },
    "jogador.remover"(_q, a) {
      const j = this.e.jogadores[a.pid];
      if (!j) return;
      delete this.e.jogadores[a.pid];
      this.e.trancada = true;
      this.e.removidos.push(a.pid);
      for (const f of Object.values(this.e.fichas)) if (f.dono === a.pid) f.dono = "mestre";
      this.aviso(`${j.nome} saiu da mesa.`);
    },
    "ficha.dono"(_q, a) {
      const f = this.ficha(a.fid, "mestre");
      if (a.dono !== "mestre" && !this.e.jogadores[a.dono]) recusar("Esse jogador não está na mesa.");
      f.dono = a.dono;
      for (const p of this.e.mapa.pecas) if (p.fid === f.id) p.cor = a.dono === "mestre" ? "#4a4f57" : this.e.jogadores[a.dono].cor;
    },
    "ficha.copiar"(_q, a) {
      const f = this.ficha(a.fid, "mestre");
      if (Object.keys(this.e.fichas).length >= 240) recusar("Limite de fichas atingido.");
      const c = JSON.parse(JSON.stringify(f));
      delete c.pedido; c.id = id(); c.dono = "mestre"; c.nome = texto(`${f.nome} 2`, 40);
      this.e.fichas[c.id] = c;
    },
    // Põe na mesa um monstro pronto do acervo ou um que o mestre criou: uma ficha por criatura e, se pedir, a peça escondida no mapa.
    "monstro.por"(_q, a) {
      const e = this.e, sid = e.sistemaId, pronto = Acervo.monstro(sid, a.id), base = pronto ? limparMonstro({ ...pronto, boneco: pronto.boneco.classe ? { ...Boneco.padrao(pronto.boneco.classe), ...pronto.boneco.jeito } : pronto.boneco }, sid) : e.monstros.find((m) => m.id === a.id && m.sid === sid);
      if (!base) recusar("Esse monstro não existe mais.");
      const qtd = inteiro(a.qtd, 1, 12, 1), m = e.mapa, iguais = Object.values(e.fichas).filter((f) => f.criatura === base.nome), fids = [];
      if (Object.keys(e.fichas).length + qtd > 240) recusar("Limite de fichas atingido.");
      if (a.mapa && m.pecas.length + qtd > 200) recusar("O mapa já tem peças demais.");
      let n = iguais.reduce((x, f) => Math.max(x, Number((/ (\d+)$/.exec(f.nome) || [0, 1])[1])), 0);
      for (let i = 0; i < qtd; i++) {
        const f = novaFicha(sid, "mestre", qtd > 1 || n ? `${base.nome} ${++n}` : base.nome), c = JSON.parse(JSON.stringify(base));
        Object.assign(f, { criatura: base.nome, tam: c.tam, boneco: c.boneco, resumo: texto(pronto ? pronto.grupo : "Monstro da mesa", 120), atributos: c.atributos, pericias: c.pericias, outros: c.outros, recursos: {}, notas: c.desc, sanidade: c.sanidade,
          ataques: c.ataques.map((x) => ({ ...x, id: id() })), extras: c.extras.map((x) => ({ id: id(), ...x })) });
        for (const k of Object.keys(c.recursos)) f.recursos[k] = { v: c.recursos[k], max: c.recursos[k] };
        e.fichas[f.id] = f; fids.push(f.id);
        if (a.mapa) m.pecas.push({ id: id(), fid: f.id, nome: f.nome, cor: "#4a4f57", tam: Math.min(c.tam, m.cols, m.lins), ...this.vaga(inteiro(a.x, 0, m.cols - 1, 0), inteiro(a.y, 0, m.lins - 1, 0), Math.min(c.tam, m.cols, m.lins)), oculta: a.oculta !== false, mostrarVida: false });
      }
      return [{ tipo: "monstros", para: "mestre", fids, mapa: !!a.mapa }];
    },
    "dia.novo"() { for (const f of Object.values(this.e.fichas)) if (f.sanDia) f.sanDia = null; this.aviso("Começou um novo dia de jogo."); },
    "monstro.salvar"(_q, a) {
      const e = this.e, novo = limparMonstro(a.monstro, e.sistemaId), x = e.monstros.find((m) => m.id === a.id);
      if (x) Object.assign(x, novo);
      else { if (e.monstros.length >= 100) recusar("Limite de monstros atingido."); e.monstros.push({ id: id(), sid: e.sistemaId, ...novo }); }
    },
    "monstro.tirar"(_q, a) { this.e.monstros = this.e.monstros.filter((m) => m.id !== a.id); },
    "classe.salvar"(_q, a) {
      const e = this.e, nova = limparClasse(a.classe, e.sistemaId), x = e.classes.find((c) => c.id === a.id);
      if (x) Object.assign(x, nova);
      else { if (e.classes.length >= 40) recusar("Limite de classes atingido."); e.classes.push({ id: id(), sid: e.sistemaId, ...nova }); }
    },
    "classe.tirar"(_q, a) { this.e.classes = this.e.classes.filter((c) => c.id !== a.id); },
    "mapa.config"(_q, a) {
      const m = this.e.mapa;
      if (a.fundo != null) { if (!FUNDOS.includes(a.fundo)) recusar("Fundo desconhecido."); m.fundo = a.fundo; }
      if (a.cenario != null) { if (a.cenario !== "" && !Cenarios.IDS.includes(a.cenario)) recusar("Lugar desconhecido."); m.cenario = a.cenario; }
      if (a.luz != null) { if (!Cenarios.LUZES.includes(a.luz)) recusar("Luz desconhecida."); m.luz = a.luz; }
      if (a.imagem !== undefined) m.imagem = blob(a.imagem);
      const cols = a.cols != null ? inteiro(a.cols, 5, 60, m.cols) : m.cols, lins = a.lins != null ? inteiro(a.lins, 5, 60, m.lins) : m.lins;
      const cobertas = m.nevoa && (cols !== m.cols || lins !== m.lins) ? m.pecas.filter((p) => !this.casaAberta(p)) : [];
      if (a.centro) crescer(m, cols, lins); else { m.cols = cols; m.lins = lins; }
      if (a.grade != null) m.grade = !!a.grade;
      if (a.medida != null) m.medida = texto(a.medida, 20);
      if (a.nevoa != null) m.nevoa = !!a.nevoa;
      if (a.abrirTudo) for (let y = 0; y < m.lins; y++) for (let x = 0; x < m.cols; x++) m.abertas[`${x},${y}`] = 1;
      if (a.cobrirTudo) m.abertas = {};
      for (const p of m.pecas) { p.x = Math.max(0, Math.min(p.x, m.cols - p.tam)); p.y = Math.max(0, Math.min(p.y, m.lins - p.tam)); }
      for (const p of cobertas) if (!a.abrirTudo && (this.donoDaPeca(p) || "mestre") === "mestre" && this.casaAberta(p)) p.oculta = true; // o mapa encolheu e empurrou quem estava na névoa para uma casa aberta
    },
    "mapa.nevoa"(_q, a) {
      const m = this.e.mapa;
      if (!Array.isArray(a.casas) || a.casas.length > 3600) recusar("Pedido inválido.");
      for (const [x, y] of a.casas) {
        if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= m.cols || y >= m.lins) continue;
        if (a.abrir) m.abertas[`${x},${y}`] = 1; else delete m.abertas[`${x},${y}`];
      }
    },
    "peca.nova"(_q, a) {
      const m = this.e.mapa;
      if (m.pecas.length >= 200) recusar("O mapa já tem peças demais.");
      const f = a.fid ? this.ficha(a.fid, "mestre") : null, tam = inteiro(a.tam, 1, 5, inteiro(f && f.tam, 1, 5, 1));
      const j = f && this.e.jogadores[f.dono];
      m.pecas.push({ id: id(), fid: f ? f.id : null, nome: texto(a.nome, 40).trim() || (f ? f.nome : "Peça"), cor: cor(a.cor, j ? j.cor : "#4a4f57"), tam,
        x: inteiro(a.x, 0, m.cols - tam, 0), y: inteiro(a.y, 0, m.lins - tam, 0), oculta: !!a.oculta, mostrarVida: false, boneco: f ? null : Boneco.limpar(a.boneco) });
    },
    "peca.editar"(_q, a) {
      const m = this.e.mapa, p = m.pecas.find((x) => x.id === a.id);
      if (!p) recusar("Essa peça não está mais no mapa.");
      if (a.nome != null) p.nome = texto(a.nome, 40).trim() || p.nome;
      if (a.cor != null) p.cor = cor(a.cor, p.cor);
      if (a.boneco !== undefined && !p.fid) p.boneco = Boneco.limpar(a.boneco);
      if (a.oculta != null) p.oculta = !!a.oculta;
      if (a.mostrarVida != null) p.mostrarVida = !!a.mostrarVida;
      if (a.tam != null) { p.tam = inteiro(a.tam, 1, 5, 1); p.x = Math.min(p.x, m.cols - p.tam); p.y = Math.min(p.y, m.lins - p.tam); }
    },
    "peca.apagar"(_q, a) { const m = this.e.mapa; m.pecas = m.pecas.filter((p) => p.id !== a.id); },
    "turno.abrir"() {
      const t = this.e.turnos;
      if (t.ativo) return;
      Object.assign(t, { ativo: true, andou: false, cartas: 1, rodada: 1, vez: t.ordem.length ? t.ordem[0].id : null });
      this.e.baralho = { tipo: null, restam: [] };
      this.aviso("O combate começou. Rolem iniciativa!");
      return [{ tipo: "efeito", nome: "tambor" }];
    },
    "turno.encerrar"() { this.e.turnos = { ativo: false, rodada: 1, vez: null, ordem: [] }; this.aviso("Fim do combate."); },
    "turno.por"(_q, a) {
      this.porNaOrdem({ fid: null, nome: texto(a.nome, 40).trim() || "Sem nome", valor: (Sistemas.obter(this.e.sistemaId).iniciativa || {}).grupos ? 1 : numero(a.valor, -999, 999, 0), oculta: !!a.oculta });
      const t = this.e.turnos;
      if (t.ativo && !t.vez) t.vez = t.ordem[0].id;
    },
    "turno.editar"(_q, a) {
      const o = this.e.turnos.ordem.find((x) => x.id === a.id);
      if (!o) return;
      if (a.valor != null) { o.valor = numero(a.valor, -999, 999, o.valor); this.ordenar(); }
      if (a.oculta != null) o.oculta = !!a.oculta;
    },
    "turno.tirar"(_q, a) { this.tirarDaOrdem((o) => o.id === a.id); },
    "turno.ir"(_q, a) { const t = this.e.turnos; if (t.ativo && t.ordem.some((o) => o.id === a.id)) { t.vez = a.id; t.andou = true; } },
    "turno.andar"(_q, a) { this.avancar(a.passo === -1 ? -1 : 1); },
    "relogio.por"(_q, a) {
      const r = this.e.relogios.find((x) => x.id === a.id);
      const fatias = inteiro(a.fatias, 2, 20, r ? r.fatias : 6);
      const d = { nome: a.nome == null && r ? r.nome : texto(a.nome, 60).trim() || "Relógio", fatias, cheias: inteiro(a.cheias, 0, fatias, r ? Math.min(r.cheias, fatias) : 0), oculto: a.oculto == null ? !!(r && r.oculto) : !!a.oculto };
      if (r) Object.assign(r, d);
      else { if (this.e.relogios.length >= 20) recusar("Limite de relógios atingido."); this.e.relogios.push({ id: id(), ...d }); }
    },
    "relogio.tirar"(_q, a) { this.e.relogios = this.e.relogios.filter((r) => r.id !== a.id); },
    audio(_q, a) {
      const x = this.e.audio;
      if (a.video !== undefined) { if (a.video !== null && !/^[\w-]{11}$/.test(a.video)) recusar("Link do YouTube inválido."); x.video = a.video; x.pos = 0; }
      if (a.pos != null) x.pos = numero(a.pos, 0, 360000, 0);
      if (a.repetir != null) x.repetir = !!a.repetir;
      if (a.tocando != null) x.tocando = !!a.tocando && !!x.video;
      if (!x.video) x.tocando = false;
      x.em = this.agora();
    },
    efeito(_q, a) { if (!EFEITOS.includes(a.nome)) recusar("Efeito desconhecido."); return [{ tipo: "efeito", nome: a.nome }]; },
    cena(_q, a) { this.e.cena = a.imagem ? { imagem: blob(a.imagem), titulo: texto(a.titulo, 100) } : null; },
  };

  const Modulo = { LADO, Mesa, Recusa, novoEstado, novaFicha, id, CORES, FUNDOS, VISUAIS, EFEITOS, MAX_JOGADORES };
  if (typeof module !== "undefined" && module.exports) module.exports = Modulo; else raiz.MesaRPG = Modulo;
})(typeof window !== "undefined" ? window : globalThis);
