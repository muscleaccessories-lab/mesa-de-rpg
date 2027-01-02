/* Mapa de batalha: dados, toques, régua e plaquinhas. Desenha tudo em 2D ou, quando o aparelho aguenta, deixa o mundo com a cena 3D (js/cena3d.js) e fica só com o que vai por cima. */
(function (raiz) {
  "use strict";
  const C = 40; // medida de uma casa antes do zoom
  function acaso(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  // Cada terreno: a cor de baixo (aparece até a textura chegar), o risco do quadriculado e o brilho ao lado dele, que faz o risco parecer talhado.
  const TERRENOS = {
    pergaminho: { cor: "#d9bf8a", linha: "rgba(84,48,14,.42)", brilho: "rgba(255,248,220,.42)" },
    pedra: { cor: "#6b6862", linha: "rgba(8,8,10,.62)", brilho: "rgba(255,255,255,.13)" },
    grama: { cor: "#4f7a2f", linha: "rgba(10,28,4,.5)", brilho: "rgba(232,255,190,.16)" },
    areia: { cor: "#cfa463", linha: "rgba(84,48,10,.42)", brilho: "rgba(255,246,214,.34)" },
    agua: { cor: "#1f5f80", linha: "rgba(2,20,34,.5)", brilho: "rgba(205,240,255,.2)" },
    madeira: { cor: "#7d4a28", linha: "rgba(22,8,2,.6)", brilho: "rgba(255,220,170,.16)" },
    ladrilho: { cor: "#b9b1a0", linha: "rgba(28,22,16,.42)", brilho: "rgba(255,255,255,.12)" },
    concreto: { cor: "#77766f", linha: "rgba(10,10,12,.5)", brilho: "rgba(255,255,255,.13)" },
    asfalto: { cor: "#3c3d3f", linha: "rgba(0,0,0,.6)", brilho: "rgba(255,255,255,.12)" },
  };
  const TEXTURAS = new Map(); // figura de cada terreno, 800 px para 10 casas, sem emenda
  function textura(nome, chegou) {
    let t = TEXTURAS.get(nome);
    if (!t) { t = { img: new Image(), quem: new Set() }; TEXTURAS.set(nome, t); t.img.onload = () => { t.ok = true; t.quem.forEach((f) => f()); t.quem.clear(); }; t.img.onerror = () => { TEXTURAS.delete(nome); }; t.img.src = `arte/t-${nome}.webp`; }
    if (!t.ok) t.quem.add(chegou);
    return t.ok ? t.img : null;
  }
  const T = () => raiz.Temas.cores; // cores e letras da época da mesa

  // Móveis vistos de cima no mapa em 2D: que peça é, largura e fundo em casas, cor e forma.
  const MAD = "rgba(112,68,34,.86)", FER = "rgba(120,132,134,.86)", PED = "rgba(128,126,122,.88)", PAN = "rgba(150,62,52,.84)";
  const PLANTA = [[/tree_pine/, 1.7, 1.7, "rgba(74,96,36,.88)", "copa"], [/tree_dead/, 1.1, 1.1, "rgba(86,66,46,.8)", "copa"], [/crypt/, 3, 3.4, PED], [/coffin/, 0.8, 1.7, MAD], [/gravestone|gravemarker|c_grave_/, 0.62, 0.8, PED, "cruz"], [/table_long/, 1, 2, MAD], [/table_medium_long/, 1.5, 1, MAD], [/table_(medium|low)/, 1, 1, MAD], [/table_small/, 0.6, 0.6, MAD, "roda"], [/barrel|keg|s_tambor/, 0.7, 0.7, MAD, "roda"], [/crate|box|trunk|chest/, 0.9, 0.7, MAD], [/bed_double|s_cama/, 1.9, 2.1, PAN], [/bed/, 1, 1.9, PAN], [/couch/, 1.9, 0.8, PAN], [/armchair/, 0.9, 0.9, PAN], [/stool/, 0.36, 0.36, MAD, "roda"], [/chair/, 0.42, 0.42, MAD], [/cabinet|shelves|s_estante|s_relogio/, 1, 0.45, MAD], [/s_piano/, 1.6, 0.8, "rgba(34,24,20,.88)"], [/s_lareira/, 1.8, 0.7, PED], [/s_leito|s_mesa_cirurgia/, 0.9, 1.9, "rgba(206,214,208,.88)"], [/s_fogueira/, 1, 1, "rgba(206,96,26,.86)", "roda"], [/s_tronco/, 1.5, 0.4, MAD], [/s_barraca/, 1.9, 2.1, "rgba(168,142,92,.88)"], [/s_pedra|rubble|s_entulho/, 0.8, 0.8, PED, "copa"], [/s_balcao|s_escrivaninha/, 1.3, 0.7, MAD], [/s_(armario|arquivo|geladeira|fogao|gerador|gaveteiro|carrinho|pia)/, 0.9, 0.6, FER], [/pillar|column/, 0.7, 0.7, PED]];

  const PARADO = raiz.matchMedia("(prefers-reduced-motion: reduce)");

  // O 3D só vem quando alguém senta à mesa, para a capa abrir leve.
  const ARQUIVOS = ["lib/three.min.js", "pecas3d.js", "bichos3d.js", "motor3d.js", "cena3d.js"];
  let trazendo = null;
  const versao = () => { const e = document.querySelector('script[src*="mapa.js"]'); return e ? (/\?.*$/.exec(e.getAttribute("src")) || [""])[0] : ""; };
  function trazer3D() {
    if (!trazendo) trazendo = ARQUIVOS.reduce((p, a) => p.then(() => new Promise((ok, mal) => { const e = document.createElement("script"); e.src = "js/" + a + versao(); e.onload = ok; e.onerror = () => mal(new Error("não veio " + a)); document.head.append(e); })), Promise.resolve()).then(() => { raiz.Motor3D.versao = versao(); });
    trazendo.catch(() => { trazendo = null; }); return trazendo;
  }
  const guardado = (v) => { try { if (v === undefined) return localStorage.getItem("tavola-mapa"); localStorage.setItem("tavola-mapa", v); } catch (_) { /* navegador sem gaveta: vale só agora */ } return null; };

  class Mapa {
    constructor(canvas, op) {
      this.c = canvas; this.x = canvas.getContext("2d"); this.op = op;
      this.m = null; this.esc = 1; this.ox = 0; this.oy = 0; this.dedos = new Map(); this.fer = "mover";
      this.imgs = new Map(); this.pontos = []; this.pintadas = new Map(); this.sujo = false; this.encaixado = false; this.anima = new Map(); this.tela = document.createElement("canvas"); // o terreno é sempre redesenhado na mesma tela: o iPhone demora a devolver a memória das que são trocadas
      this.eventos();
      new ResizeObserver(() => {
        const w = this.w, h = this.h; this.ajustar(); if (this.v3) { try { this.v3.medir(this.w, this.h); } catch (e) { this.sem3D(e); } return; }
        if (!this.encaixado || !w) this.chegar(); else if (this.w) { this.ox += (this.w - w) / 2; this.oy += (this.h - h) / 2; this.zoom(1); } // girou a tela: o meio continua no meio
        this.desenhar(); // já, e não no próximo quadro: mudar o tamanho apaga a tela, e o mapa piscaria preto
      }).observe(canvas);
    }
    ajustar() {
      const d = Math.min(devicePixelRatio || 1, 2);
      this.w = this.c.clientWidth; this.h = this.c.clientHeight;
      this.c.width = Math.max(1, Math.round(this.w * d)); this.c.height = Math.max(1, Math.round(this.h * d)); this.d = d;
    }
    // ---------- 3D ----------
    static quer3D() { const u = new URLSearchParams(location.search).get("mapa"); return u ? u !== "2d" : guardado() !== "2d"; }
    async ligar3D() {
      if (this.v3 || this.ligando) return !!this.v3; this.ligando = true; this.soltar(); this.avisar("trazendo");
      try {
        if (typeof raiz.DecompressionStream !== "function" || !raiz.WebGL2RenderingContext) { this.nunca3D = true; throw new Error("navegador antigo"); }
        await trazer3D(); const t = document.createElement("canvas"); t.className = "mundo"; t.setAttribute("aria-hidden", "true"); this.c.before(t);
        let v = null; try { v = new raiz.Cena3D(this, t); await v.preparar(); if (v.caiu) throw new Error("a placa de vídeo largou a cena"); this.v3 = v; } catch (e) { if (v) v.largar(); t.remove(); throw e; }
        this.ajustar(); this.v3.medir(this.w, this.h); this.chBase = null; this.anima.clear(); if (this.m) this.dados(this.m, this.info); if (this.v3) { this.falhou3D = false; guardado("3d"); }
      } catch (e) { console.warn("Mapa em 2D:", e.message); if (this.v3) this.sem3D(e); this.falhou3D = true; }
      this.ligando = false; this.avisar(this.v3 ? "3d" : "2d"); return !!this.v3;
    }
    desligar3D(porEscolha) { if (porEscolha) guardado("2d"); if (!this.v3) return; const v = this.v3; this.v3 = null; this.soltar(); try { v.largar(); } catch (e) { console.warn(e); } v.c.remove(); this.base = null; this.chBase = null; this.ajustar(); if (this.m) { this.dados(this.m, this.info); this.chegar(); } this.avisar("2d"); }
    // A placa de vídeo largou a cena: segue em 2D, sem perder nada. Quando a pessoa volta para a página, tenta o 3D mais uma vez.
    sem3D(e) {
      if (!this.v3) return; if (e) console.warn("Mapa em 2D:", e); this.falhou3D = true; this.desligar3D(); this.tombos = (this.tombos || 0) + 1; if (this.tombos > 2 || this.volta) return;
      this.volta = () => { if (document.hidden) return; document.removeEventListener("visibilitychange", this.volta); this.volta = null; if (this.m && Mapa.quer3D()) this.ligar3D(); }; document.addEventListener("visibilitychange", this.volta);
    }
    soltar() { this.arr = null; this.med = null; this.pan = null; this.alvo = null; this.pinca = null; this.roda = null; this.pintando = false; this.pintadas.clear(); this.demais = this.dedos.size > 0; } // trocou de modo no meio de um toque: o dedo só volta a valer depois de levantar
    avisar(q) { this.c.parentNode.classList.toggle("trazendo3d", q === "trazendo"); this.c.parentNode.classList.toggle("em3d", q === "3d"); if (this.op.modo) this.op.modo(q); }

    dados(m, info) {
      const mudou = !this.m || this.m.cols !== m.cols || this.m.lins !== m.lins, trocou = this.m && !this.m.imagem !== !m.imagem;
      if (!this.v3 && !mudou && !PARADO.matches && !document.hidden) this.reparar(this.m.pecas, m.pecas);
      this.m = m; this.info = info;
      const ch = [m.fundo, m.imagem, m.cols, m.lins, m.grade, raiz.Cenarios.de(m, raiz.Temas.id)].join("|");
      if (ch !== this.chBase) { this.chBase = ch; this.base = null; }
      if (this.v3) { try { if (this.w !== this.c.clientWidth || this.h !== this.c.clientHeight) { this.ajustar(); this.v3.medir(this.w, this.h); } if (!this.base) { this.fazerBase(); this.v3.novoChao(); } this.v3.dados(); } catch (e) { this.sem3D(e); return; } if (this.esperada) this.focarQuando(this.esperada); return; }
      if (mudou) this.chegar(); else if (trocou && this.encaixado) this.zoom(1);
      if (this.esperada) this.focarQuando(this.esperada);
      this.pedir();
    }
    // Peça que mudou de casa vai aos pulinhos até lá; peça nova cai na mesa.
    reparar(antes, agora) {
      const era = new Map(antes.map((p) => [p.id, p])), t = performance.now();
      for (const p of agora) {
        const a = era.get(p.id);
        if (!a) this.anima.set(p.id, { t, dura: 420, cai: true });
        else if (a.x !== p.x || a.y !== p.y) { const casas = Math.max(Math.abs(a.x - p.x), Math.abs(a.y - p.y)); this.anima.set(p.id, { t, dura: Math.min(900, 220 + casas * 90), x: a.x, y: a.y, pulos: Math.min(4, Math.ceil(casas / 2)) }); }
      }
    }
    onde(p, agora) {
      const a = this.anima.get(p.id); if (!a) return { x: p.x, y: p.y, alto: 0 };
      const k = (agora - a.t) / a.dura; if (k >= 1) { this.anima.delete(p.id); return { x: p.x, y: p.y, alto: 0 }; }
      if (a.cai) return { x: p.x, y: p.y, alto: k < 0.6 ? 2.2 * (1 - (k / 0.6) ** 2) : 0.22 * Math.sin((k - 0.6) / 0.4 * Math.PI) };
      const e = k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2;
      return { x: a.x + (p.x - a.x) * e, y: a.y + (p.y - a.y) * e, alto: 0.3 * Math.abs(Math.sin(k * Math.PI * a.pulos)) };
    }
    focar(p) { if (this.v3) return this.v3.focar(p); if (this.esc * C * p.tam < 44) this.esc = 44 / (C * p.tam); this.ox = this.w / 2 - (p.x + p.tam / 2) * C * this.esc; this.oy = this.h / 2 - (p.y + p.tam / 2) * C * this.esc; this.prender(); this.pedir(); }
    // A peça pode ainda estar a caminho: olha para ela assim que chegar.
    focarQuando(f) { const p = this.m && this.m.pecas.find(f); if (p) { this.esperada = null; this.focar(p); } else this.esperada = f; }
    // Escala em que o quadriculado cobre a tela toda, sem sobrar faixa vazia.
    cobrir() { return Math.max(this.w / (this.m.cols * C), this.h / (this.m.lins * C)); }
    // Imagem e mapa pequeno podem ser vistos por inteiro, mesmo sobrando borda. A mesa comum nunca deixa borda.
    solto() { return !!this.m.imagem || Math.min(this.m.cols, this.m.lins) < 30; }
    menor() { const f = 28; return this.solto() ? Math.min((this.w - f) / (this.m.cols * C), (this.h - f) / (this.m.lins * C)) : this.cobrir(); }
    olhar(esc) {
      if (!this.m || !this.w || !this.h) return;
      // No meio de todas as peças; se não couberem juntas na tela, no personagem de quem está olhando ou na peça mais central.
      this.esc = esc; const m = this.m, s = C * esc, de = (p) => [p.x + p.tam / 2, p.y + p.tam / 2], xs = m.pecas.map((p) => de(p)[0]), ys = m.pecas.map((p) => de(p)[1]);
      let [x, y] = xs.length ? [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2] : [m.cols / 2, m.lins / 2];
      if (xs.length && ((Math.max(...xs) - Math.min(...xs) + 1) * s > this.w || (Math.max(...ys) - Math.min(...ys) + 1) * s > this.h)) { const longe = (p) => Math.hypot(de(p)[0] - x, de(p)[1] - y), minhas = m.pecas.filter((p) => p.dono && p.dono === this.info.quem); [x, y] = de((minhas.length ? minhas : m.pecas).reduce((a, b) => (longe(b) < longe(a) ? b : a))); }
      this.ox = this.w / 2 - x * s; this.oy = this.h / 2 - y * s;
      this.encaixado = true; this.prender(0); this.pedir();
    }
    // Ao chegar, o quadriculado cobre a tela com casas boas para o dedo, no meio de quem já está no mapa.
    chegar() { if (this.v3) return this.m && this.v3.chegar(); if (this.m && this.w && this.h) this.olhar(Math.min(Math.max(this.menor(), 4), Math.max(this.cobrir(), Math.min(44, Math.max(34, Math.min(this.w, this.h) / 11)) / C))); }
    esquecer() { this.m = null; if (this.v3) { this.v3.chLugar = null; this.v3.ultimaVez = undefined; this.v3.pronta = false; this.v3.esvaziar(); } this.imgs.clear(); this.tombos = 0; this.encaixado = false; this.anima.clear(); this.esperada = null; this.pedir(); } // saiu da mesa: a próxima começa do zero
    encaixar() { if (this.v3) return this.m && this.v3.encaixar(); if (this.m && this.w && this.h) this.olhar(this.menor()); }
    zoom(f, x = this.w / 2, y = this.h / 2) {
      const n = Math.max(this.menor(), Math.min(4, this.esc * f)), k = n / this.esc;
      this.ox = x - (x - this.ox) * k; this.oy = y - (y - this.oy) * k; this.esc = n; this.prender(); this.pedir();
    }
    prender(f = 60) {
      const eixo = (o, tela, tudo) => tudo < tela - 0.5 ? (tela - tudo) / 2 : Math.min(f, Math.max(tela - tudo - f, o)); // a folga deixa tirar a borda de baixo dos botões
      this.ox = eixo(this.ox, this.w, this.m.cols * C * this.esc); this.oy = eixo(this.oy, this.h, this.m.lins * C * this.esc);
    }
    casa(px, py) { if (this.v3) return this.v3.casa(px, py); return [(px - this.ox) / (C * this.esc), (py - this.oy) / (C * this.esc)]; }
    centroLivre() {
      const [cx, cy] = this.casa(this.w / 2, this.h / 2), m = this.m, usadas = new Set(m.pecas.flatMap((p) => { const l = []; for (let a = 0; a < p.tam; a++) for (let b = 0; b < p.tam; b++) l.push(`${p.x + a},${p.y + b}`); return l; }));
      const x0 = Math.min(m.cols - 1, Math.max(0, Math.floor(cx))), y0 = Math.min(m.lins - 1, Math.max(0, Math.floor(cy)));
      for (let r = 0; r < 60; r++) for (let y = y0 - r; y <= y0 + r; y++) for (let x = x0 - r; x <= x0 + r; x++)
        if (Math.max(Math.abs(x - x0), Math.abs(y - y0)) === r && x >= 0 && y >= 0 && x < m.cols && y < m.lins && !usadas.has(`${x},${y}`)) return { x, y };
      return { x: x0, y: y0 };
    }
    pedir() { if (this.v3) { try { if (this.m) { if (!this.base) { this.fazerBase(); this.v3.novoChao(); } if (this.m.nevoa) this.v3.abrindo = true; this.v3.acordar(); } else this.x.clearRect(0, 0, this.c.width, this.c.height); } catch (e) { this.sem3D(e); } return; } if (!this.sujo) { this.sujo = true; requestAnimationFrame(() => { this.sujo = false; this.desenhar(); }); } }

    imagem(id) {
      if (!id) return null;
      const i = this.imgs.get(id);
      if (i) return i.ok ? i.img : null;
      const e = { ok: false, img: new Image() }; this.imgs.set(id, e);
      this.op.arquivo(id).then((a) => { e.img.onload = () => { e.ok = true; if (this.m && this.m.imagem === id) this.base = null; if (this.v3 && this.m) { try { this.v3.dados(); } catch (er) { this.sem3D(er); } } this.pedir(); }; e.img.src = a.url; }).catch(() => { setTimeout(() => { this.imgs.delete(id); this.pedir(); }, 5000); });
      return null;
    }
    fazerBase() {
      // Desenha com até 72 pontos por casa, para a textura ficar nítida; em mapa enorme desce, porque o iPhone recusa tela maior que 16 milhões de pontos.
      const m = this.m, D = Math.floor(Math.min(72, Math.sqrt(12e6 / (m.cols * m.lins)))), b = this.tela, W = m.cols * D, H = m.lins * D;
      b.width = W; b.height = H;
      const nome = TERRENOS[m.fundo] ? m.fundo : "pergaminho", x = b.getContext("2d"), t = TERRENOS[nome], r = acaso(m.cols * 131 + m.lins * 17 + nome.length), lugar = raiz.Cenarios.montar(raiz.Cenarios.de(m, raiz.Temas.id), m.cols, m.lins);
      x.fillStyle = t.cor; x.fillRect(0, 0, W, H);
      const img = this.imagem(m.imagem), tex = m.imagem ? null : textura(nome, () => { this.base = null; this.pedir(); });
      if (img) {
        const k = Math.max(W / img.width, H / img.height);
        x.drawImage(img, (W - img.width * k) / 2, (H - img.height * k) / 2, img.width * k, img.height * k);
      } else if (tex) {
        const L = D * 10, forrar = (tx) => { for (let j = 0; j < H; j += L) for (let i = 0; i < W; i += L) x.drawImage(tx, i, j, L + 0.5, L + 0.5); }; forrar(tex);
        for (const [q, x0, y0, x1, y1] of lugar.chao) { const tx = textura(q, () => { this.base = null; this.pedir(); }); x.save(); x.beginPath(); x.rect(x0 * D, y0 * D, (x1 - x0) * D, (y1 - y0) * D); x.clip(); x.fillStyle = TERRENOS[q].cor; x.fillRect(x0 * D, y0 * D, (x1 - x0) * D, (y1 - y0) * D); if (tx) forrar(tx); x.restore(); }
        // Manchas largas de luz e sombra por cima, para a repetição da textura não aparecer.
        for (let i = 0; i < m.cols * m.lins * 0.05; i++) { const a = r() * W, c = r() * H, R = D * (3 + r() * 6), g = x.createRadialGradient(a, c, 0, a, c, R), cor = r() < 0.5 ? "30,14,4" : "255,244,214", f = 0.05 + r() * 0.1; g.addColorStop(0, `rgba(${cor},${f})`); g.addColorStop(1, `rgba(${cor},0)`); x.fillStyle = g; x.fillRect(a - R, c - R, 2 * R, 2 * R); }
      }
      if (m.grade) {
        const risca = (cor, z, g) => { x.strokeStyle = cor; x.lineWidth = g; x.beginPath(); for (let i = 1; i < m.cols; i++) { x.moveTo(i * D + z, 0); x.lineTo(i * D + z, H); } for (let j = 1; j < m.lins; j++) { x.moveTo(0, j * D + z); x.lineTo(W, j * D + z); } x.stroke(); };
        const g = Math.max(1, D / 44); const u = lugar.chao.length ? TERRENOS.concreto : t; risca(img ? "rgba(255,255,255,.2)" : u.brilho, g, g); risca(img ? "rgba(0,0,0,.42)" : u.linha, 0, g);
      }
      if (!this.v3) this.planta(x, D, lugar);
      this.base = b;
    }
    // No 2D o cenário vira planta baixa: paredes grossas, vãos das portas e a sombra dos móveis.
    planta(x, D, lugar) {
      x.save(); x.lineCap = "square"; for (const [cor, g] of [["rgba(0,0,0,.35)", 0.62], ["#26211f", 0.4], ["#6f675f", 0.24]]) { x.strokeStyle = cor; x.lineWidth = D * g; x.beginPath(); for (const m of lugar.muros) for (const d of m.t) { x.moveTo(m.x * D, m.y * D); x.lineTo((m.x + (d === "L" ? 1 : d === "O" ? -1 : 0)) * D, (m.y + (d === "S" ? 1 : d === "N" ? -1 : 0)) * D); } x.stroke(); }
      x.lineJoin = "round"; for (const o of lugar.objetos) {
        const f = !o.alto && PLANTA.find((q) => q[0].test(o.n)); if (!f) continue; const [, l, a, cor, forma] = f, w = l * D * o.s, h = a * D * o.s;
        x.save(); x.translate(o.x * D, o.y * D); x.rotate(-o.g * Math.PI / 180); x.fillStyle = cor; x.strokeStyle = "rgba(20,10,4,.6)"; x.lineWidth = Math.max(1, D / 30); x.beginPath();
        if (forma === "copa") for (let i = 0; i <= 18; i++) { const q = i / 18 * Math.PI * 2, r = w / 2 * (i % 2 ? 0.82 : 1); x.lineTo(Math.cos(q) * r, Math.sin(q) * r); } else if (forma === "roda") x.arc(0, 0, w / 2, 0, 7); else if (forma === "cruz") { const g = w * 0.16; x.rect(-g, -h / 2, 2 * g, h); x.rect(-w / 2, -h * 0.22, w, 2 * g); } else x.rect(-w / 2, -h / 2, w, h);
        x.closePath(); x.stroke(); x.fill(); if (!forma) { x.strokeStyle = "rgba(255,240,210,.22)"; x.strokeRect(-w / 2 + D * 0.07, -h / 2 + D * 0.07, Math.max(1, w - D * 0.14), Math.max(1, h - D * 0.14)); } x.restore();
      }
      x.restore();
    }
    aberta(x, y) { const k = `${x},${y}`; return this.pintadas.has(k) ? this.pintadas.get(k) : !!this.m.abertas[k]; }

    // Por cima da cena 3D: nomes, vida, números de dano, régua e dedo apontando.
    sobrepor(agora) {
      const x = this.x, v = this.v3, m = this.m; if (!v || !m) return; x.setTransform(this.d, 0, 0, this.d, 0, 0); x.clearRect(0, 0, this.w, this.h); const ref = v.tela(v.alvo.x, v.alvo.y), ref2 = v.tela(v.alvo.x + Math.cos(v.alvo.giro), v.alvo.y - Math.sin(v.alvo.giro)), s = Math.hypot(ref2[0] - ref[0], ref2[1] - ref[1]);
      if (this.arr && this.arr.mexeu) { const a = this.arr, cx = Math.round(a.x), cy = Math.round(a.y), q = [[0, 0], [a.tam, 0], [a.tam, a.tam], [0, a.tam]].map(([i, j]) => v.tela(cx + i, cy + j)); x.beginPath(); q.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.closePath(); x.fillStyle = `rgba(${T().vez},.22)`; x.fill(); x.strokeStyle = `rgb(${T().vez})`; x.lineWidth = 2.5; x.stroke(); }
      const l = [...v.seres.values()].map((e) => { const t = e.p.tam / 2, g = e.g.position.y; return { e, pe: v.tela(e.x + t, e.y + t, g), topo: v.tela(e.x + t, e.y + t, g + (e.caido ? 1.05 : e.alto) * e.p.tam) }; }).filter((q) => q.pe[2] && q.pe[0] > -80 && q.pe[0] < this.w + 80 && q.topo[1] < this.h + 30 && q.pe[1] > -30).sort((a, b) => a.pe[1] - b.pe[1]);
      // Nomes não se empilham: quem está na vez e quem está na frente escolhem primeiro; os outros sobem um pouco ou ficam só com a vida.
      const tomados = this.w < 700 ? [[0, 0, 58, this.h * 0.62]] : [], vez = this.info.vez, bate = (a) => tomados.some((b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]); x.font = `600 14.5px ${T().texto}`;
      const notas = new Map(); for (const q of [...l].sort((a, b) => (b.e.p.fid && b.e.p.fid === vez) - (a.e.p.fid && a.e.p.fid === vez) || b.pe[1] - a.pe[1])) {
        const p = q.e.p, max = Math.max(6, Math.floor(s * p.tam * 2 / 7)), t = (q.e.fantasma ? "◌ " : "") + p.nome, barra = p.vida && p.vida.max > 0, larg = Math.max(34, Math.min(70, s * p.tam * 1.05)), lb = barra ? larg : 0, na = p.fid && p.fid === vez, pega = this.arr && this.arr.id === p.id, lt = Math.max(lb, Math.min(x.measureText(t).width, max * 8) + 16); let y = q.topo[1] - 6, nome = s > 20 || pega || na;
        const caixa = (yy, w, a) => [q.topo[0] - w / 2 - 1, yy - a, q.topo[0] + w / 2 + 1, yy]; if (nome) { let sobe = 0; while (sobe < 46 && bate(caixa(y - sobe, lt, barra ? 33 : 20))) sobe += 4; if (sobe < 46) y -= sobe; else if (!na && !pega) nome = false; }
        if (!nome && barra) { let sobe = 0; while (sobe < 20 && bate(caixa(y - sobe, lb, 9))) sobe += 3; y -= sobe; } if (nome || barra) tomados.push(caixa(y, nome ? lt : lb, (nome ? 20 : 0) + (barra ? 13 : 0))); notas.set(q.e, { y, nome, max, t, larg, na });
      }
      for (const { e, topo } of [...l].sort((a, b) => notas.get(a.e).na - notas.get(b.e).na)) {
        const n = notas.get(e), p = e.p; x.globalAlpha = e.fantasma ? 0.6 : 1; let y = n.y; const larg = n.larg;
        if (p.vida && p.vida.max > 0) { this.barra(p, topo[0], y - 6, larg, 6); y -= 13; }
        if (n.nome) this.placa(n.t, topo[0], y - 9, n.max);
        const nc = (p.condicoes || []).length; if (nc) this.conta(nc, topo[0] + larg / 2 + 9, n.y - 3, 8); x.globalAlpha = 1;
      }
      v.numeros = v.numeros.filter((n) => agora - n.t < 1300); for (const n of v.numeros) { const q = l.find((z) => z.e.p.id === n.id); if (!q) continue; const k = (agora - n.t) / 1300, f = Math.min(1, k * 7), g = 30 * (1.5 - 0.5 * f); x.globalAlpha = 1 - Math.max(0, k - 0.6) / 0.4; x.font = `700 ${g}px ${T().letreiro}`; x.textAlign = "center"; x.textBaseline = "middle"; x.lineJoin = "round"; x.lineWidth = 6; x.strokeStyle = "rgba(20,6,2,.9)"; const y = q.topo[1] - 50 - k * 34; x.strokeText(n.v, q.topo[0], y); x.fillStyle = n.bom ? "#9be08a" : "#ff6a4d"; x.fillText(n.v, q.topo[0], y); x.globalAlpha = 1; }
      const R = (a, b) => this.regua(a, b, s, (q) => v.tela(q[0], q[1], 0.05)); if (this.arr && this.arr.mexeu) R(this.arr.de, [Math.round(this.arr.x) + this.arr.tam / 2, Math.round(this.arr.y) + this.arr.tam / 2]); if (this.med) R(this.med.a, this.med.b);
      this.pontos = this.pontos.filter((q) => agora - q.t < 2400);
      for (const q of this.pontos) { const k = ((agora - q.t) % 800) / 800, [px, py] = v.tela(q.x, q.y, 0.05), a = Math.max(0.3, Math.sin(v.alvo.incl)); x.strokeStyle = q.cor; x.lineWidth = 4; x.globalAlpha = 1 - k; x.beginPath(); x.ellipse(px, py, 8 + k * 38, (8 + k * 38) * a, 0, 0, 7); x.stroke(); x.globalAlpha = 1; x.fillStyle = q.cor; x.beginPath(); x.moveTo(px, py); x.lineTo(px - 9, py - 22); x.arc(px, py - 26, 10, 2.7, 0.44); x.closePath(); x.fill(); this.placa(q.nome, px, py - 50); }
    }

    desenhar() {
      if (this.v3) return this.v3.acordar();
      const x = this.x, m = this.m;
      if (!this.w || !this.h) return;
      x.setTransform(this.d, 0, 0, this.d, 0, 0); x.clearRect(0, 0, this.w, this.h);
      if (!m) return;
      if (!this.base) this.fazerBase();
      const s = C * this.esc, W = m.cols * s, H = m.lins * s;
      x.save(); x.shadowColor = "rgba(0,0,0,.5)"; x.shadowBlur = 18; x.shadowOffsetY = 6; x.fillStyle = T().mesa; x.fillRect(this.ox, this.oy, W, H); x.restore();
      x.imageSmoothingEnabled = true;
      // Na folga da borda o terreno continua, mais escuro, para não parecer que a mesa acabou.
      if (!this.solto()) { for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) { const a = this.ox + i * W, b = this.oy + j * H; if ((i || j) && a < this.w && b < this.h && a + W > 0 && b + H > 0) x.drawImage(this.base, a, b, W, H); } if (this.ox > 0 || this.oy > 0 || this.ox + W < this.w || this.oy + H < this.h) { x.fillStyle = T().veu; x.fillRect(0, 0, this.w, this.h); } }
      x.drawImage(this.base, this.ox, this.oy, W, H);
      const nevoa = () => {
        if (!m.nevoa) return;
        const i0 = Math.max(0, Math.floor(-this.ox / s)), i1 = Math.min(m.cols, Math.ceil((this.w - this.ox) / s)), j0 = Math.max(0, Math.floor(-this.oy / s)), j1 = Math.min(m.lins, Math.ceil((this.h - this.oy) / s));
        const nuvem = textura("nevoa", () => this.pedir()), forro = nuvem && x.createPattern(nuvem, "repeat"), f = this.info.mestre ? 0.56 : 1;
        if (forro && forro.setTransform) { const k = s * 9 / nuvem.width; forro.setTransform(new DOMMatrix([k, 0, 0, k, this.ox, this.oy])); }
        x.save(); x.globalAlpha = f;
        const faixas = []; for (let j = j0; j < j1; j++) { let ini = -1; for (let i = i0; i <= i1; i++) { const f = i < i1 && !this.aberta(i, j); if (f && ini < 0) ini = i; if (!f && ini >= 0) { faixas.push([this.ox + ini * s - 0.4, this.oy + j * s - 0.4, (i - ini) * s + 0.8, s + 0.8]); ini = -1; } } }
        // Para o jogador a cor lisa vai sempre por baixo: a textura pode falhar, o segredo do mestre não. O mestre leva uma camada só, para enxergar através.
        for (const tinta of this.info.mestre ? [forro || "#17141c"] : ["#17141c", forro]) if (tinta) { x.fillStyle = tinta; for (const q of faixas) x.fillRect(...q); }
        // Sombra que escorre da névoa para as casas abertas, para a borda não ficar recortada a régua.
        const z = s * 0.34, borda = (a, b, l, h, gx, gy) => { const g = x.createLinearGradient(gx > 0 ? a : gx < 0 ? a + l : 0, gy > 0 ? b : gy < 0 ? b + h : 0, gx > 0 ? a + l : gx < 0 ? a : 0, gy > 0 ? b + h : gy < 0 ? b : 0); g.addColorStop(0, "rgba(23,20,28,.8)"); g.addColorStop(1, "rgba(23,20,28,0)"); x.fillStyle = g; x.fillRect(a, b, l, h); };
        const tapada = (i, j) => i >= 0 && j >= 0 && i < m.cols && j < m.lins && !this.aberta(i, j);
        for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) { if (!this.aberta(i, j)) continue; const a = this.ox + i * s, b = this.oy + j * s; if (tapada(i - 1, j)) borda(a, b, z, s, 1, 0); if (tapada(i + 1, j)) borda(a + s - z, b, z, s, -1, 0); if (tapada(i, j - 1)) borda(a, b, s, z, 0, 1); if (tapada(i, j + 1)) borda(a, b + s - z, s, z, 0, -1); }
        x.restore();
      };
      if (this.info.mestre) nevoa();
      const pecas = [...m.pecas].sort((a, b) => b.tam - a.tam || (a.id === this.arr?.id) - (b.id === this.arr?.id) || a.y - b.y || a.x - b.x), relogio = performance.now(); // quem está mais embaixo fica na frente
      if (!this.info.mestre) nevoa();
      for (const p of pecas) {
        const a = this.arr && this.arr.id === p.id ? this.arr : null;
        if (a) this.fantasma(p, s);
        const o = a ? { x: a.x, y: a.y, alto: 0.18 } : this.onde(p, relogio);
        this.peca(p, o.x, o.y, s, !!a, o.alto);
      }
      if (this.arr && this.arr.mexeu) this.regua(this.arr.de, [Math.round(this.arr.x) + this.arr.tam / 2, Math.round(this.arr.y) + this.arr.tam / 2], s);
      if (this.med) this.regua(this.med.a, this.med.b, s);
      const agora = performance.now();
      this.pontos = this.pontos.filter((q) => agora - q.t < 2400);
      for (const q of this.pontos) {
        const k = ((agora - q.t) % 800) / 800, px = this.ox + q.x * s, py = this.oy + q.y * s;
        x.strokeStyle = q.cor; x.lineWidth = 4; x.globalAlpha = 1 - k; x.beginPath(); x.arc(px, py, 8 + k * 34, 0, 7); x.stroke(); x.globalAlpha = 1;
        x.fillStyle = q.cor; x.beginPath(); x.arc(px, py, 6, 0, 7); x.fill(); this.placa(q.nome, px, py - 24);
      }
      for (const [id, a] of this.anima) if (relogio - a.t >= a.dura) this.anima.delete(id); // peça que sumiu no meio do pulo não deixa o mapa redesenhando
      if (this.pontos.length || this.anima.size) this.pedir();
    }
    fantasma(p, s) { const x = this.x; x.globalAlpha = 0.3; x.fillStyle = p.cor; x.beginPath(); x.arc(this.ox + (p.x + p.tam / 2) * s, this.oy + (p.y + p.tam / 2) * s, s * p.tam * 0.4, 0, 7); x.fill(); x.globalAlpha = 1; }
    metal(cx, cy, R) { const g = this.x.createLinearGradient(cx - R * 0.7, cy - R, cx + R * 0.7, cy + R); [0, 0.3, 0.55, 0.8, 1].forEach((k, i) => g.addColorStop(k, T().metal[i])); return g; }
    sombra(cx, cy, rx, ry, f) { const x = this.x; x.save(); x.translate(cx, cy); x.scale(rx, ry); const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(12,4,0,${f})`); g.addColorStop(0.62, `rgba(12,4,0,${f * 0.82})`); g.addColorStop(1, "rgba(12,4,0,0)"); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 1, 0, 7); x.fill(); x.restore(); }
    barra(p, cx, y, l, a) {
      const x = this.x, k = Math.max(0, Math.min(1, p.vida.v / p.vida.max)), bx = cx - l / 2, cor = k > 0.5 ? ["#9be08a", "#2f8a36"] : k > 0.25 ? ["#ffdf8a", "#c67f0d"] : ["#ff9b81", "#a8140a"], b = Math.max(1, a * 0.28);
      const [aro, breu, fundo] = T().vida; x.fillStyle = aro; x.fillRect(bx - b, y - b, l + 2 * b, a + 2 * b); x.fillStyle = breu; x.fillRect(bx - b, y + a, l + 2 * b, b); x.fillStyle = fundo; x.fillRect(bx, y, l, a);
      const g = x.createLinearGradient(0, y, 0, y + a); g.addColorStop(0, cor[0]); g.addColorStop(0.45, cor[1]); g.addColorStop(1, cor[1]); x.fillStyle = g; x.fillRect(bx, y, l * k, a);
    }
    conta(n, cx, cy, r) { const x = this.x, [aro, c1, c2, c3, letra] = T().conta; x.fillStyle = aro; x.beginPath(); x.arc(cx, cy, r * 1.14, 0, 7); x.fill(); const g = x.createRadialGradient(cx - r * 0.35, cy - r * 0.4, 0, cx, cy, r); g.addColorStop(0, c1); g.addColorStop(0.5, c2); g.addColorStop(1, c3); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); x.fillStyle = letra; x.font = `700 ${r * 1.5}px ${T().letreiro}`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(n, cx, cy + r * 0.06); }
    peca(p, gx, gy, s, noAr, alto = 0) {
      const x = this.x, R = s * p.tam * 0.42, cx = this.ox + (gx + p.tam / 2) * s, chao = this.oy + (gy + p.tam / 2) * s, cy = chao - alto * s;
      if (p.boneco) return this.miniatura(p, cx, chao, alto * s, s, R, noAr);
      if (cx < -R * 2 || cy < -R * 2 || cx > this.w + R * 2 || cy > this.h + R * 2) return;
      x.save();
      if (p.oculta) x.globalAlpha = 0.5;
      this.sombra(cx + R * 0.1, cy + R * (noAr ? 0.55 : 0.2), R * 1.22, R * 1.16, 0.6);
      if (this.info.vez && this.info.vez === p.fid) { const g = x.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 1.45); const v = T().vez; g.addColorStop(0, `rgb(${v})`); g.addColorStop(0.45, `rgba(${v},.75)`); g.addColorStop(1, `rgba(${v},0)`); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, R * 1.45, 0, 7); x.fill(); }
      // Ficha de latão: a grossura aparece embaixo, o aro na cor do dono, a figura no meio.
      x.fillStyle = T().grosso; x.beginPath(); x.arc(cx, cy + R * 0.09, R, 0, 7); x.fill(); x.fillStyle = this.metal(cx, cy, R); x.beginPath(); x.arc(cx, cy, R, 0, 7); x.fill();
      x.fillStyle = p.cor; x.beginPath(); x.arc(cx, cy, R * 0.91, 0, 7); x.fill();
      const img = this.imagem(p.retrato), r = R * 0.78;
      x.save(); x.beginPath(); x.arc(cx, cy, r, 0, 7); x.clip();
      if (img) { const k = Math.max(2 * r / img.width, 2 * r / img.height); x.drawImage(img, cx - img.width * k / 2, cy - img.height * k / 2, img.width * k, img.height * k); }
      else {
        const g = x.createRadialGradient(cx - r * 0.4, cy - r * 0.5, 0, cx, cy, r * 1.1); g.addColorStop(0, "rgba(255,255,255,.34)"); g.addColorStop(0.5, "rgba(255,255,255,.02)"); g.addColorStop(1, "rgba(0,0,0,.34)"); x.fillStyle = g; x.fillRect(cx - r, cy - r, 2 * r, 2 * r);
        const t = raiz.iniciais ? raiz.iniciais(p.nome) : p.nome.slice(0, 2); x.font = `700 ${R * 0.92}px ${T().letreiro}`; x.textAlign = "center"; x.textBaseline = "middle";
        x.fillStyle = "rgba(0,0,0,.5)"; x.fillText(t, cx, cy + R * 0.1); x.fillStyle = T().letra; x.fillText(t, cx, cy + R * 0.05);
      }
      x.restore();
      x.strokeStyle = this.metal(cx, cy, r); x.lineWidth = Math.max(1, R * 0.07); if (p.oculta) x.setLineDash([4, 4]); x.beginPath(); x.arc(cx, cy, r, 0, 7); x.stroke(); x.setLineDash([]);
      if (p.vida && p.vida.max > 0) this.barra(p, cx, cy + R * 0.82, R * 1.7, Math.max(4, R * 0.18));
      const nc = (p.condicoes || []).length; if (nc) this.conta(nc, cx + R * 0.74, cy - R * 0.74, Math.max(7, R * 0.28));
      x.restore();
      if (s > 22 || noAr) this.placa(p.nome, cx, cy + R * 1.0 + 16, Math.max(4, Math.floor(s * p.tam * 1.7 / 7)));
    }
    // Miniatura em pé na casa: a base na cor do jogador e a figura subindo por cima da casa de trás.
    miniatura(p, cx, chao, alto, s, R, noAr) {
      const x = this.x, u = R / 42, pe = chao + R * 0.42, by = pe - alto;
      if (cx < -R * 2 || chao < -R * 2 || cx > this.w + R * 2 || by - 170 * u > this.h) return;
      x.save(); if (p.oculta) x.globalAlpha = 0.55;
      this.sombra(cx + R * 0.16, pe + R * 0.22, R * 1.36, R * 0.5, 0.62);
      if (this.info.vez && this.info.vez === p.fid) { this.brilhoNoChao(cx, by + R * 0.06, R); x.fillStyle = this.metal(cx, by, R); x.beginPath(); x.ellipse(cx, by + R * 0.06, R * 1.24, R * 0.5, 0, 0, 7); x.fill(); }
      const q = raiz.Boneco.QUADROS.inteiro; x.drawImage(raiz.Boneco.imagem(p.boneco, q[3] * u * this.d, { base: p.cor }), cx - (60 - q[0]) * u, by - (148 - q[1]) * u, q[2] * u, q[3] * u);
      if (p.vida && p.vida.max > 0) this.barra(p, cx, by + R * 0.46, R * 1.7, Math.max(3, R * 0.16));
      const nc = (p.condicoes || []).length; if (nc) this.conta(nc, cx + R * 0.86, by - R * 0.5, Math.max(7, R * 0.26));
      x.restore();
      if (s > 22 || noAr) this.placa(p.nome, cx, by + R * 0.62 + 15, Math.max(4, Math.floor(s * p.tam * 1.7 / 7)));
    }
    brilhoNoChao(cx, cy, R) { const x = this.x; x.save(); x.translate(cx, cy); x.scale(1, 0.42); const g = x.createRadialGradient(0, 0, R * 0.9, 0, 0, R * 1.9); g.addColorStop(0, `rgba(${T().vez},.95)`); g.addColorStop(1, `rgba(${T().vez},0)`); x.fillStyle = g; x.beginPath(); x.arc(0, 0, R * 1.9, 0, 7); x.fill(); x.restore(); }
    // Plaquinha de couro com filete de latão, ou o que a época usar.
    placa(t, cx, cy, max = 24) {
      const x = this.x; x.font = `600 14.5px ${T().texto}`; if (t.length > max) { const n = (/ \d+$/.exec(t) || [""])[0]; t = t.slice(0, max - 1 - n.length).trim() + "…" + n; } // o número no fim distingue monstros iguais
      const l = x.measureText(t).width + 16, a = 20, e = cx - l / 2, c = cy - a / 2, k = T().canto;
      x.beginPath(); x.moveTo(e + k, c); x.lineTo(e + l - k, c); x.lineTo(e + l, c + k); x.lineTo(e + l, c + a - k); x.lineTo(e + l - k, c + a); x.lineTo(e + k, c + a); x.lineTo(e, c + a - k); x.lineTo(e, c + k); x.closePath();
      x.fillStyle = T().placa; x.fill(); x.strokeStyle = T().filete; x.lineWidth = 1.2; x.stroke();
      x.fillStyle = T().escrita; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(t, cx, cy + 0.5);
    }
    regua(a, b, s, onde) {
      const x = this.x, p = onde || ((q) => [this.ox + q[0] * s, this.oy + q[1] * s]), [ax, ay] = p(a), [bx, by] = p(b);
      x.lineCap = "round"; x.strokeStyle = T().breu; x.lineWidth = 7; x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by); x.stroke(); x.strokeStyle = T().traco; x.lineWidth = 3; x.setLineDash([9, 7]); x.stroke(); x.setLineDash([]); x.lineCap = "butt";
      for (const [q, w] of [[ax, ay], [bx, by]]) { x.fillStyle = T().ponta; x.beginPath(); x.arc(q, w, 6.5, 0, 7); x.fill(); x.fillStyle = T().traco; x.beginPath(); x.arc(q, w, 4, 0, 7); x.fill(); }
      const n = Math.round(Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])));
      const md = /^\s*([\d.,]+)\s*(.*)$/.exec(this.m.medida || ""), v = md ? Number(md[1].replace(",", ".")) : NaN;
      this.placa(`${n} ${n === 1 ? "casa" : "casas"}${Number.isFinite(v) ? ` · ${(n * v).toLocaleString("pt-BR")} ${md[2]}` : ""}`, (ax + bx) / 2, Math.min(ay, by) - 18);
    }
    apontar(q) { this.pontos.push({ ...q, t: performance.now() }); this.pedir(); }

    // Primeiro quem está na casa tocada; depois, o corpo das miniaturas que sobem para a casa de cima.
    acha(cx, cy, px, py) {
      if (this.v3) return this.v3.pegar(px, py);
      const l = [...this.m.pecas].sort((a, b) => a.tam - b.tam), corpo = (p) => p.boneco && Math.abs(cx - p.x - p.tam / 2) < p.tam * 0.34 && cy < p.y + p.tam && cy > p.y - p.tam * 0.62;
      return l.find((p) => Math.hypot(cx - p.x - p.tam / 2, cy - p.y - p.tam / 2) <= Math.max(p.tam * 0.5, 16 / (C * this.esc))) || l.filter(corpo).sort((a, b) => b.y - a.y)[0];
    }
    pintar(cx, cy) {
      const x = Math.floor(cx), y = Math.floor(cy), g = this.pincel || 1;
      for (let j = -g + 1; j < g; j++) for (let i = -g + 1; i < g; i++) { const a = x + i, b = y + j; if (a >= 0 && b >= 0 && a < this.m.cols && b < this.m.lins) this.pintadas.set(`${a},${b}`, this.fer === "abrir"); }
      this.pedir();
    }
    eventos() {
      const c = this.c, pos = (e) => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
      c.addEventListener("pointerdown", (e) => {
        if (!this.m) return;
        try { c.setPointerCapture(e.pointerId); } catch (_) { /* toque simulado */ }
        const [px, py] = pos(e), extra = this.demais || this.dedos.size >= 2; this.dedos.set(e.pointerId, [px, py]); if (extra) { this.soltar(); return this.pedir(); } this.ini = [px, py]; this.andou = false; // palma ou terceiro dedo não mexe em nada
        if (this.dedos.size === 2) { this.arr = null; this.med = null; this.pintadas.clear(); this.pintando = false; this.alvo = null; this.pan = null; this.pinca = this.medidaPinca(); this.pedir(); return; }
        const q = this.casa(px, py);
        if (this.fer === "abrir" || this.fer === "cobrir") { this.pintando = true; return this.pintar(...q); }
        if (this.fer === "medir") { this.med = { a: q, b: q }; return; }
        if (this.fer === "apontar") { if (q[0] >= 0 && q[1] >= 0 && q[0] <= this.m.cols && q[1] <= this.m.lins) this.op.apontar(q[0], q[1]); return; }
        const p = this.acha(...q, px, py); if (this.v3) { this.v3.segurar(); if (e.button === 2 || e.button === 1) { this.roda = [px, py]; return; } }
        this.alvo = p || null;
        if (p && this.op.podeMover(p)) this.arr = { id: p.id, x: p.x, y: p.y, dx: q[0] - p.x, dy: q[1] - p.y, tam: p.tam, de: [p.x + p.tam / 2, p.y + p.tam / 2] };
        else this.pan = this.v3 ? q : [px - this.ox, py - this.oy];
      });
      c.addEventListener("contextmenu", (e) => { if (this.v3) e.preventDefault(); });
      c.addEventListener("pointermove", (e) => {
        if (!this.dedos.has(e.pointerId)) return;
        const [px, py] = pos(e); this.dedos.set(e.pointerId, [px, py]); if (this.demais) return;
        if (this.v3 && this.dedos.size === 2 && this.pinca) {
          // Dois dedos: abrem e fecham para aproximar, torcem para girar, deslizam para andar.
          const v = this.v3, n = this.medidaPinca(), a = this.pinca; let g = n.g - a.g; if (g > Math.PI) g -= 2 * Math.PI; if (g < -Math.PI) g += 2 * Math.PI; this.torce = (this.torce || 0) + g; if (Math.abs(this.torce) < 0.14) g = 0; // mão tremida não gira a mesa
          v.puxar(v.casa(a.x, a.y), n.x, n.y); v.aproximar(n.d / a.d, n.x, n.y); if (g) v.girar(g, n.x, n.y); this.pinca = n; return;
        }
        if (this.roda) { const v = this.v3; v.ir({ giro: v.alvo.giro - (px - this.roda[0]) * 0.008, incl: v.alvo.incl + (py - this.roda[1]) * 0.006 }, true); this.roda = [px, py]; return; }
        if (this.dedos.size === 2 && this.pinca) { const n = this.medidaPinca(); this.zoom(n.d / this.pinca.d, n.x, n.y); this.ox += n.x - this.pinca.x; this.oy += n.y - this.pinca.y; this.pinca = n; this.prender(); this.pedir(); return; }
        if (Math.hypot(px - this.ini[0], py - this.ini[1]) > 7) this.andou = true;
        const q = this.casa(px, py);
        if (this.pintando) return this.pintar(...q);
        if (this.med) { this.med.b = q; return this.pedir(); }
        if (!this.andou) return;
        if (this.arr) { this.arr.mexeu = true; this.arr.x = Math.min(this.m.cols - this.arr.tam, Math.max(0, q[0] - this.arr.dx)); this.arr.y = Math.min(this.m.lins - this.arr.tam, Math.max(0, q[1] - this.arr.dy)); this.pedir(); }
        else if (this.pan && this.v3) this.v3.puxar(this.pan, px, py);
        else if (this.pan) { this.ox = px - this.pan[0]; this.oy = py - this.pan[1]; this.prender(); this.pedir(); }
      });
      const fim = (e) => {
        if (!this.dedos.delete(e.pointerId)) return; if (this.demais) { if (!this.dedos.size) this.demais = false; return; }
        this.torce = 0; if (this.roda) { this.roda = null; return; }
        if (this.dedos.size) { this.pinca = null; this.pan = null; return; }
        const ok = e.type === "pointerup";
        if (this.pintando) {
          const abrir = this.fer === "abrir", casas = [...this.pintadas.keys()].map((k) => k.split(",").map(Number));
          if (ok && casas.length) this.op.nevoa(casas, abrir);
          this.pintando = false; this.pintadas.clear();
        } else if (this.arr && this.arr.mexeu) {
          const a = this.arr, p = this.m.pecas.find((z) => z.id === a.id), nx = Math.round(a.x), ny = Math.round(a.y);
          if (ok && p && (p.x !== nx || p.y !== ny)) { p.x = nx; p.y = ny; this.op.mover(p, nx, ny); }
        } else if (ok && !this.andou && this.alvo && !this.pinca && this.fer === "mover") this.op.tocar(this.alvo);
        this.arr = null; this.med = null; this.pan = null; this.alvo = null; this.pinca = null; this.pedir();
      };
      c.addEventListener("pointerup", fim); c.addEventListener("pointercancel", fim);
      c.addEventListener("wheel", (e) => { e.preventDefault(); if (!this.m) return; const [px, py] = pos(e); if (this.v3) { this.v3.segurar(); this.v3.aproximar(Math.exp(-e.deltaY * 0.0016), px, py); return; } this.zoom(Math.exp(-e.deltaY * 0.0016), px, py); }, { passive: false });
    }
    medidaPinca() { const [a, b] = [...this.dedos.values()]; return { d: Math.max(10, Math.hypot(a[0] - b[0], a[1] - b[1])), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, g: Math.atan2(b[1] - a[1], b[0] - a[0]) }; }
  }
  raiz.Mapa = Mapa;
})(window);
