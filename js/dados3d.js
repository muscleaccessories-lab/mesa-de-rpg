/* Dados 3D em canvas, sem biblioteca: poliedros de verdade, que rolam e param no resultado já sorteado pelo mestre. */
(function (raiz) {
  "use strict";
  const F = (1 + Math.sqrt(5)) / 2;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const pt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const uni = (a) => { const m = Math.hypot(...a) || 1; return a.map((x) => x / m); };
  const media = (vs) => [0, 1, 2].map((i) => vs.reduce((s, v) => s + v[i], 0) / vs.length);
  const ciclos = (l) => l.flatMap(([a, b, c]) => [[a, b, c], [c, a, b], [b, c, a]]);

  const VERTICES = {
    4: [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]],
    6: [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => [x, y, z]))),
    8: [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]],
    10: [[0, 0, 1], [0, 0, -1]].concat([...Array(10)].map((_, i) => [Math.cos(i * Math.PI / 5), Math.sin(i * Math.PI / 5), (i % 2 ? -1 : 1) * 0.10557])),
    12: [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => [x, y, z]))).concat(ciclos([-1, 1].flatMap((a) => [-1, 1].map((b) => [0, a / F, b * F])))),
    20: ciclos([-1, 1].flatMap((a) => [-1, 1].map((b) => [0, a, b * F]))),
  };

  function solido(n) {
    const bruto = VERTICES[n], r = Math.max(...bruto.map((v) => Math.hypot(...v))), vs = bruto.map((v) => v.map((x) => x / r));
    const faces = [], vistas = new Set();
    for (let i = 0; i < vs.length; i++) for (let j = i + 1; j < vs.length; j++) for (let k = j + 1; k < vs.length; k++) {
      let nor = cruz(sub(vs[j], vs[i]), sub(vs[k], vs[i]));
      if (Math.hypot(...nor) < 1e-6) continue;
      nor = uni(nor);
      let d = pt(nor, vs[i]);
      if (d < 0) { nor = nor.map((x) => -x); d = -d; }
      if (vs.some((v) => pt(nor, v) > d + 1e-3)) continue;
      const idx = vs.map((v, q) => (Math.abs(pt(nor, v) - d) < 1e-3 ? q : -1)).filter((q) => q >= 0), ch = idx.join();
      if (vistas.has(ch)) continue;
      vistas.add(ch);
      const c = media(idx.map((q) => vs[q])), e1 = uni(sub(vs[idx[0]], c)), e2 = cruz(nor, e1);
      const ang = (q) => { const p = sub(vs[q], c); return Math.atan2(pt(p, e2), pt(p, e1)); };
      idx.sort((a, b) => ang(a) - ang(b));
      let cima = e1;
      if (n === 6) cima = uni(sub(media([vs[idx[0]], vs[idx[1]]]), c));
      if (n === 10) cima = uni(sub(vs[idx.find((q) => q < 2)], c));
      const raioDentro = Math.min(...idx.map((q, w) => { const a = vs[q], b = vs[idx[(w + 1) % idx.length]]; return Math.hypot(...cruz(sub(b, a), sub(c, a))) / Math.hypot(...sub(b, a)); }));
      faces.push({ idx, nor, c, cima, dir: cruz(cima, nor), r: raioDentro });
    }
    return { vs, faces };
  }
  const cache = {};
  const forma = (n) => cache[n] || (cache[n] = solido(n));

  const rx = (a) => { const c = Math.cos(a), s = Math.sin(a); return [[1, 0, 0], [0, c, -s], [0, s, c]]; };
  const ry = (a) => { const c = Math.cos(a), s = Math.sin(a); return [[c, 0, s], [0, 1, 0], [-s, 0, c]]; };
  const rz = (a) => { const c = Math.cos(a), s = Math.sin(a); return [[c, -s, 0], [s, c, 0], [0, 0, 1]]; };
  const mul = (A, B) => A.map((l) => [0, 1, 2].map((j) => l[0] * B[0][j] + l[1] * B[1][j] + l[2] * B[2][j]));
  const apl = (M, v) => M.map((l) => pt(l, v));
  function eixo(e, a) {
    const [x, y, z] = e, c = Math.cos(a), s = Math.sin(a), t = 1 - c;
    return [[t * x * x + c, t * x * y - s * z, t * x * z + s * y], [t * x * y + s * z, t * y * y + c, t * y * z - s * x], [t * x * z - s * y, t * y * z + s * x, t * z * z + c]];
  }
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const tom = (c, k) => `rgb(${c.map((x) => Math.round(k > 1 ? x + (255 - x) * (k - 1) : x * k)).join()})`;
  const LUZ = uni([-0.45, 0.75, 0.65]);

  const SIMBOLO = { sucesso: "✸", vantagem: "▲", triunfo: "✪", falha: "✕", ameaca: "▼", desespero: "⊗", luz: "○", escuro: "●", sombra: "●" };
  const PAPEL = { fome: "#8d1220", medo: "#33244f", esperanca: "#d99a00", bonus: "#2f8f57", penalidade: "#7a1f1f", vantagem: "#2f8f57", desvantagem: "#7a1f1f", estresse: "#b98900", desafio: "#39424e", selvagem: "#b0472a" };
  const ESPECIAL = { dHAB: ["#2f9a4c", 8], dPRO: ["#d9a900", 12], dDIF: ["#6b3fa8", 8], dDES: ["#b3202c", 12], dBON: ["#5aa9d6", 6], dREV: ["#25272b", 6], dFOR: ["#c9ccd1", 12] };

  /* Transforma o resultado do motor em uma lista de dados para desenhar. */
  function montar(res, cor) {
    const l = [];
    for (const g of res.grupos) for (const d of g.dados) {
      const base = { apagado: !d.mantido, brilho: d.sucesso === true, cor: (g.papel && PAPEL[g.papel]) || cor };
      const esp = ESPECIAL[g.dado];
      if (d.simbolos) l.push({ ...base, n: esp ? esp[1] : 6, cor: esp ? esp[0] : base.cor, txt: d.simbolos.map((s) => SIMBOLO[s] || String(s)[0]).join("") });
      else if (g.dado === "dF") l.push({ ...base, n: 6, txt: d.v > 0 ? "+" : d.v < 0 ? "−" : "" });
      else if (d.partes && g.dado === "d66") for (const p of d.partes) l.push({ ...base, n: 6, txt: String(p > 9 ? p / 10 : p) });
      else if (d.partes) { l.push({ ...base, n: 10, txt: String(d.partes[0] % 100).padStart(2, "0") }); l.push({ ...base, n: 10, txt: String(d.partes[1] % 10) }); }
      else l.push({ ...base, n: VERTICES[g.lados] ? g.lados : g.lados <= 6 ? 6 : 20, txt: g.lados === 10 && d.v === 10 ? "0" : String(d.v), real: g.lados });
    }
    return l;
  }
  function rotulos(d, k) {
    const n = d.real || d.n, outras = [];
    for (let i = 1; i <= Math.max(n, 6); i++) outras.push(d.n === 10 && i === 10 ? "0" : String(i));
    const livres = outras.filter((x) => x !== d.txt);
    return forma(d.n).faces.map((_, i) => (i === k ? d.txt : /^\d+$/.test(d.txt) ? livres[(i * 7 + k) % livres.length] || "" : ["", d.txt, ""][i % 3]));
  }

  function desenharDado(ctx, d, M, x, y, R, alfa) {
    const s = forma(d.n), vs = s.vs.map((v) => apl(M, v)), base = rgb(d.cor);
    const claro = base[0] * 0.3 + base[1] * 0.59 + base[2] * 0.11 > 165;
    ctx.save(); ctx.globalAlpha = alfa; ctx.translate(x, y); ctx.lineJoin = "round";
    s.faces.forEach((f, i) => {
      const n = apl(M, f.nor);
      if (n[2] < 0.01) return;
      ctx.beginPath();
      f.idx.forEach((q, w) => ctx[w ? "lineTo" : "moveTo"](vs[q][0] * R, -vs[q][1] * R));
      ctx.closePath();
      const k = 0.62 + 0.62 * Math.max(0, pt(n, LUZ));
      ctx.fillStyle = tom(base, k); ctx.fill();
      ctx.strokeStyle = tom(base, Math.min(1.45, k + 0.28)); ctx.lineWidth = Math.max(1, R * 0.035); ctx.stroke();
      const t = d.rot[i];
      if (!t) return;
      const c = apl(M, f.c), u = apl(M, f.dir), v = apl(M, f.cima);
      ctx.save();
      ctx.transform(u[0], -u[1], -v[0], v[1], c[0] * R, -c[1] * R);
      const tam = f.r * R * (t.length > 2 ? 0.85 : t.length > 1 ? 1.08 : 1.3);
      ctx.font = `700 ${tam}px ui-rounded, "SF Pro Rounded", system-ui, sans-serif`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillStyle = claro ? "#1d1712" : "#fff"; ctx.globalAlpha = alfa * Math.min(1, n[2] * 1.6);
      ctx.fillText(t, 0, tam * 0.06);
      if ((t === "6" || t === "9") && d.n > 6) ctx.fillRect(-tam * 0.24, tam * 0.46, tam * 0.48, tam * 0.07);
      ctx.restore();
    });
    ctx.restore();
  }
  function matrizFinal(d, k, giro) {
    const f = forma(d.n).faces[k];
    return mul(rz(giro), mul(rx(d.n === 4 ? 0.42 : 0.3), mul(ry(-0.24), [f.dir, f.cima, f.nor])));
  }

  class Palco {
    constructor(canvas) { this.c = canvas; this.x = canvas.getContext("2d"); this.fila = []; this.rodando = false; this.parado = matchMedia("(prefers-reduced-motion: reduce)"); }
    ajustar() {
      const d = Math.min(devicePixelRatio || 1, 2), w = this.c.clientWidth, h = this.c.clientHeight;
      if (this.c.width !== Math.round(w * d) || this.c.height !== Math.round(h * d)) { this.c.width = Math.round(w * d); this.c.height = Math.round(h * d); }
      this.x.setTransform(d, 0, 0, d, 0, 0); this.w = w; this.h = h;
    }
    /* aoParar roda quando os dados param; aoSair, quando somem. */
    rolar(res, cor, aoComecar, aoParar, aoSair) {
      if (this.fila.length > 3) this.fila.splice(0, this.fila.length - 3).forEach((j) => { j.aoParar(); });
      this.fila.push({ res, cor, aoComecar, aoParar, aoSair });
      if (this.rodando) this.apressar = true; else this.proxima();
    }
    proxima() {
      const j = this.fila.shift();
      if (!j) { this.rodando = false; return; }
      this.rodando = true; this.apressar = false; this.ajustar();
      const todos = montar(j.res, j.cor), lista = todos.slice(0, 24), n = lista.length;
      const cols = Math.min(n, Math.max(1, Math.round(Math.sqrt(n * this.w / Math.max(1, this.h) * 1.6)))), lins = Math.ceil(n / cols) || 1;
      const R = Math.min(this.w / (cols * 2.5 + 0.6), this.h / (lins * 2.5 + 2.6), this.w > 700 ? 68 : 54);
      const lado = Math.random() < 0.5 ? -1 : 1;
      lista.forEach((d, i) => {
        const l = Math.floor(i / cols), naLinha = Math.min(cols, n - l * cols), k = Math.floor(Math.random() * forma(d.n).faces.length);
        d.rot = rotulos(d, k);
        d.fim = matrizFinal(d, k, (Math.random() - 0.5) * 0.5);
        d.e = uni([Math.random() - 0.5, Math.random() - 0.5, Math.random() * 0.4]);
        d.voltas = 9 + Math.random() * 7;
        d.x = this.w / 2 + (i % cols - (naLinha - 1) / 2) * R * 2.4 + (Math.random() - 0.5) * R * 0.3;
        d.y = this.h * 0.42 + (l - (lins - 1) / 2) * R * 2.4 + (Math.random() - 0.5) * R * 0.3;
        d.x0 = lado * (this.w * 0.7) + this.w / 2; d.y0 = this.h * (0.7 + Math.random() * 0.4);
        d.dur = 1000 + Math.random() * 350;
      });
      if (j.aoComecar) j.aoComecar(n, todos.length - n);
      const t0 = performance.now(), rapido = this.parado.matches, espera = 2600;
      let parou = false;
      const passo = (agora) => {
        const t = agora - t0, x = this.x;
        x.clearRect(0, 0, this.w, this.h);
        const fimRolar = rapido ? 0 : 1350, sair = fimRolar + (this.apressar ? 700 : espera), alfa = t > sair ? Math.max(0, 1 - (t - sair) / 260) : 1;
        for (const d of lista) {
          const p = rapido ? 1 : Math.min(1, t / d.dur), e = 1 - Math.pow(1 - p, 3), alt = Math.abs(Math.cos(p * Math.PI * 2.5)) * Math.pow(1 - p, 1.6) * R * 3.2;
          const px = d.x0 + (d.x - d.x0) * e, py = d.y0 + (d.y - d.y0) * e, M = mul(eixo(d.e, (1 - e) * d.voltas), d.fim);
          x.save(); x.globalAlpha = 0.34 * alfa; x.fillStyle = "#000"; x.beginPath();
          x.ellipse(px + alt * 0.3 + R * 0.12, py + R * 0.42, R * (0.92 + alt / R * 0.12), R * (0.72 + alt / R * 0.08), 0, 0, 7); x.filter = "none"; x.fill(); x.restore();
          if (parou && d.brilho) { x.save(); x.globalAlpha = 0.55 * alfa; x.fillStyle = "#ffd05c"; x.beginPath(); x.arc(px, py, R * 1.13, 0, 7); x.fill(); x.restore(); }
          desenharDado(x, d, M, px, py - alt, R, alfa * (parou && d.apagado ? 0.38 : 1));
        }
        if (!parou && t >= fimRolar) { parou = true; j.aoParar(); }
        if (t < sair + 260) requestAnimationFrame(passo);
        else { x.clearRect(0, 0, this.w, this.h); if (j.aoSair) j.aoSair(); this.proxima(); }
      };
      requestAnimationFrame(passo);
    }
  }

  /* Desenho parado, para a capa e para os botões de dados. */
  function parado(canvas, dados) {
    const d = Math.min(devicePixelRatio || 1, 2), w = canvas.clientWidth, h = canvas.clientHeight, x = canvas.getContext("2d");
    canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); x.setTransform(d, 0, 0, d, 0, 0);
    for (const q of dados) {
      const k = q.k || 0, o = { n: q.n, cor: q.cor, txt: q.txt }; o.rot = rotulos(o, k);
      const R = q.r * Math.min(w, h), px = q.x * w, py = q.y * h;
      x.save(); x.globalAlpha = 0.3; x.beginPath(); x.ellipse(px + R * 0.16, py + R * 0.45, R * 0.95, R * 0.7, 0, 0, 7); x.fill(); x.restore();
      desenharDado(x, o, matrizFinal(o, k, q.giro || 0), px, py, R, 1);
    }
  }
  raiz.Dados3D = { Palco, parado, SIMBOLO };
})(window);
