/* Mapa de batalha em canvas: folha sobre a mesa, casas, peças, névoa, régua e apontador. */
(function (raiz) {
  "use strict";
  const C = 40; // pixels por casa no desenho base
  function acaso(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  const TERRENOS = {
    pergaminho: { cor: "#e9d9b0", manchas: ["#dcc796", "#f1e5c4", "#d3bb86"], linha: "rgba(92,62,28,.32)" },
    pedra: { cor: "#8f8d88", manchas: ["#7f7d79", "#9d9b96", "#75736f"], linha: "rgba(20,20,22,.4)", lajes: true },
    grama: { cor: "#7da35a", manchas: ["#6f954e", "#8bb067", "#648846"], linha: "rgba(24,44,14,.34)", tufos: true },
    areia: { cor: "#dfc083", manchas: ["#d3b172", "#e8cd96", "#c9a565"], linha: "rgba(96,64,20,.3)" },
    agua: { cor: "#3f7fa6", manchas: ["#38749a", "#4a8bb3", "#336b8f"], linha: "rgba(8,30,50,.38)", ondas: true },
    madeira: { cor: "#a9754a", manchas: ["#9c6a41", "#b58057", "#8f5f39"], linha: "rgba(48,26,10,.4)", tabuas: true },
  };

  const PARADO = raiz.matchMedia("(prefers-reduced-motion: reduce)");

  class Mapa {
    constructor(canvas, op) {
      this.c = canvas; this.x = canvas.getContext("2d"); this.op = op;
      this.m = null; this.esc = 1; this.ox = 0; this.oy = 0; this.dedos = new Map(); this.fer = "mover";
      this.imgs = new Map(); this.pontos = []; this.pintadas = new Map(); this.sujo = false; this.encaixado = false; this.anima = new Map();
      this.eventos();
      new ResizeObserver(() => {
        const w = this.w, h = this.h; this.ajustar();
        if (!this.encaixado || !w) this.chegar(); else if (this.w) { this.ox += (this.w - w) / 2; this.oy += (this.h - h) / 2; this.zoom(1); } // girou a tela: o meio continua no meio
        this.pedir();
      }).observe(canvas);
    }
    ajustar() {
      const d = Math.min(devicePixelRatio || 1, 2);
      this.w = this.c.clientWidth; this.h = this.c.clientHeight;
      this.c.width = Math.max(1, Math.round(this.w * d)); this.c.height = Math.max(1, Math.round(this.h * d)); this.d = d;
    }
    dados(m, info) {
      const mudou = !this.m || this.m.cols !== m.cols || this.m.lins !== m.lins, trocou = this.m && !this.m.imagem !== !m.imagem;
      if (!mudou && !PARADO.matches && !document.hidden) this.reparar(this.m.pecas, m.pecas);
      this.m = m; this.info = info;
      const ch = [m.fundo, m.imagem, m.cols, m.lins, m.grade].join("|");
      if (ch !== this.chBase) { this.chBase = ch; this.base = null; }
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
    focar(p) { if (this.esc * C * p.tam < 44) this.esc = 44 / (C * p.tam); this.ox = this.w / 2 - (p.x + p.tam / 2) * C * this.esc; this.oy = this.h / 2 - (p.y + p.tam / 2) * C * this.esc; this.prender(); this.pedir(); }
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
    chegar() { if (this.m && this.w && this.h) this.olhar(Math.min(Math.max(this.menor(), 4), Math.max(this.cobrir(), Math.min(44, Math.max(34, Math.min(this.w, this.h) / 11)) / C))); }
    esquecer() { this.m = null; this.encaixado = false; this.anima.clear(); this.esperada = null; this.pedir(); } // saiu da mesa: a próxima começa do zero
    encaixar() { if (this.m && this.w && this.h) this.olhar(this.menor()); }
    zoom(f, x = this.w / 2, y = this.h / 2) {
      const n = Math.max(this.menor(), Math.min(4, this.esc * f)), k = n / this.esc;
      this.ox = x - (x - this.ox) * k; this.oy = y - (y - this.oy) * k; this.esc = n; this.prender(); this.pedir();
    }
    prender(f = 60) {
      const eixo = (o, tela, tudo) => tudo < tela - 0.5 ? (tela - tudo) / 2 : Math.min(f, Math.max(tela - tudo - f, o)); // a folga deixa tirar a borda de baixo dos botões
      this.ox = eixo(this.ox, this.w, this.m.cols * C * this.esc); this.oy = eixo(this.oy, this.h, this.m.lins * C * this.esc);
    }
    casa(px, py) { return [(px - this.ox) / (C * this.esc), (py - this.oy) / (C * this.esc)]; }
    centroLivre() {
      const [cx, cy] = this.casa(this.w / 2, this.h / 2), m = this.m, usadas = new Set(m.pecas.flatMap((p) => { const l = []; for (let a = 0; a < p.tam; a++) for (let b = 0; b < p.tam; b++) l.push(`${p.x + a},${p.y + b}`); return l; }));
      const x0 = Math.min(m.cols - 1, Math.max(0, Math.floor(cx))), y0 = Math.min(m.lins - 1, Math.max(0, Math.floor(cy)));
      for (let r = 0; r < 60; r++) for (let y = y0 - r; y <= y0 + r; y++) for (let x = x0 - r; x <= x0 + r; x++)
        if (Math.max(Math.abs(x - x0), Math.abs(y - y0)) === r && x >= 0 && y >= 0 && x < m.cols && y < m.lins && !usadas.has(`${x},${y}`)) return { x, y };
      return { x: x0, y: y0 };
    }
    pedir() { if (!this.sujo) { this.sujo = true; requestAnimationFrame(() => { this.sujo = false; this.desenhar(); }); } }

    imagem(id) {
      if (!id) return null;
      const i = this.imgs.get(id);
      if (i) return i.ok ? i.img : null;
      const e = { ok: false, img: new Image() }; this.imgs.set(id, e);
      this.op.arquivo(id).then((a) => { e.img.onload = () => { e.ok = true; if (this.m && this.m.imagem === id) this.base = null; this.pedir(); }; e.img.src = a.url; }).catch(() => { setTimeout(() => { this.imgs.delete(id); this.pedir(); }, 5000); });
      return null;
    }
    fazerBase() {
      const m = this.m, b = document.createElement("canvas"), W = m.cols * C, H = m.lins * C;
      b.width = W; b.height = H;
      const x = b.getContext("2d"), t = TERRENOS[m.fundo] || TERRENOS.pergaminho, r = acaso(m.cols * 131 + m.lins * 17 + m.fundo.length);
      x.fillStyle = t.cor; x.fillRect(0, 0, W, H);
      const img = this.imagem(m.imagem);
      if (img) {
        const k = Math.max(W / img.width, H / img.height);
        x.drawImage(img, (W - img.width * k) / 2, (H - img.height * k) / 2, img.width * k, img.height * k);
      } else {
        if (t.lajes) for (let j = 0; j < m.lins; j++) for (let i = 0; i < m.cols; i++) { x.fillStyle = t.manchas[Math.floor(r() * 3)]; x.fillRect(i * C + 1, j * C + 1, C - 2, C - 2); }
        else if (t.tabuas) for (let j = 0; j < H; j += C / 2) { let i = -r() * 120; while (i < W) { const l = 110 + r() * 130; x.fillStyle = t.manchas[Math.floor(r() * 3)]; x.fillRect(i, j + 0.7, l - 1.5, C / 2 - 1.4); i += l; } }
        else {
          for (let i = 0; i < m.cols * m.lins * 0.35; i++) { const a = r() * W, c = r() * H, R = 50 + r() * 130, g = x.createRadialGradient(a, c, 0, a, c, R), cor = t.manchas[Math.floor(r() * 3)]; g.addColorStop(0, cor + "88"); g.addColorStop(1, cor + "00"); x.fillStyle = g; x.fillRect(a - R, c - R, 2 * R, 2 * R); }
          x.lineWidth = 1; for (let i = 0; i < m.cols * m.lins * 5; i++) { x.globalAlpha = 0.3; x.strokeStyle = t.manchas[Math.floor(r() * 3)]; const a = r() * W, c = r() * H, g = r() * 7; x.beginPath(); x.moveTo(a, c); x.lineTo(a + Math.cos(g) * 9, c + Math.sin(g) * 9); x.stroke(); }
        }
        x.globalAlpha = 1;
        if (t.tufos) { x.strokeStyle = "#55783a"; x.lineWidth = 1.6; for (let i = 0; i < m.cols * m.lins * 0.9; i++) { const a = r() * W, c = r() * H; x.beginPath(); x.moveTo(a - 3, c - 5); x.lineTo(a, c); x.lineTo(a + 1, c - 7); x.moveTo(a, c); x.lineTo(a + 4, c - 4); x.stroke(); } }
        if (t.ondas) { x.strokeStyle = "rgba(255,255,255,.22)"; x.lineWidth = 2; for (let i = 0; i < m.cols * m.lins * 0.6; i++) { const a = r() * W, c = r() * H; x.beginPath(); x.arc(a, c, 9, 3.5, 5.9); x.arc(a + 16, c, 9, 3.5, 5.9); x.stroke(); } }
      }
      if (m.grade) {
        x.strokeStyle = img ? "rgba(0,0,0,.36)" : t.linha; x.lineWidth = 1; x.beginPath();
        for (let i = 1; i < m.cols; i++) { x.moveTo(i * C + 0.5, 0); x.lineTo(i * C + 0.5, H); }
        for (let j = 1; j < m.lins; j++) { x.moveTo(0, j * C + 0.5); x.lineTo(W, j * C + 0.5); }
        x.stroke();
      }
      this.base = b;
    }
    aberta(x, y) { const k = `${x},${y}`; return this.pintadas.has(k) ? this.pintadas.get(k) : !!this.m.abertas[k]; }

    desenhar() {
      const x = this.x, m = this.m;
      if (!this.w || !this.h) return;
      x.setTransform(this.d, 0, 0, this.d, 0, 0); x.clearRect(0, 0, this.w, this.h);
      if (!m) return;
      if (!this.base) this.fazerBase();
      const s = C * this.esc, W = m.cols * s, H = m.lins * s;
      x.save(); x.shadowColor = "rgba(0,0,0,.5)"; x.shadowBlur = 18; x.shadowOffsetY = 6; x.fillStyle = "#fff"; x.fillRect(this.ox, this.oy, W, H); x.restore();
      x.imageSmoothingEnabled = true;
      // Na folga da borda o terreno continua, mais escuro, para não parecer que a mesa acabou.
      if (!this.solto()) { for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) { const a = this.ox + i * W, b = this.oy + j * H; if ((i || j) && a < this.w && b < this.h && a + W > 0 && b + H > 0) x.drawImage(this.base, a, b, W, H); } if (this.ox > 0 || this.oy > 0 || this.ox + W < this.w || this.oy + H < this.h) { x.fillStyle = "rgba(40,24,12,.34)"; x.fillRect(0, 0, this.w, this.h); } }
      x.drawImage(this.base, this.ox, this.oy, W, H);
      const nevoa = () => {
        if (!m.nevoa) return;
        x.fillStyle = this.info.mestre ? "rgba(22,18,28,.52)" : "#1d1923";
        const i0 = Math.max(0, Math.floor(-this.ox / s)), i1 = Math.min(m.cols, Math.ceil((this.w - this.ox) / s)), j0 = Math.max(0, Math.floor(-this.oy / s)), j1 = Math.min(m.lins, Math.ceil((this.h - this.oy) / s));
        for (let j = j0; j < j1; j++) { let ini = -1; for (let i = i0; i <= i1; i++) { const f = i < i1 && !this.aberta(i, j); if (f && ini < 0) ini = i; if (!f && ini >= 0) { x.fillRect(this.ox + ini * s - 0.4, this.oy + j * s - 0.4, (i - ini) * s + 0.8, s + 0.8); ini = -1; } } }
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
    peca(p, gx, gy, s, noAr, alto = 0) {
      const x = this.x, R = s * p.tam * 0.42, cx = this.ox + (gx + p.tam / 2) * s, chao = this.oy + (gy + p.tam / 2) * s, cy = chao - alto * s;
      if (p.boneco) return this.miniatura(p, cx, chao, alto * s, s, R, noAr);
      if (cx < -R * 2 || cy < -R * 2 || cx > this.w + R * 2 || cy > this.h + R * 2) return;
      x.save();
      if (p.oculta) x.globalAlpha = 0.5;
      x.fillStyle = "rgba(0,0,0,.34)"; x.beginPath(); x.ellipse(cx + R * 0.08, cy + R * (noAr ? 0.5 : 0.16), R * 1.02, R, 0, 0, 7); x.fill();
      if (this.info.vez && this.info.vez === p.fid) { x.fillStyle = "#ffc23d"; x.beginPath(); x.arc(cx, cy, R * 1.17, 0, 7); x.fill(); }
      x.fillStyle = p.cor; x.beginPath(); x.arc(cx, cy, R, 0, 7); x.fill();
      const img = this.imagem(p.retrato), r = R * 0.84;
      x.save(); x.beginPath(); x.arc(cx, cy, r, 0, 7); x.clip();
      if (img) { const k = Math.max(2 * r / img.width, 2 * r / img.height); x.drawImage(img, cx - img.width * k / 2, cy - img.height * k / 2, img.width * k, img.height * k); }
      else {
        x.fillStyle = "rgba(255,255,255,.14)"; x.fillRect(cx - r, cy - r, 2 * r, r * 0.9);
        x.fillStyle = "#fff"; x.font = `700 ${R * 0.78}px system-ui, sans-serif`; x.textAlign = "center"; x.textBaseline = "middle";
        x.fillText(raiz.iniciais ? raiz.iniciais(p.nome) : p.nome.slice(0, 2), cx, cy + R * 0.04);
      }
      x.restore();
      x.strokeStyle = "rgba(255,255,255,.75)"; x.lineWidth = Math.max(1, R * 0.05); if (p.oculta) x.setLineDash([4, 4]); x.beginPath(); x.arc(cx, cy, r, 0, 7); x.stroke(); x.setLineDash([]);
      if (p.vida && p.vida.max > 0) {
        const k = Math.max(0, Math.min(1, p.vida.v / p.vida.max)), l = R * 1.7, a = Math.max(4, R * 0.18), bx = cx - l / 2, by = cy + R * 0.82;
        x.fillStyle = "#1c1512"; x.fillRect(bx - 1.5, by - 1.5, l + 3, a + 3); x.fillStyle = k > 0.5 ? "#4fae4b" : k > 0.25 ? "#e5a51f" : "#d23a2a"; x.fillRect(bx, by, l * k, a);
      }
      const nc = (p.condicoes || []).length;
      if (nc) { x.fillStyle = "#6d3bb5"; x.beginPath(); x.arc(cx + R * 0.74, cy - R * 0.74, Math.max(7, R * 0.3), 0, 7); x.fill(); x.fillStyle = "#fff"; x.font = `700 ${Math.max(9, R * 0.36)}px system-ui`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(nc, cx + R * 0.74, cy - R * 0.73); }
      x.restore();
      if (s > 22 || noAr) this.placa(p.nome, cx, cy + R * 1.0 + 14, Math.max(4, Math.floor(s * p.tam * 1.7 / 7)));
    }
    // Miniatura em pé na casa: a base na cor do jogador e a figura subindo por cima da casa de trás.
    miniatura(p, cx, chao, alto, s, R, noAr) {
      const x = this.x, u = R / 42, pe = chao + R * 0.42, by = pe - alto;
      if (cx < -R * 2 || chao < -R * 2 || cx > this.w + R * 2 || by - 170 * u > this.h) return;
      x.save(); if (p.oculta) x.globalAlpha = 0.55;
      x.fillStyle = "rgba(0,0,0,.3)"; x.beginPath(); x.ellipse(cx + R * 0.08, pe + R * 0.2, R * 1.04, R * 0.36, 0, 0, 7); x.fill();
      if (this.info.vez && this.info.vez === p.fid) { x.fillStyle = "#ffc23d"; x.beginPath(); x.ellipse(cx, by + R * 0.06, R * 1.24, R * 0.5, 0, 0, 7); x.fill(); x.strokeStyle = "#fff"; x.lineWidth = Math.max(1, R * 0.06); x.stroke(); }
      const q = raiz.Boneco.QUADROS.inteiro; x.drawImage(raiz.Boneco.imagem(p.boneco, q[3] * u * this.d, { base: p.cor }), cx - (60 - q[0]) * u, by - (148 - q[1]) * u, q[2] * u, q[3] * u);
      if (p.vida && p.vida.max > 0) {
        const k = Math.max(0, Math.min(1, p.vida.v / p.vida.max)), l = R * 1.7, a = Math.max(3, R * 0.16), bx = cx - l / 2, y = by + R * 0.46;
        x.fillStyle = "#1c1512"; x.fillRect(bx - 1.5, y - 1.5, l + 3, a + 3); x.fillStyle = k > 0.5 ? "#4fae4b" : k > 0.25 ? "#e5a51f" : "#d23a2a"; x.fillRect(bx, y, l * k, a);
      }
      const nc = (p.condicoes || []).length;
      if (nc) { const a = cx + R * 0.86, b = by - R * 0.5; x.fillStyle = "#6d3bb5"; x.beginPath(); x.arc(a, b, Math.max(7, R * 0.28), 0, 7); x.fill(); x.fillStyle = "#fff"; x.font = `700 ${Math.max(9, R * 0.34)}px system-ui`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(nc, a, b); }
      x.restore();
      if (s > 22 || noAr) this.placa(p.nome, cx, by + R * 0.62 + 12, Math.max(4, Math.floor(s * p.tam * 1.7 / 7)));
    }
    placa(t, cx, cy, max = 24) {
      const x = this.x; x.font = "600 12px system-ui, sans-serif"; if (t.length > max) { const n = (/ \d+$/.exec(t) || [""])[0]; t = t.slice(0, max - 1 - n.length).trim() + "…" + n; } // o número no fim distingue monstros iguais
      const l = x.measureText(t).width + 10; x.fillStyle = "rgba(24,18,14,.82)"; x.beginPath(); x.roundRect ? x.roundRect(cx - l / 2, cy - 9, l, 18, 5) : x.rect(cx - l / 2, cy - 9, l, 18); x.fill();
      x.fillStyle = "#fff"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(t, cx, cy + 0.5);
    }
    regua(a, b, s) {
      const x = this.x, p = (q) => [this.ox + q[0] * s, this.oy + q[1] * s], [ax, ay] = p(a), [bx, by] = p(b);
      x.strokeStyle = "#fff"; x.lineWidth = 5; x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by); x.stroke(); x.strokeStyle = "#c8321f"; x.lineWidth = 2.5; x.setLineDash([8, 5]); x.stroke(); x.setLineDash([]);
      const n = Math.round(Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])));
      const md = /^\s*([\d.,]+)\s*(.*)$/.exec(this.m.medida || ""), v = md ? Number(md[1].replace(",", ".")) : NaN;
      this.placa(`${n} ${n === 1 ? "casa" : "casas"}${Number.isFinite(v) ? ` · ${(n * v).toLocaleString("pt-BR")} ${md[2]}` : ""}`, (ax + bx) / 2, Math.min(ay, by) - 18);
    }
    apontar(q) { this.pontos.push({ ...q, t: performance.now() }); this.pedir(); }

    // Primeiro quem está na casa tocada; depois, o corpo das miniaturas que sobem para a casa de cima.
    acha(cx, cy) {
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
        const [px, py] = pos(e); this.dedos.set(e.pointerId, [px, py]); this.ini = [px, py]; this.andou = false;
        if (this.dedos.size === 2) { this.arr = null; this.med = null; this.pintadas.clear(); this.pintando = false; this.alvo = null; this.pan = null; this.pinca = this.medidaPinca(); this.pedir(); return; }
        const q = this.casa(px, py);
        if (this.fer === "abrir" || this.fer === "cobrir") { this.pintando = true; return this.pintar(...q); }
        if (this.fer === "medir") { this.med = { a: q, b: q }; return; }
        if (this.fer === "apontar") { if (q[0] >= 0 && q[1] >= 0 && q[0] <= this.m.cols && q[1] <= this.m.lins) this.op.apontar(q[0], q[1]); return; }
        const p = this.acha(...q);
        this.alvo = p || null;
        if (p && this.op.podeMover(p)) this.arr = { id: p.id, x: p.x, y: p.y, dx: q[0] - p.x, dy: q[1] - p.y, tam: p.tam, de: [p.x + p.tam / 2, p.y + p.tam / 2] };
        else this.pan = [px - this.ox, py - this.oy];
      });
      c.addEventListener("pointermove", (e) => {
        if (!this.dedos.has(e.pointerId)) return;
        const [px, py] = pos(e); this.dedos.set(e.pointerId, [px, py]);
        if (this.dedos.size === 2 && this.pinca) { const n = this.medidaPinca(); this.zoom(n.d / this.pinca.d, n.x, n.y); this.ox += n.x - this.pinca.x; this.oy += n.y - this.pinca.y; this.pinca = n; this.prender(); this.pedir(); return; }
        if (Math.hypot(px - this.ini[0], py - this.ini[1]) > 7) this.andou = true;
        const q = this.casa(px, py);
        if (this.pintando) return this.pintar(...q);
        if (this.med) { this.med.b = q; return this.pedir(); }
        if (!this.andou) return;
        if (this.arr) { this.arr.mexeu = true; this.arr.x = Math.min(this.m.cols - this.arr.tam, Math.max(0, q[0] - this.arr.dx)); this.arr.y = Math.min(this.m.lins - this.arr.tam, Math.max(0, q[1] - this.arr.dy)); this.pedir(); }
        else if (this.pan) { this.ox = px - this.pan[0]; this.oy = py - this.pan[1]; this.prender(); this.pedir(); }
      });
      const fim = (e) => {
        if (!this.dedos.delete(e.pointerId)) return;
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
      c.addEventListener("wheel", (e) => { e.preventDefault(); if (!this.m) return; const [px, py] = pos(e); this.zoom(Math.exp(-e.deltaY * 0.0016), px, py); }, { passive: false });
    }
    medidaPinca() { const [a, b] = [...this.dedos.values()]; return { d: Math.max(10, Math.hypot(a[0] - b[0], a[1] - b[1])), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; }
  }
  raiz.Mapa = Mapa;
})(window);
