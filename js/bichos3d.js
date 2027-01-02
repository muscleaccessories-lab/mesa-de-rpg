/* Os monstros em 3D, desenhados por nós com formas simples. Os que andam em pé usam o corpo e os movimentos dos personagens, com outra cabeça;
   os outros têm um esqueleto próprio, e cada osso diz como balança parado, andando e atacando. Medidas: 2 valem uma casa; a frente é o z positivo. */
(function (raiz) {
  "use strict";
  const B = (cor, x, y, z, l, a, p, o) => ["b", cor, x, y, z, [l, a, p], o || {}], Ci = (cor, x, y, z, r, a, o) => ["c", cor, x, y, z, [o && o.r2 != null ? o.r2 : r, r, a, (o && o.n) || 10], o || {}];
  const E = (cor, x, y, z, r, sy = 1, sz = 1, o) => ["e", cor, x, y, z, [r, sy, sz], o || {}], K = (cor, x, y, z, r, a, o) => ["c", cor, x, y, z, [0, r, a, (o && o.n) || 7], o || {}], A = (cor, x, y, z, r, g, o) => ["a", cor, x, y, z, [r, g, (o && o.arco) || 360], o || {}];
  const P = "c1", S = "c2", OSSO = "#efe6d0", NEGRO = "#17131a", BOCA = "#3a1216", LADOS = [-1, 1], k = (v) => ({ k: v });
  const dois = (f) => LADOS.map(f), ao = (n, f) => Array.from({ length: n }, (_, i) => f(i, i / n * Math.PI * 2));
  const olhos = (cor, x, y, z, r, aceso) => dois((l) => [E(cor, l * x, y, z, r, 1, 0.7, aceso ? { e: aceso } : {}), E(NEGRO, l * x, y, z + r * 0.62, r * 0.42, 1.3, 0.5)]);
  const dentes = (n, x, y, z, r, a, baixo) => ao(n, (i) => K(OSSO, (i / (n - 1) - 0.5) * 2 * x, y, z - Math.abs(i / (n - 1) - 0.5) * 0.12, r, a, { rx: baixo ? 180 : 0, n: 4 }));

  const junta = (l, r = []) => { if (typeof l[0] === "string") r.push(l); else for (const f of l) junta(f, r); return r; }; // listas dentro de listas viram uma só

  class Bicho {
    constructor(alto, op) { Object.assign(this, { alto, ossos: [], formas: [] }, op); this.raiz = this.osso(-1, 0, 0, 0); }
    // m: { x|y|z: [graus, ritmo, atraso], ax|ay|az: graus no passo (com atraso em `at`), gx|gy|gz: graus no golpe, sobe: [altura, ritmo] }
    osso(pai, x, y, z, rx = 0, ry = 0, rz = 0, m = {}) { this.ossos.push({ pai, p: [x, y, z], r: [rx, ry, rz], m }); return this.ossos.length - 1; }
    poe(i, ...l) { for (const f of junta(l)) this.formas.push([i, f]); return i; }
    // Braço mole de vários ossos, que afina até a ponta. Cresce no eixo y do osso.
    tent(pai, x, y, z, r, op) {
      const { raio = 0.14, n = 5, passo = 0.32, cor = P, dobra = [0, 0, 0], m = 12, ritmo = 1.5, atraso = 0, golpe = 0, ventosa, ponta = 0.35 } = op; let o = pai;
      for (let i = 0; i < n; i++) {
        const a = raio * (1 - (1 - ponta) * i / n), b = raio * (1 - (1 - ponta) * (i + 1) / n), at = atraso - i * 0.7;
        o = i ? this.osso(o, 0, passo, 0, ...dobra, { x: [m, ritmo, at], z: [m * 0.7, ritmo * 0.8, at + 1], gx: golpe }) : this.osso(o, x, y, z, ...r, { x: [m * 0.4, ritmo, at], z: [m * 0.4, ritmo * 0.8, at + 1], gx: golpe * 1.5 });
        this.poe(o, Ci(cor, 0, passo / 2, 0, a, passo * 1.06, { r2: b, n: 8 }), E(cor, 0, passo, 0, b * 1.02), ventosa ? E(ventosa, 0, passo * 0.5, a * 0.86, a * 0.42, 1, 0.5) : []);
      }
      return o;
    }
    // Quatro patas que andam trocando em diagonal.
    patas(pai, lx, y, zf, zt, alt, r, cor, pe) {
      for (const [l, z, at] of [[-1, zf, 0], [1, zf, 3.14], [-1, zt, 3.14], [1, zt, 0]]) { const c = this.osso(pai, l * lx, y, z, 0, 0, 0, { ax: 32, at, gx: z > 0 ? -38 : 12 }); this.poe(c, E(cor, 0, -alt * 0.12, 0, r * 1.45, 1.35, 1.25), Ci(cor, 0, -alt * 0.5, 0, r * 0.78, alt * 0.62, { r2: r, n: 8 }), E(pe || cor, 0, -alt + r * 0.5, r * 0.45, r * 1.1, 0.62, 1.4), dois((i) => K(OSSO, i * r * 0.5, -alt + r * 0.35, r * 1.9, r * 0.24, r * 0.7, { rx: 90, n: 4 }))); }
    }
    asas(pai, x, y, z, larg, cor, membrana, op = {}) {
      for (const l of LADOS) {
        const a = this.osso(pai, l * x, y, z, 0, l * (op.abre || 24), 0, { z: [l * (op.bate || 9), op.ritmo || 2.2, 0], az: l * 14, gz: l * -26, gy: l * 22 }), b = this.osso(a, l * larg * 0.5, larg * 0.36, 0, 0, l * 16, 0, { z: [l * 7, op.ritmo || 2.2, -0.7] });
        this.poe(a, Ci(cor, l * larg * 0.25, larg * 0.18, 0, 0.07, larg * 0.63, { rz: l * -54, n: 6 })); this.poe(b, Ci(cor, l * larg * 0.3, -larg * 0.02, 0, 0.055, larg * 0.62, { rz: l * -95, n: 6, r2: 0.03 }), K(OSSO, 0, 0.12, 0, 0.05, 0.24, { n: 4 }));
        // a pele da asa: gomos que descem de cada dedo
        for (let i = 0; i < 3; i++) this.poe(i ? b : a, B(membrana, l * larg * [0.27, 0.1, 0.42][i], larg * [-0.14, -0.36, -0.28][i], -0.02, larg * 0.36, larg * [0.62, 0.72, 0.56][i], 0.035, { rz: l * [-8, 4, 18][i], k: [0.85, 1, 1.15][i] }), K(membrana, l * larg * [0.27, 0.1, 0.45][i], larg * [-0.5, -0.8, -0.62][i], -0.02, larg * 0.17, larg * 0.3, { rx: 180, n: 4, k: 0.9 }));
      }
    }
  }

  const FEITOS = {
    cao() {
      const b = new Bicho(1.75, { passo: 1 }), c = b.osso(0, 0, 0.98, 0, 0, 0, 0, { sobe: [0.03, 2.4], gx: -14 });
      b.poe(c, E(P, 0, 0.04, 0.42, 0.42, 1, 1.15), E(P, 0, 0, -0.4, 0.35, 0.95, 1.5, k(0.95)), E(P, 0, 0.2, 0.34, 0.36, 0.9, 1.2, k(1.15)), ao(4, (i) => K(S, 0, 0.42 - i * 0.05, 0.42 - i * 0.3, 0.12, 0.3, { rx: -48, n: 4 })));
      b.patas(c, 0.24, -0.1, 0.52, -0.72, 0.86, 0.13, P, S);
      const g = b.osso(c, 0, 0.26, 0.76, 0, 0, 0, { y: [7, 0.8, 0], x: [3, 1.6, 0], ax: 5, gx: 26 }); b.poe(g, E(P, 0, 0.1, 0.02, 0.28, 1.1, 1), E(P, 0, 0.3, 0.2, 0.32, 0.92, 1, k(1.08)), B(P, 0, 0.24, 0.55, 0.28, 0.2, 0.42, k(0.9)), E(NEGRO, 0, 0.33, 0.77, 0.08, 0.8, 0.8), olhos("#ffcf4a", 0.14, 0.4, 0.45, 0.065, 0.9), dois((l) => [K(S, l * 0.2, 0.68, 0.12, 0.12, 0.36, { rz: l * -12, n: 4 }), K(OSSO, l * 0.1, 0.1, 0.68, 0.035, 0.14, { rx: 180, n: 4 })]));
      const q = b.osso(g, 0, 0.13, 0.36, 6, 0, 0, { x: [4, 2, 0], gx: 24 }); b.poe(q, B(P, 0, -0.03, 0.17, 0.22, 0.08, 0.36, k(0.75)), B("#a8434a", 0, 0.02, 0.17, 0.14, 0.03, 0.3));
      b.tent(c, 0, 0.14, -0.86, [-52, 0, 0], { raio: 0.12, n: 4, passo: 0.22, cor: P, dobra: [14, 0, 0], m: 10, ritmo: 3 }); return b;
    },
    leao() {
      const b = new Bicho(2.05, { passo: 1 }), c = b.osso(0, 0, 1.1, 0, 0, 0, 0, { sobe: [0.03, 1.7], gx: -14 });
      b.poe(c, E(P, 0, 0.02, 0.42, 0.46, 1, 1.2), E(P, 0, -0.02, -0.5, 0.4, 0.95, 1.55, k(0.95))); b.patas(c, 0.29, -0.12, 0.55, -0.86, 0.96, 0.16, P, P);
      const g = b.osso(c, 0, 0.34, 0.8, 0, 0, 0, { y: [6, 0.7, 0], x: [3, 1.3, 0], gx: 24 });
      b.poe(g, ao(13, (i, a) => K(S, Math.cos(a) * 0.5, 0.2 + Math.sin(a) * 0.5, -0.06, 0.24, 0.56, { rz: a * 57.3 - 90, n: 5, k: i % 2 ? 0.85 : 1.1 })), E(S, 0, 0.16, -0.12, 0.56, 1, 0.62, k(0.9)), E(P, 0, 0.22, 0.2, 0.37, 0.95, 0.9, k(1.06)), E(P, 0, 0.1, 0.5, 0.2, 0.72, 0.9, k(1.2)), E(NEGRO, 0, 0.2, 0.66, 0.075, 0.7, 0.8), olhos("#ffdf70", 0.16, 0.32, 0.48, 0.065, 0.6), dois((l) => [E(P, l * 0.34, 0.6, 0.06, 0.13, 1, 0.6), K(OSSO, l * 0.1, -0.02, 0.62, 0.035, 0.15, { rx: 180, n: 4 })]));
      const r = b.tent(c, 0, 0.16, -1.08, [-60, 0, 0], { raio: 0.07, n: 5, passo: 0.24, cor: P, dobra: [15, 0, 0], m: 10, ritmo: 1.8, ponta: 0.8 }); b.poe(r, E(S, 0, 0.3, 0, 0.13, 1.4, 1)); return b;
    },
    rato() {
      const b = new Bicho(1.1, { passo: 1.6 }), c = b.osso(0, 0, 0.44, 0, 0, 0, 0, { sobe: [0.02, 5], gx: -18 }); b.poe(c, E(P, 0, 0.1, -0.22, 0.42, 0.9, 1.25), E(P, 0, 0.06, 0.22, 0.32, 0.95, 1.1, k(1.08)), ao(5, (i) => K(P, (i % 2 - 0.5) * 0.18, 0.46 - i * 0.02, 0.2 - i * 0.18, 0.07, 0.24, { rx: -50, n: 4, k: 0.75 }))); b.patas(c, 0.24, -0.08, 0.3, -0.48, 0.34, 0.08, S);
      const g = b.osso(c, 0, 0.2, 0.5, 0, 0, 0, { y: [12, 1.9, 0], x: [6, 4.2, 0], gx: 30 }); b.poe(g, E(P, 0, 0.06, 0.06, 0.27, 0.95, 1, k(1.05)), E(S, 0, 0.02, 0.2, 0.2, 0.95, 0.9), K(S, 0, -0.02, 0.44, 0.13, 0.26, { rx: 90 }), E("#c94a4a", 0, -0.01, 0.58, 0.045), olhos("#ff4a30", 0.1, 0.12, 0.34, 0.045, 1.4), dois((l) => [E(P, l * 0.24, 0.34, -0.02, 0.16, 1, 0.35), E(S, l * 0.24, 0.34, 0.03, 0.11, 1, 0.3), B(OSSO, l * 0.03, -0.14, 0.5, 0.045, 0.13, 0.03)]));
      b.tent(c, 0, 0.06, -0.7, [-96, 0, 0], { raio: 0.065, n: 7, passo: 0.2, cor: S, dobra: [9, 0, 7], m: 13, ritmo: 2.2 }); return b;
    },
    cobra() {
      const b = new Bicho(1.9, { passo: 1.2, desliza: true }), c = b.osso(0, 0, 0, 0, 0, 0, 0, { y: [5, 0.9, 0] });
      b.poe(c, A(P, 0, 0.2, 0, 0.6, 0.2, { rx: 90 }), A(P, 0.04, 0.5, -0.04, 0.44, 0.19, { rx: 90, k: 1.08 }), ao(12, (i, a) => E(S, Math.cos(a) * 0.72, 0.3, Math.sin(a) * 0.72, 0.085, 0.6, 1)), ao(9, (i, a) => E(S, 0.04 + Math.cos(a) * 0.55, 0.6, -0.04 + Math.sin(a) * 0.55, 0.075, 0.6, 1)), Ci(P, 0.72, 0.13, 0.3, 0.13, 0.7, { rx: 74, r2: 0.03 }));
      let o = b.osso(c, 0, 0.55, -0.28, 8, 0, 0, { x: [3, 1.1, 0], z: [5, 0.8, 0], gx: 20 }); for (let i = 0; i < 4; i++) { b.poe(o, Ci(P, 0, 0.15, 0, 0.19 - i * 0.012, 0.34, { r2: 0.18 - i * 0.012 }), E(P, 0, 0.3, 0, 0.18 - i * 0.01), B(S, 0, 0.16, 0.16, 0.18, 0.22, 0.06)); if (i < 3) o = b.osso(o, 0, 0.3, 0, [-10, -4, 8][i], 0, 0, { x: [5, 1.1, -i], z: [6, 0.8, -i], gx: [-20, 24, 34][i] }); }
      const g = b.osso(o, 0, 0.34, 0.04, 6, 0, 0, { y: [10, 0.7, 0], gx: 20 }); b.poe(g, E(P, 0, 0.04, 0, 0.3, 1.1, 0.5, k(0.9)), E(P, 0, 0.1, 0.16, 0.26, 0.72, 1.35, k(1.1)), olhos("#ffd23a", 0.15, 0.18, 0.34, 0.06, 1), B("#c4203a", 0, 0.02, 0.62, 0.035, 0.015, 0.3), dois((l) => [K(OSSO, l * 0.08, -0.08, 0.42, 0.03, 0.18, { rx: 180, n: 4 }), E(S, l * 0.2, -0.02, 0.07, 0.1, 1.6, 0.4)])); return b;
    },
    crocodilo() {
      const b = new Bicho(1.05, { passo: 0.8 }), c = b.osso(0, 0, 0.42, -0.1, 0, 0, 0, { y: [2, 1, 0], ay: 7, gx: -6 }); b.poe(c, E(P, 0, 0, 0, 0.44, 0.66, 1.9), E(S, 0, -0.08, 0, 0.4, 0.6, 1.8), ao(10, (i) => K(P, (i % 2 - 0.5) * 0.34, 0.28, 0.62 - Math.floor(i / 2) * 0.32, 0.1, 0.22, { n: 4, k: 0.72 })));
      for (const [l, z, at] of [[-1, 0.5, 0], [1, 0.5, 3.14], [-1, -0.56, 3.14], [1, -0.56, 0]]) { const q = b.osso(c, l * 0.38, -0.06, z, 0, 0, 0, { ay: 26, at }); b.poe(q, Ci(P, l * 0.14, -0.08, 0, 0.11, 0.36, { rz: l * 62 }), Ci(P, l * 0.27, -0.24, 0.03, 0.09, 0.24), E(P, l * 0.3, -0.33, 0.1, 0.13, 0.4, 1.3)); }
      const g = b.osso(c, 0, 0.06, 0.78, -3, 0, 0, { y: [4, 0.8, 0], gx: -22 }); b.poe(g, E(P, 0, 0.06, 0.1, 0.36, 0.7, 1.05, k(1.05)), B(P, 0, 0.07, 0.68, 0.38, 0.16, 0.84, k(1.05)), E(P, 0, 0.13, 1.06, 0.19, 0.6, 0.7, k(1.1)), dois((l) => [E(P, l * 0.18, 0.3, 0.2, 0.12), E("#ffd23a", l * 0.2, 0.32, 0.28, 0.07, 1, 0.8, { e: 0.8 }), E(NEGRO, l * 0.2, 0.32, 0.34, 0.03, 1.8, 0.5), ao(6, (i) => K(OSSO, l * 0.185, -0.05, 0.4 + i * 0.13, 0.032, 0.13, { rx: 180, n: 4 }))]));
      const q = b.osso(g, 0, -0.07, 0.12, 9, 0, 0, { x: [4, 0.9, 0], gx: 42 }); b.poe(q, B(P, 0, -0.03, 0.5, 0.35, 0.11, 1, k(0.85)), B("#a8434a", 0, 0.03, 0.5, 0.26, 0.02, 0.9), dois((l) => ao(5, (i) => K(OSSO, l * 0.15, 0.07, 0.34 + i * 0.14, 0.03, 0.11, { n: 4 }))));
      b.tent(c, 0, 0, -0.74, [-92, 0, 0], { raio: 0.32, n: 6, passo: 0.34, cor: P, dobra: [2, 0, 6], m: 7, ritmo: 1.2, ponta: 0.14 }); return b;
    },
    passaro() {
      const b = new Bicho(2.75, { passo: 1, voa: 0.1 }), c = b.osso(0, 0, 1.3, -0.1, 0, 0, 0, { sobe: [0.05, 1.9], gx: 12 }); b.poe(c, E(P, 0, 0, 0, 0.52, 0.95, 1.4), E(S, 0, -0.1, 0.24, 0.42, 0.9, 1.25), ao(5, (i) => B(P, (i - 2) * 0.16, 0, -0.96, 0.15, 0.05, 0.9, { rx: 16, ry: (i - 2) * -13, k: 0.8 })));
      for (const l of LADOS) { const q = b.osso(c, l * 0.24, -0.36, 0, 0, 0, 0, { ax: 30, at: l > 0 ? 0 : 3.14, gx: -40 }); b.poe(q, E(P, 0, -0.06, 0, 0.2, 1.3, 1), Ci("#d0a24a", 0, -0.5, 0, 0.055, 0.72), [-24, 0, 24].map((a) => Ci("#d0a24a", Math.sin(a / 57) * 0.14, -0.9, 0.12, 0.04, 0.32, { rx: 90, rz: -a })), K(NEGRO, 0, -0.9, -0.16, 0.04, 0.2, { rx: -90 })); }
      let o = b.osso(c, 0, 0.26, 0.5, 26, 0, 0, { x: [4, 1.1, 0], gx: 30 }); for (let i = 0; i < 3; i++) { b.poe(o, Ci(P, 0, 0.18, 0, 0.23 - i * 0.03, 0.42, { r2: 0.2 - i * 0.03 }), K(S, 0, 0.24, -0.2, 0.08, 0.34, { rx: -52, n: 4 })); if (i < 2) o = b.osso(o, 0, 0.35, 0, -16, 0, 0, { x: [4, 1.1, -i - 1], gx: 14 }); }
      const g = b.osso(o, 0, 0.42, 0, 8, 0, 0, { y: [9, 0.9, 0], gx: -18 }); b.poe(g, E(P, 0, 0.06, 0.06, 0.25, 0.95, 1.1, k(1.05)), B(P, 0, -0.02, 0.42, 0.24, 0.2, 0.5, k(1.05)), B(P, 0, -0.16, 0.38, 0.2, 0.07, 0.44, { rx: 8, k: 0.8 }), dentes(5, 0.09, -0.13, 0.62, 0.024, 0.09, true), olhos("#ff3a2a", 0.16, 0.12, 0.22, 0.06, 1.5), dois((l) => K(P, l * 0.13, 0.4, -0.06, 0.07, 0.3, { rx: -16, n: 4 }))); b.asas(c, 0.34, 0.24, -0.1, 1.7, P, P, { bate: 16, ritmo: 2.6, abre: 12 }); return b;
    },
    lula() {
      const b = new Bicho(2.9, { passo: 1, desliza: true }), c = b.osso(0, 0, 1.15, 0, 0, 0, 0, { sobe: [0.09, 1.3], x: [3, 1, 0], gx: 20 }); b.poe(c, E(P, 0, 0, 0.02, 0.44, 0.95, 1), E(P, 0, 0.72, -0.08, 0.42, 1.9, 0.95, k(1.05)), K(P, 0, 1.5, -0.1, 0.27, 0.6, { n: 10 }), dois((l) => [K(P, l * 0.42, 1.36, -0.1, 0.28, 0.66, { rz: l * -52, n: 4, k: 0.85 }), E(S, l * 0.3, 0.08, 0.32, 0.17, 1, 0.8), E(NEGRO, l * 0.32, 0.08, 0.45, 0.085, 1.1, 0.6)]));
      ao(8, (i, a) => b.tent(c, Math.cos(a) * 0.28, -0.28, Math.sin(a) * 0.28, [Math.sin(a) * 118, 0, -Math.cos(a) * 118], { raio: 0.13, n: 6, passo: 0.27, cor: P, dobra: [-Math.sin(a) * 9, 0, Math.cos(a) * 9], m: 15, ritmo: 1.7, atraso: i * 1.3, golpe: i > 0 && i < 4 ? -14 : 0 })); return b;
    },
    polipo() {
      const b = new Bicho(2.9, { passo: 1, voa: 0.55 }), c = b.osso(0, 0, 1.35, 0, 0, 0, 0, { sobe: [0.14, 1.1], x: [4, 0.9, 0], z: [5, 0.7, 1], gx: 22 }); b.poe(c, E(P, 0, 0, 0, 0.66, 1, 0.92), E(P, -0.34, 0.4, 0.02, 0.44, 1, 1, k(1.1)), E(P, 0.34, 0.5, -0.06, 0.38, 1, 1, k(0.9)), E(P, 0.3, -0.24, 0.12, 0.44, 1, 1, k(1.05)), E(P, -0.3, -0.3, -0.08, 0.42), [[-0.3, 0.44, 0.42, 0.13], [0.16, 0.16, 0.6, 0.19], [0.4, 0.58, 0.28, 0.1], [-0.28, -0.1, 0.54, 0.1], [0.4, -0.22, 0.5, 0.12], [0, 0.7, 0.28, 0.08]].map(([x, y, z, r]) => [E("#ffe7a0", x, y, z, r, 1, 1, { e: 0.55 }), E(NEGRO, x * 1.05, y, z + r * 0.8, r * 0.5, 1, 0.5)]), ao(7, (i, a) => E(S, Math.cos(a * 1.7) * 0.56, Math.sin(a * 2.3) * 0.5, Math.sin(a) * 0.4, 0.14, 0.7, 1)));
      ao(7, (i, a) => b.tent(c, Math.cos(a) * 0.36, -0.44, Math.sin(a) * 0.34, [Math.sin(a) * 140, 0, -Math.cos(a) * 140], { raio: 0.14, n: 5, passo: 0.28, cor: P, dobra: [-Math.sin(a) * 6, 0, Math.cos(a) * 6], m: 18, ritmo: 1.9, atraso: i * 1.1, golpe: i > 0 && i < 4 ? -16 : 0 })); return b;
    },
    massa() {
      const b = new Bicho(2.5, { passo: 1, desliza: true }), c = b.osso(0, 0, 0, 0, 0, 0, 0, { incha: [0.045, 1.5], gx: 9 }); b.poe(c, E(P, 0, 0.18, 0, 1.02, 0.42, 1), E(P, 0, 0.55, -0.06, 0.82, 0.86, 1, k(1.05)), E(P, -0.5, 0.4, 0.3, 0.45, 1, 1, k(1.15)), E(P, 0.54, 0.44, 0.22, 0.42, 1, 1, k(0.95)), E(P, 0.1, 1, -0.16, 0.5, 0.9, 1, k(1.12)), ao(11, (i, a) => E(P, Math.cos(a) * 0.95, 0.1, Math.sin(a) * 0.95, 0.24 + (i % 3) * 0.05, 0.6, 1, k(0.9))));
      b.poe(c, [[0.06, 1.12, 0.3, 0.19], [-0.46, 0.84, 0.44, 0.13], [0.5, 0.88, 0.42, 0.14], [-0.72, 0.46, 0.56, 0.1], [0.8, 0.5, 0.46, 0.1], [-0.2, 1.36, 0.08, 0.1], [0.42, 1.28, 0.02, 0.09], [-0.86, 0.3, 0.2, 0.09], [0.3, 0.3, 0.98, 0.08], [-0.34, 0.24, 0.98, 0.09]].map(([x, y, z, r]) => [E(S, x, y, z, r, 1, 1, { e: 0.75 }), E(NEGRO, x * 1.05, y, z + r * 0.82, r * 0.48, 1.5, 0.5)]), E(BOCA, 0, 0.58, 0.7, 0.38, 0.62, 0.5), dentes(6, 0.27, 0.72, 0.9, 0.055, 0.2, true), dentes(5, 0.24, 0.42, 0.9, 0.055, 0.18));
      for (const [x, z, a, i] of [[-0.62, -0.1, 24, 0], [0.62, -0.2, -24, 1], [0.05, -0.42, 2, 2], [-0.35, -0.55, 12, 3]]) b.tent(c, x, 0.7, z, [i === 2 ? -4 : 8, 0, a], { raio: 0.17, n: 6, passo: 0.27, cor: P, dobra: [6, 0, -a * 0.35], m: 13, ritmo: 1.4, atraso: i * 1.7, golpe: 17, ventosa: i < 2 ? S : null }); return b;
    },
    luz() {
      const b = new Bicho(2.5, { passo: 1, voa: 0.4, luz: 4.5 }), c = b.osso(0, 0, 1.25, 0, 0, 0, 0, { sobe: [0.12, 1.2] }), br = (v) => ({ e: v }); b.poe(c, E(S, 0, 0, 0, 0.24, 1, 1, br(1.8)));
      for (const [r, g, x, z, ve] of [[0.82, 0.035, 70, 20, 0.7], [0.66, 0.05, 20, 65, -1], [0.5, 0.04, 100, -30, 1.3], [0.94, 0.022, 40, -50, -0.5]]) { const o = b.osso(c, 0, 0, 0, x, 0, z, { gira: ve }); b.poe(o, A(r > 0.6 && r < 0.9 ? P : S, 0, 0, 0, r, g, { arco: 290, e: 1.1 }), E("#ffffff", r, 0, 0, g * 2.6, 1, 1, br(1.8))); }
      ao(9, (i, a) => { const o = b.osso(c, 0, 0, 0, i * 37, i * 71, 0, { gira: 0.4 + (i % 4) * 0.25 }); b.poe(o, E(i % 2 ? S : P, 0.6 + (i % 3) * 0.22, 0, 0, 0.055, 1, 1, br(1.8))); }); return b;
    },
    fantasma() {
      const b = new Bicho(2.5, { passo: 1, voa: 0.3, vulto: true }), c = b.osso(0, 0, 1.2, 0, 0, 0, 0, { sobe: [0.1, 1.3], x: [4, 0.9, 0], gx: 24 }), q = { e: 0.16 }; b.poe(c, E(P, 0, 0.72, 0, 0.44, 1.06, 1, q), Ci(P, 0, 0.1, 0, 0.56, 1.3, { r2: 0.42, n: 14, e: 0.16 }), dois((l) => [E("#12202c", l * 0.16, 0.8, 0.37, 0.1, 1.5, 0.6), E(S, l * 0.16, 0.8, 0.42, 0.045, 1.2, 0.6, { e: 2 })]), E("#12202c", 0, 0.5, 0.39, 0.1, 1.7, 0.5));
      ao(9, (i, a) => b.tent(c, Math.cos(a) * 0.42, -0.46, Math.sin(a) * 0.42, [Math.sin(a) * 172, 0, -Math.cos(a) * 172], { raio: 0.2, n: 3, passo: 0.24, cor: P, m: 14, ritmo: 1.8, atraso: i * 0.9, ponta: 0.1 }));
      for (const l of LADOS) b.tent(c, l * 0.4, 0.34, 0.1, [56, 0, l * -50], { raio: 0.15, n: 4, passo: 0.24, cor: P, dobra: [-6, 0, 0], m: 9, ritmo: 1.5, atraso: l, golpe: 16, ponta: 0.4 }); return b;
    },
    cone() {
      const b = new Bicho(3.1, { passo: 1, desliza: true }), c = b.osso(0, 0, 0, 0, 0, 0, 0, { z: [2, 0.9, 0], gx: 10 }); b.poe(c, Ci(P, 0, 0.85, 0, 0.86, 1.7, { r2: 0.3, n: 14 }), E(P, 0, 0.06, 0, 0.9, 0.22, 1, k(0.85)), E(P, 0, 1.7, 0, 0.31), ao(5, (i) => A(P, 0, 0.24 + i * 0.3, 0, 0.8 - i * 0.1, 0.045, { rx: 90, k: 0.78 })));
      const g = b.tent(c, 0, 1.72, 0.02, [4, 0, 0], { raio: 0.14, n: 4, passo: 0.24, cor: P, dobra: [3, 0, 0], m: 7, ritmo: 1, ponta: 0.7 }); b.poe(g, E(P, 0, 0.42, 0.02, 0.27, 0.95, 1, k(1.1)), [[-0.13, 0.48], [0.13, 0.48], [0, 0.34]].map(([x, y]) => [E("#ffe7a0", x, y, 0.24, 0.085, 1, 0.8, { e: 0.6 }), E(NEGRO, x, y, 0.31, 0.04, 1, 0.5)]), ao(4, (i) => Ci(P, (i - 1.5) * 0.11, 0.8, -0.02, 0.022, 0.34, { k: 0.7 })), ao(5, (i) => Ci(S, (i - 2) * 0.08, 0.06, 0.2, 0.02, 0.28)));
      for (const l of LADOS) { const m = b.tent(c, l * 0.22, 1.56, 0.06, [26, 0, l * -66], { raio: 0.11, n: 5, passo: 0.28, cor: P, dobra: [7, 0, l * -13], m: 8, ritmo: 1.2, atraso: l, golpe: -9, ponta: 0.75 }); b.poe(m, E(S, 0, 0.34, 0, 0.13), dois((i) => [Ci(S, i * 0.11, 0.48, 0, 0.07, 0.26, { rz: i * -34 }), K(S, i * 0.14, 0.68, 0, 0.07, 0.3, { rz: i * 16 })])); }
      const t = b.tent(c, 0.1, 1.68, -0.1, [-16, 0, -26], { raio: 0.09, n: 5, passo: 0.25, cor: P, m: 10, ritmo: 1.3, atraso: 2, ponta: 0.8 }); b.poe(t, ao(4, (i, a) => K("#b5452f", Math.cos(a) * 0.09, 0.4, Math.sin(a) * 0.09, 0.1, 0.3, { rx: 180 + Math.sin(a) * 26, rz: Math.cos(a) * 26 }))); return b;
    },
    estrela() {
      const b = new Bicho(3, { passo: 1, voa: 0.08 }), c = b.osso(0, 0, 1.2, 0, 0, 0, 0, { sobe: [0.05, 1.2], y: [6, 0.6, 0], gx: 14 }); b.poe(c, E(P, 0, 0, 0, 0.44, 1.75, 1), ao(5, (i, a) => B(P, Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4, 0.09, 1.1, 0.09, { ry: -a * 57.3, k: 0.75 })));
      ao(5, (i, a) => { b.tent(c, Math.cos(a) * 0.3, -0.56, Math.sin(a) * 0.3, [Math.sin(a) * 128, 0, -Math.cos(a) * 128], { raio: 0.12, n: 3, passo: 0.3, cor: P, dobra: [Math.sin(a) * 18, 0, -Math.cos(a) * 18], m: 6, ritmo: 1.1, atraso: i, ponta: 0.5 }); if (i % 2 === 0) b.tent(c, Math.cos(a + 0.6) * 0.42, 0.1, Math.sin(a + 0.6) * 0.42, [Math.sin(a + 0.6) * 76, 0, -Math.cos(a + 0.6) * 76], { raio: 0.07, n: 4, passo: 0.24, cor: P, dobra: [-9, 0, 0], m: 14, ritmo: 1.6, atraso: i * 2, golpe: 12 }); });
      const g = b.osso(c, 0, 0.94, 0, -12, 0, 0, { z: [9, 0.9, 0], gx: 20 }); b.poe(g, E(S, 0, 0.12, 0, 0.26, 0.8, 1, k(1.1)), ao(5, (i, a) => [K(S, Math.sin(a) * 0.38, 0.14 + Math.cos(a) * 0.38, 0.02, 0.17, 0.56, { rz: -a * 57.3, n: 5 }), E("#ff4030", Math.sin(a) * 0.66, 0.14 + Math.cos(a) * 0.66, 0.03, 0.085, 1, 1, { e: 1 })])); b.asas(c, 0.3, 0.3, -0.24, 1.35, S, S, { bate: 12, ritmo: 2 }); return b;
    },
    fungo() {
      const b = new Bicho(2.7, { passo: 1, voa: 0.12 }), c = b.osso(0, 0, 1.15, 0, 14, 0, 0, { sobe: [0.06, 2], gx: 20 }); b.poe(c, ao(4, (i) => E(P, 0, 0.42 - i * 0.3, -i * 0.03, 0.4 - i * 0.05, 0.62, 0.95, k(i % 2 ? 0.88 : 1.08))), ao(3, (i) => B(P, 0, 0.3 - i * 0.28, 0.34 - i * 0.03, 0.4, 0.05, 0.1, k(0.7))));
      const g = b.osso(c, 0, 0.82, 0.08, -10, 0, 0, { y: [7, 0.9, 0], z: [5, 1.2, 0] }); b.poe(g, E(P, 0, 0.06, 0, 0.38, 0.92, 1, k(1.1)), ao(4, (i) => A(P, 0, -0.1 + i * 0.13, 0.02, 0.33 - Math.abs(i - 1.3) * 0.04, 0.05, { rx: 84, k: 0.78 }))); ao(6, (i, a) => { const o = b.tent(g, Math.sin(a) * 0.2, 0.3, Math.cos(a) * 0.18, [Math.cos(a) * 30, 0, -Math.sin(a) * 30], { raio: 0.03, n: 2, passo: 0.22, cor: P, m: 12, ritmo: 2.4, atraso: i, ponta: 0.8 }); b.poe(o, E("#ffe08a", 0, 0.24, 0, 0.065, 1, 1, { e: 1.5 })); });
      for (const [y, g1, t] of [[0.42, -34, 1], [0.02, -12, 0.78]]) for (const l of LADOS) { const o = b.tent(c, l * 0.32, y, 0.1, [44, 0, l * -74], { raio: 0.1, n: 3, passo: 0.3 * t, cor: P, dobra: [4, 0, l * 26], m: 7, ritmo: 1.5, atraso: l + y, golpe: g1, ponta: 0.85 }); b.poe(o, E(P, 0, 0.36 * t, 0, 0.17 * t, 1.1, 0.8, k(1.1)), dois((i) => K(P, i * 0.11 * t, 0.62 * t, 0, 0.1 * t, 0.42 * t, { rz: i * 10, n: 5, k: i > 0 ? 1.1 : 0.85 }))); }
      for (const z of [0.1, -0.14]) for (const l of LADOS) { const q = b.osso(c, l * 0.18, -0.5, z, -14, 0, 0, { ax: 30, at: l * z > 0 ? 0 : 3.14 }); b.poe(q, Ci(P, l * 0.16, -0.14, 0, 0.07, 0.46, { rz: l * 48 }), K(P, l * 0.33, -0.42, 0.02, 0.075, 0.44, { rx: 180, rz: l * 6, k: 0.85 })); }
      b.asas(c, 0.24, 0.4, -0.28, 1.35, S, S, { bate: 22, ritmo: 5 }); return b;
    },
    fera() {
      const b = new Bicho(3, { passo: 0.8 }), c = b.osso(0, 0, 1.2, 0, 8, 0, 0, { sobe: [0.03, 1.5], gx: 12 }); b.poe(c, E(P, 0, -0.1, 0, 0.64, 0.95, 0.86), E(P, 0, 0.5, 0, 0.72, 0.8, 0.82, k(1.06)), E(P, 0, -0.05, 0.3, 0.44, 1, 0.72, k(1.25)), ao(9, (i, a) => K(P, Math.sin(a) * 0.56, 0.72, -0.2 + Math.cos(a) * 0.3, 0.16, 0.4, { rz: Math.sin(a) * -60, rx: -30, n: 4, k: 0.82 })));
      const g = b.osso(c, 0, 0.94, 0.3, -6, 0, 0, { y: [6, 0.8, 0], x: [3, 1.5, 0], gx: -14 }); b.poe(g, E(P, 0, 0.26, -0.02, 0.48, 0.98, 0.95, k(1.1)), B(P, 0, 0.5, 0.36, 0.7, 0.14, 0.2, { rx: 10, k: 0.8 }), olhos("#ff9a2a", 0.18, 0.38, 0.38, 0.085, 1.2), E(BOCA, 0, 0.05, 0.34, 0.31, 0.72, 0.52), dentes(6, 0.22, 0.2, 0.5, 0.05, 0.18, true), dentes(5, 0.2, -0.1, 0.5, 0.05, 0.18), E(P, 0, -0.2, 0.3, 0.3, 0.36, 0.8));
      for (const l of LADOS) { const o = b.osso(c, l * 0.66, 0.6, 0.06, -10, 0, l * 16, { x: [4, 1.5, l], ax: 26, at: l > 0 ? 0 : 3.14, gx: -105 }), q = b.osso(o, l * 0.05, -0.62, 0, -22, 0, l * -10, { x: [4, 1.5, l + 1], gx: -24 }); b.poe(o, E(P, 0, 0, 0, 0.29), Ci(P, 0, -0.32, 0, 0.17, 0.66, { r2: 0.23 })); b.poe(q, E(P, 0, 0, 0, 0.19), Ci(P, 0, -0.28, 0, 0.2, 0.56, { r2: 0.17 }), E(S, 0, -0.62, 0.04, 0.24, 0.9, 1), ao(4, (i) => K(OSSO, (i - 1.5) * 0.11, -0.84, 0.13, 0.05, 0.3, { rx: 162, n: 4 })));
        const e = b.osso(c, l * 0.34, -0.48, 0, -8, 0, 0, { ax: 28, at: l > 0 ? 3.14 : 0 }); b.poe(e, Ci(P, 0, -0.28, 0, 0.21, 0.66, { r2: 0.28 }), E(S, 0, -0.62, 0.1, 0.24, 0.46, 1.4), ao(3, (i) => K(OSSO, (i - 1) * 0.13, -0.66, 0.42, 0.045, 0.16, { rx: 90, n: 4 }))); } return b;
    },
    alado() {
      const b = new Bicho(3, { passo: 1, voa: 0.25 }), c = b.osso(0, 0, 1.25, 0, 6, 0, 0, { sobe: [0.09, 1.6], gx: 18 }); b.poe(c, E(P, 0, 0.32, 0, 0.36, 1, 0.78, k(1.1)), E(P, 0, -0.08, 0, 0.25, 1.35, 0.85), E(P, 0, -0.42, 0, 0.27, 0.7, 0.9), ao(3, (i) => A(P, 0, 0.16 - i * 0.14, 0.02, 0.24, 0.035, { rx: 84, k: 1.5 })));
      const g = b.osso(c, 0, 0.72, 0.06, 0, 0, 0, { y: [12, 0.6, 0], z: [5, 0.9, 0] }); b.poe(g, E(P, 0, 0.24, 0, 0.3, 1.25, 0.95, k(1.15)), E(P, 0, 0.24, 0.16, 0.22, 1.35, 0.7, { k: 0.55, br: 1 }), dois((l) => [K(P, l * 0.26, 0.66, -0.06, 0.13, 0.52, { rz: l * -26, n: 4 }), K(S, l * 0.34, 0.82, -0.1, 0.07, 0.3, { rz: l * -8, rx: -14, n: 4 })]));
      for (const l of LADOS) { const o = b.osso(c, l * 0.36, 0.42, 0.04, 10, 0, l * 30, { x: [6, 1.6, l], ax: 16, at: l, gx: -95 }), q = b.osso(o, 0, -0.5, 0, -46, 0, 0, { x: [5, 1.6, l], gx: 20 }), e = b.osso(c, l * 0.16, -0.5, 0, 16, 0, l * 6, { x: [5, 1.2, l], ax: 22, at: l > 0 ? 0 : 3.14 }); b.poe(o, E(P, 0, 0, 0, 0.13), Ci(P, 0, -0.26, 0, 0.08, 0.52, { r2: 0.11 })); b.poe(q, Ci(P, 0, -0.22, 0, 0.065, 0.46, { r2: 0.085 }), ao(4, (i) => K(P, (i - 1.5) * 0.06, -0.56, 0, 0.032, 0.34, { rx: 180, rz: (i - 1.5) * 10, k: 1.4 }))); b.poe(e, Ci(P, 0, -0.28, 0, 0.085, 0.58, { r2: 0.14 }), Ci(P, 0, -0.66, -0.06, 0.06, 0.36, { rx: 18 }), ao(3, (i) => K(P, (i - 1) * 0.07, -0.84, 0.06, 0.035, 0.24, { rx: 120, rz: (i - 1) * 12, k: 1.4 }))); }
      const r = b.tent(c, 0, -0.5, -0.18, [-128, 0, 0], { raio: 0.08, n: 7, passo: 0.25, cor: P, dobra: [14, 0, 5], m: 11, ritmo: 1.5, ponta: 0.5 }); b.poe(r, K(S, 0, 0.36, 0, 0.13, 0.32, { n: 4 })); b.asas(c, 0.22, 0.46, -0.24, 1.9, S, S, { bate: 15, ritmo: 2.4 }); return b;
    },
  };

  // ---------- os que usam o corpo de gente ----------
  // cabeca fica no osso da cabeça (pescoço no zero, rosto em z 0.48, topo em y 1); mao nas duas mãos; peito nas costas e no tronco.
  const garras = (cor) => (l) => [E(cor, 0, 0, 0, 0.17, 1, 1), ao(4, (i) => K(OSSO, (i - 1.5) * 0.08, 0.02, 0.24, 0.035, 0.28, { rx: 90, n: 4 }))];
  const focinho = (cor, sobe = 0) => [B(cor, 0, 0.24 + sobe, 0.6, 0.34, 0.24, 0.42, k(1.1)), B(cor, 0, 0.07 + sobe, 0.55, 0.28, 0.08, 0.34, { rx: 10, k: 0.8 }), E(NEGRO, 0, 0.36 + sobe, 0.8, 0.085, 0.8, 0.8), dentes(4, 0.11, 0.12 + sobe, 0.78, 0.03, 0.12, true)];
  const PARECIDOS = {
    peixe: { corpo: "ladino", pele: P, c1: [0.8, 0], c2: [1, 1], golpe: "soco", cabeca: () => [E(P, 0, 0.42, 0, 0.55, 0.86, 1), E(P, 0, 0.2, 0.22, 0.44, 0.5, 0.9, k(1.2)), B(BOCA, 0, 0.18, 0.56, 0.56, 0.05, 0.1), dois((l) => [E("#fff0b0", l * 0.36, 0.64, 0.3, 0.19, 1, 1, { e: 0.35 }), E(NEGRO, l * 0.41, 0.64, 0.45, 0.095, 1.1, 0.6), ao(3, (i) => K(P, l * 0.64, 0.5 - i * 0.2, -0.06, 0.1, 0.48, { rz: l * (-60 - i * 24), n: 4, k: 0.8 }))]), ao(4, (i) => K(P, 0, 0.98 - i * 0.1, 0.12 - i * 0.22, 0.13, 0.48 - i * 0.05, { rx: -18 - i * 20, n: 4, k: 0.75 }))], mao: garras(P), peito: () => ao(4, (i) => K(P, 0, 0.3 - i * 0.24, -0.4, 0.12, 0.4, { rx: -70, n: 4, k: 0.75 })) },
    carnical: { corpo: "barbaro", pele: P, c1: [0.9, 0], c2: [1, 1], golpe: "corta", cabeca: () => [E(P, 0, 0.42, 0, 0.48, 0.94, 1), focinho(P), olhos("#ffe04a", 0.19, 0.5, 0.42, 0.075, 1.3), B(P, 0, 0.62, 0.38, 0.66, 0.1, 0.16, { rx: 14, k: 0.75 }), dois((l) => K(P, l * 0.46, 0.9, -0.06, 0.15, 0.62, { rz: l * -34, n: 4, k: 0.9 }))], mao: garras(P) },
    serpente: { corpo: "mago", pele: P, c1: [1, 1], c2: [1, "#d9ac3a"], golpe: "magia", cabeca: () => [E(P, 0, 0.36, -0.06, 0.62, 1.05, 0.5, k(0.85)), E(P, 0, 0.46, 0.1, 0.46, 0.86, 1.1, k(1.08)), olhos("#ffdd3a", 0.24, 0.58, 0.47, 0.095, 1), B("#c4203a", 0, 0.2, 0.74, 0.05, 0.02, 0.4), dois((l) => [E("#d9ac3a", l * 0.42, 0.24, 0.16, 0.1, 1.9, 0.4), K(OSSO, l * 0.12, 0.14, 0.52, 0.035, 0.18, { rx: 180, n: 4 })])], mao: garras(P) },
    mumia: { corpo: "ladino", pele: P, c1: [1, 0], c2: [0.8, 0], couro: [0.75, 0], golpe: "soco", anda: "solto", cabeca: () => [E(P, 0, 0.44, 0, 0.5, 0.95, 0.96), ao(6, (i) => A(P, 0, 0.1 + i * 0.145, 0, [0.4, 0.48, 0.5, 0.5, 0.46, 0.34][i], 0.06, { rx: 90 + (i % 2 ? 9 : -8), ry: i * 7, k: i % 2 ? 0.85 : 1.12 })), B(NEGRO, 0, 0.47, 0.41, 0.66, 0.16, 0.2), dois((l) => E("#ffb02e", l * 0.18, 0.47, 0.5, 0.07, 1, 0.7, { e: 2 })), B(P, 0.42, -0.05, -0.1, 0.1, 0.7, 0.03, { rz: 12 })], peito: () => ao(4, (i) => A(P, 0, 0.3 - i * 0.24, 0, 0.44, 0.06, { rx: 90 + (i % 2 ? 13 : -11), k: i % 2 ? 0.82 : 1.15 })) },
    lobisomem: { corpo: "barbaro", pele: P, c1: [0.8, 0], c2: [1, "#3d4f7d"], golpe: "corta", tam: 1.14, cabeca: () => [E(P, 0, 0.42, 0, 0.5, 0.94, 1), focinho(P), olhos("#ffc62e", 0.19, 0.52, 0.44, 0.075, 1.5), dois((l) => [K(P, l * 0.32, 1, 0, 0.17, 0.5, { rz: l * -14, n: 4, k: 0.9 }), K("#a8605a", l * 0.31, 0.97, 0.08, 0.1, 0.34, { rz: l * -14, n: 4 }), ao(3, (i) => K(P, l * 0.5, 0.44 - i * 0.2, -0.02, 0.14, 0.4, { rz: l * (-110 - i * 18), n: 4, k: 0.8 }))])], mao: garras(P), peito: () => [...ao(6, (i, a) => K(P, Math.sin(a) * 0.36, 0.4, Math.cos(a) * 0.3, 0.17, 0.4, { rz: Math.sin(a) * -70, rx: Math.cos(a) * 60, n: 4, k: 0.85 })), ...raiz.Pecas3D.cadeia(P, [[-0.5, -0.3], [-0.66, -0.52], [-0.62, -0.8], [-0.4, -1.02], [-0.12, -1.08]], 0.15, 0.06)] },
    cthulhu: { corpo: "barbaro", pele: P, c1: [0.85, 0], c2: [1, 1], golpe: "ergue", tam: 1.3, cabeca: () => [E(P, 0, 0.56, -0.04, 0.58, 1.12, 1.02), E(P, 0, 0.94, -0.14, 0.44, 0.8, 1.1, k(0.9)), olhos("#ffb52e", 0.27, 0.56, 0.42, 0.1, 1.8), B(P, 0, 0.72, 0.42, 0.76, 0.11, 0.2, { rx: 14, k: 0.7 }), E(P, 0, 0.3, 0.36, 0.36, 0.62, 0.62, k(1.05)), ao(9, (i) => { const u = (i - 4) / 4, t = [0.5, 0.85, 0.62, 1, 0.78, 1.05, 0.6, 0.9, 0.5][i], z = 0.56 - u * u * 0.16 + (i % 2) * 0.05, q = k(i % 2 ? 0.82 : 1.15); return [Ci(P, u * 0.3, 0.14, z, 0.07, 0.3, { r2: 0.085, rx: -12, rz: u * 16, n: 8, ...q }), E(P, u * 0.345, 0, z + 0.03, 0.072, 1, 1, q), Ci(P, u * 0.4, -0.15 * t, z + 0.05, 0.045, 0.32 * t, { r2: 0.068, rx: 4, rz: u * 20, n: 8, ...q }), E(P, u * 0.45, -0.3 * t, z + 0.05, 0.047, 1, 1, q), Ci(P, u * 0.5, -0.43 * t, z + 0.1, 0.014, 0.3 * t, { r2: 0.044, rx: -30, rz: u * 12, n: 8, ...q })]; })], mao: garras(P),
      peito: () => dois((l) => [Ci(S, l * 0.62, 0.62, -0.48, 0.07, 1.1, { rz: l * -52 }), Ci(S, l * 1.34, 0.72, -0.55, 0.05, 0.9, { rz: l * -108 }), ...[0, 1, 2, 3].map((i) => [B(S, l * (0.5 + i * 0.31), 0.24 + [0, 0.12, 0.12, 0][i], -0.5 - i * 0.02, 0.32, [1, 1.15, 1, 0.66][i], 0.04, { rz: l * i * 5, k: i % 2 ? 1.15 : 0.85 }), K(S, l * (0.52 + i * 0.32), [-0.4, -0.36, -0.28, -0.14][i], -0.5 - i * 0.02, 0.16, 0.34, { rx: 180, n: 4, k: 0.9 })])]) },
  };
  raiz.Bichos3D = { FEITOS, PARECIDOS, Bicho, junta };
})(typeof window === "undefined" ? globalThis : window);
