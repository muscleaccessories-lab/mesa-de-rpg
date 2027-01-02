/* A mesa em 3D: cenário, câmera, luz, névoa, personagens que andam e lutam. O Mapa (js/mapa.js) cuida dos toques e das plaquinhas por cima. */
(function (raiz) {
  "use strict";
  const T = raiz.THREE, M3 = raiz.Motor3D, G = Math.PI / 180, { uni } = M3, FOV = 30;
  const PARADO = raiz.matchMedia("(prefers-reduced-motion: reduce)");
  // Céu de cada hora: cor e força do sol ou da lua, luz que vem de cima e do chão, e quanto valem as tochas.
  const HORAS = {
    dia: { sol: "#fff1d6", f: 3.1, ceu: "#cfe0ee", solo: "#7d6a52", a: 1.25, tocha: 0.35, pos: [-7, 15, 6], cheio: 0.05, fora: "#17110c", nevoa: "#16131b" },
    tarde: { sol: "#ffb070", f: 2.9, ceu: "#a08fb4", solo: "#5a4030", a: 0.85, tocha: 0.8, pos: [-13, 8.5, 5], cheio: 0.16, fora: "#150c0a", nevoa: "#150f16" },
    noite: { sol: "#8fb0ec", f: 1.25, ceu: "#55699a", solo: "#3a3040", a: 1.35, tocha: 1.25, pos: [8, 14, 7], cheio: 0.26, fora: "#07080d", nevoa: "#0b0d15" },
    escuro: { sol: "#8fa6dc", f: 0.75, ceu: "#56618a", solo: "#3d3236", a: 1.4, tocha: 1.35, pos: [7, 15, 5], cheio: 0.3, fora: "#050508", nevoa: "#08080d" },
  };
  const macio = (k) => k * k * (3 - 2 * k), perto = (a, b) => { let d = (b - a) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; };
  const VERT = (muda) => `uniform float uTempo, uPx; attribute vec4 dado; attribute vec3 tinta; varying vec3 vTinta; varying float vA; varying vec3 vP; void main(){ vec3 p = position; float a = 1.; ${muda} vec4 mv = modelViewMatrix * vec4(p, 1.); vP = p; vTinta = tinta; vA = a; gl_Position = projectionMatrix * mv; }`;

  class Cena3D {
    constructor(mapa, tela) {
      this.mapa = mapa; this.c = tela;
      this.r = new T.WebGLRenderer({ canvas: tela, antialias: true, powerPreference: "high-performance", stencil: false });
      this.r.toneMapping = T.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.12; this.r.shadowMap.enabled = true; this.r.shadowMap.type = T.PCFShadowMap;
      this.cena = new T.Scene(); this.cam = new T.PerspectiveCamera(FOV, 1, 0.5, 260); this.cena.background = uni.uFora.value;
      this.alvo = { x: 15, y: 15, dist: 24, giro: 0, incl: 47 * G }; this.vai = { ...this.alvo }; this.qual = 1; this.lento = 0; this.seres = new Map(); this.mortos = []; this.texturas = new Map(); this.numeros = []; this.fotos = new Map();
      this.sol = new T.DirectionalLight("#fff", 1); this.sol.castShadow = true; this.sol.shadow.mapSize.set(1536, 1536); this.sol.shadow.bias = -0.0006; this.sol.shadow.normalBias = 0.03; this.sol.shadow.radius = 2.2; this.ceu = new T.HemisphereLight("#fff", "#444", 1); this.cena.add(this.sol, this.sol.target, this.ceu);
      this.matCena = M3.ensinar(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 }), { some: true, textura: true }); this.matMovel = M3.ensinar(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.66 }), { some: true }); this.matGente = M3.ensinar(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 }), { gente: true }); this.matVulto = M3.ensinar(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 }), { gente: true, vulto: true }); this.matBase = M3.ensinar(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.25 }), { gente: true });
      this.grupo = new T.Group(); this.cena.add(this.grupo); this.pecas = new T.Group(); this.cena.add(this.pecas);
      const im = new Image(), t = new T.Texture(im); t.wrapS = t.wrapT = T.RepeatWrapping; t.generateMipmaps = true; im.onload = () => { t.needsUpdate = true; }; im.src = "arte/t-pedra.webp"; uni.uDetalhe.value = t;
      this.molduraDaVez(); this.po(); this.vinheta();
      this.visivel = true; this.vigia = new IntersectionObserver((l) => { this.visivel = l[l.length - 1].isIntersecting; if (this.visivel) this.acordar(); }); this.vigia.observe(tela);
      this.voltou = () => { if (!document.hidden) this.acordar(); }; document.addEventListener("visibilitychange", this.voltou);
      tela.addEventListener("webglcontextlost", (e) => { e.preventDefault(); this.caiu = true; if (!this.morta && this.mapa.v3 === this) this.mapa.sem3D(); });
    }
    async preparar() { const v = raiz.Motor3D.versao || ""; [this.pac] = await Promise.all([M3.abrir("arte/3d/cenario.mesa" + v), M3.trazerGente("arte/3d/gente.mesa" + v)]); }

    // ---------- tamanho e câmera ----------
    medir(w, h) { if (!w || !h) return; this.w = w; this.h = h; this.r.setPixelRatio(Math.min(raiz.devicePixelRatio || 1, 2) * this.qual); this.r.setSize(w, h, false); this.cam.aspect = w / h; const barra = w < 700 ? 66 : 0; this.util = (w - barra) / h; if (barra) this.cam.setViewOffset(w, h, -barra / 2, 0, w, h); else this.cam.clearViewOffset(); this.enxergar(); if (this.faltaChegar) this.chegar(); else if (this.mapa.m) { this.limitar(); this.limitar(this.alvo); } uni.uTam && (this.px = this.r.getPixelRatio()); if (this.lugar && this.pronta && !this.caiu) { this.mirar(); this.r.render(this.cena, this.cam); } this.acordar(); } // desenha já: mudar o tamanho apaga a tela, e ela piscaria
    enxergar() { const m = this.mapa.m; this.cam.far = m ? this.longe + Math.hypot(m.cols, m.lins) + 20 : 260; this.cam.updateProjectionMatrix(); }
    get longe() { const m = this.mapa.m, a = Math.min(1, this.util || this.cam.aspect); return Math.max(8, (Math.max(m.cols, m.lins) * 0.56 + 1.5) / Math.tan(FOV / 2 * G) / a); }
    limitar(v = this.vai) { const m = this.mapa.m; if (!m) return; for (const [k, d] of [["x", m.cols / 2], ["y", m.lins / 2], ["dist", 24], ["giro", 0], ["incl", 0.82]]) if (!Number.isFinite(v[k])) v[k] = d; v.x = Math.min(m.cols, Math.max(0, v.x)); v.y = Math.min(m.lins, Math.max(0, v.y)); v.dist = Math.min(this.longe, Math.max(5.5, v.dist)); v.incl = Math.min(89.5 * G, Math.max(24 * G, v.incl)); }
    mirar() { const a = this.alvo, d = a.dist, h = Math.cos(a.incl) * d; this.cam.position.set(a.x + Math.sin(a.giro) * h, Math.sin(a.incl) * d + 0.5, a.y + Math.cos(a.giro) * h); this.cam.up.set(0, 1, 0); if (a.incl > 88 * G) this.cam.up.set(-Math.sin(a.giro), 0, -Math.cos(a.giro)); this.cam.lookAt(a.x, 0.5, a.y); this.cam.updateMatrixWorld(); uni.uOlho.value.copy(this.cam.position); }
    casa(px, py, alto = 0) { const o = this.cam.position, v = new T.Vector3(px / this.w * 2 - 1, 1 - py / this.h * 2, 0.5).unproject(this.cam).sub(o); if (v.y > -0.02) v.y = -0.02; const t = (alto - o.y) / v.y; return [o.x + v.x * t, o.z + v.z * t]; }
    tela(x, y, alto = 0) { const v = new T.Vector3(x, alto, y).project(this.cam); return [(v.x + 1) / 2 * this.w, (1 - v.y) / 2 * this.h, v.z < 1]; }
    // Leva a câmera sem susto: ela desliza até o lugar novo. `ja` pula direto.
    ir(v, ja) { Object.assign(this.vai, v); this.limitar(); if (ja || PARADO.matches) Object.assign(this.alvo, this.vai); this.rapido = performance.now() + 600; this.acordar(); }
    segurar() { Object.assign(this.vai, this.alvo); this.mexeu = performance.now(); }
    puxar(de, px, py) { const q = this.casa(px, py); this.ir({ x: this.alvo.x + de[0] - q[0], y: this.alvo.y + de[1] - q[1] }, true); this.mirar(); this.mexeu = performance.now(); }
    aproximar(f, px, py) { const a = this.casa(px, py); this.ir({ dist: this.alvo.dist / f }, true); this.mirar(); this.puxar(a, px, py); }
    girar(g, px, py) { const a = this.casa(px, py); this.ir({ giro: this.alvo.giro - g }, true); this.mirar(); this.puxar(a, px, py); }
    chegar() {
      if (!this.w || !this.h) { this.faltaChegar = true; return; } this.faltaChegar = false; const m = this.mapa.m, info = this.mapa.info || {}, de = (p) => [p.x + p.tam / 2, p.y + p.tam / 2]; const aqui = raiz.Cenarios.montar(raiz.Cenarios.de(m, raiz.Temas.id), m.cols, m.lins).olha; let [x, y] = aqui || [m.cols / 2, m.lins / 2]; const l = m.pecas.filter((p) => p.dono && p.dono === info.quem), g = l.length ? l : m.pecas;
      if (g.length) { const q = g.map(de), cx = q.reduce((s, p) => s + p[0], 0) / q.length, cy = q.reduce((s, p) => s + p[1], 0) / q.length; [x, y] = q.reduce((a, b) => (Math.hypot(b[0] - cx, b[1] - cy) < Math.hypot(a[0] - cx, a[1] - cy) ? b : a)); }
      const ver = Math.min(13, Math.max(8.5, this.w / 46)); this.ir({ x, y, giro: 0, incl: 47 * G, dist: ver / 2 / Math.tan(FOV / 2 * G) / Math.min(1, this.cam.aspect) }, true); this.vai.giro = 0;
      if (!PARADO.matches) { this.alvo.dist *= 1.5; this.alvo.incl = 66 * G; this.alvo.giro = 0.35; }
    }
    encaixar() { const m = this.mapa.m; this.ir({ x: m.cols / 2, y: m.lins / 2, dist: this.longe, giro: Math.round(this.vai.giro / (Math.PI / 2)) * (Math.PI / 2), incl: Math.max(this.vai.incl, 60 * G) }); }
    focar(p) { this.ir({ x: p.x + p.tam / 2, y: p.y + p.tam / 2, dist: Math.min(this.vai.dist, Math.max(13, 15 / Math.min(1, this.cam.aspect))) }); }
    virar() { this.segurar(); this.ir({ giro: Math.round((this.vai.giro - Math.PI / 4) / (Math.PI / 4)) * (Math.PI / 4) }); }
    deCima() { return this.vai.incl > 75 * G; }
    inclinar() { this.segurar(); this.ir(this.deCima() ? { incl: 47 * G } : { incl: 89.5 * G }); }

    // ---------- cenário ----------
    dados() {
      const m = this.mapa.m, lugar = raiz.Cenarios.de(m, raiz.Temas.id), hora = raiz.Cenarios.LUZES.includes(m.luz) && m.luz || raiz.Cenarios.montar(lugar, m.cols, m.lins).luz;
      const ch = [lugar, m.cols, m.lins].join(); if (ch !== this.chLugar) { this.enxergar(); const primeira = !this.chLugar; this.chLugar = ch; this.construir(raiz.Cenarios.montar(lugar, m.cols, m.lins)); if (primeira || !m.pecas.length) this.chegar(); else this.limitar(); }
      if (hora !== this.hora) { this.hora = hora; const h = HORAS[hora]; this.sol.color.set(h.sol); this.sol.intensity = h.f; this.ceu.color.set(h.ceu); this.ceu.groundColor.set(h.solo); this.ceu.intensity = h.a; uni.uTocha.value = h.tocha; uni.uCheio.value = h.cheio; uni.uFora.value.set(h.fora); uni.uCorNevoa.value.set(h.nevoa).multiplyScalar(2.2); this.r.setClearColor(h.fora); }
      this.nevoa(); this.gente(); this.acordar();
    }
    limpar(g) { g.traverse((o) => { if (o.geometry && !o.userData.emprestada) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }); g.clear(); }
    lista(n) {
      if (raiz.Pecas3D.CENA[n]) return M3.formas(raiz.Pecas3D.CENA[n]());
      const verde = n.startsWith("v_"), p = M3.malha(this.pac, verde ? "c_" + n.slice(2) : n); if (!p) return null;
      if (/^coin|chest_gold|sword_shield_gold/.test(n)) { p.cor = p.cor.slice(); for (let i = 0; i < p.n; i++) if (p.cor[i * 4 + 3] === 5 || p.cor[i * 4] > 200 && p.cor[i * 4 + 2] < 170) { p.cor.set([226, 164, 46, 0], i * 4); } }
      p.tinta = verde ? { 8: n.includes("yellow") ? [104, 138, 58] : [58, 104, 62] } : { 8: [176, 92, 44] }; return [p];
    }
    construir(c) {
      const m = this.mapa.m; this.limpar(this.grupo); this.lugar = c; uni.uTam.value.set(m.cols, m.lins); this.moveis = []; const apoiados = [];
      if (this.luz) { this.luz.luz.dispose(); this.luz.dir.dispose(); } this.luz = M3.acender(m.cols, m.lins, c.luzes, c.muros); uni.uLuz.value = this.luz.luz; uni.uDir.value = this.luz.dir;
      // tudo que se repete vai numa remessa só para a placa de vídeo
      const grupos = new Map(), poe = (n, x, alto, y, g, s, extra = {}) => { const k = n + (extra.tinta || ""); if (!grupos.has(k)) grupos.set(k, { n, tinta: extra.tinta, l: [] }); grupos.get(k).l.push({ x, alto, y, g, s, extra }); };
      for (const w of c.muros) poe(w.n, w.x, 0, w.y, w.g, 1, { tinta: c.tinta, sx: w.n === "wall_endcap" ? 1.82 : 1, sy: 0.82 });
      for (const b of c.batentes) poe(c.fria ? "batente_frio" : "batente", b.x, 0, b.y, b.g, 1, { sy: 0.86 });
      for (const o of c.objetos) { const w = o.n.startsWith("wall_"); poe(o.n, o.x, o.alto, o.y, o.g + (o.n === "chair" ? 90 : 0), o.s, { tinta: w ? c.tinta : null, sy: w || o.n.startsWith("pillar") || o.n.startsWith("banner") ? 0.82 : 1, movel: !o.borda && !o.alto && !w, solto: o.alto > 0 && o.alto < 0.9 && !w }); }
      const mat = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), p = new T.Vector3(), s = new T.Vector3(), cor = new T.Color();
      for (const { n, tinta, l } of grupos.values()) {
        const partes = this.lista(n); if (!partes) continue;
        const g = M3.unir(partes), im = new T.InstancedMesh(g, /^(wall|pillar|floor|stairs|batente|c_(grave|tomb|crypt|arch|path|pillar|wall|floor|shrine|post)|s_(pedra|lareira))/.test(n) ? this.matCena : this.matMovel, l.length); im.castShadow = !/tapete|path|poca|papel|grate|floor/.test(n); im.receiveShadow = true; im.frustumCulled = false;
        l.forEach((o, i) => { const k = 0.5 * o.s; mat.compose(p.set(o.x, o.alto + (/tapete|path/.test(n) ? 0.006 : /dirt_grave/.test(n) ? 0.02 : 0), o.y), q.setFromEuler(e.set(0, o.g * G, 0)), s.set(k * (o.extra.sx || 1), k * (o.extra.sy || 1), k)); im.setMatrixAt(i, mat); if (tinta) im.setColorAt(i, cor.set(tinta)); if (o.extra.solto) apoiados.push({ im, i, mat: mat.clone(), x: o.x, y: o.y }); if (o.extra.movel) { g.boundingBox || g.computeBoundingBox(); const b = g.boundingBox, lx = Math.max(b.max.x, -b.min.x) * k, lz = Math.max(b.max.z, -b.min.z) * k, deita = Math.abs(Math.sin(o.g * G)) > 0.7; if (b.max.y * k > 0.14) this.moveis.push({ im, i, mat: mat.clone(), x: o.x, y: o.y, rx: deita ? lz : lx, ry: deita ? lx : lz, k: 1, junto: [], fogos: [] }); } });
        this.grupo.add(im);
      }
      // o que está em cima da mesa pertence à mesa: some e volta com ela
      const sob = (q) => this.moveis.find((v) => Math.abs(q.x - v.x) <= v.rx + 0.05 && Math.abs(q.y - v.y) <= v.ry + 0.05); for (const q of apoiados) { const v = sob(q); if (v) v.junto.push(q); }
      this.chao(); this.chamas(c, sob); this.bruma(c);
    }
    // O chão é a mesma folha do mapa de cima, agora com relevo e com beirada de tampo de mesa.
    chao() {
      const m = this.mapa.m; if (this.matChao) this.matChao.map.dispose();
      const tx = new T.CanvasTexture(this.mapa.base); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = Math.min(8, this.r.capabilities.getMaxAnisotropy());
      if (!this.matChao) this.matChao = M3.ensinar(new T.MeshStandardMaterial({ map: tx, roughness: 0.72 }), { chao: true }); this.matChao.map = tx; this.matChao.roughness = m.fundo === "agua" ? 0.18 : 0.72;
      const g = new T.PlaneGeometry(m.cols, m.lins); g.rotateX(-Math.PI / 2); g.translate(m.cols / 2, 0, m.lins / 2); const f = new T.Mesh(g, this.matChao); f.receiveShadow = true; f.frustumCulled = false; this.folha = f;
      const B = (x, y, z, l, a, p, c) => ["b", c, x, y, z, [l, a, p], {}], W = m.cols, H = m.lins, mad = ["#45301f", "#523a26"], b = [B(W / 2, -0.35, H / 2, W, 0.66, H, "#3b3029"), B(W / 2, -0.18, -0.35, W + 1.4, 0.5, 0.7, mad[0]), B(W / 2, -0.18, H + 0.35, W + 1.4, 0.5, 0.7, mad[0]), B(-0.35, -0.18, H / 2, 0.7, 0.5, H, mad[1]), B(W + 0.35, -0.18, H / 2, 0.7, 0.5, H, mad[1])];
      for (const [x, y] of [[-0.35, -0.35], [W + 0.35, -0.35], [-0.35, H + 0.35], [W + 0.35, H + 0.35]]) b.push(B(x, -0.14, y, 0.86, 0.6, 0.86, "#b98a3c"));
      const beira = new T.Mesh(M3.unir(M3.formas(b)), this.matBeira || (this.matBeira = M3.ensinar(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }), {}))); beira.receiveShadow = true; beira.frustumCulled = false; this.grupo.add(f, beira);
    }
    novoChao() { if (!this.matChao) return; this.matChao.map.dispose(); const tx = new T.CanvasTexture(this.mapa.base); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = Math.min(8, this.r.capabilities.getMaxAnisotropy()); this.matChao.map = tx; this.acordar(); }

    // ---------- fogo, poeira, bruma ----------
    chamas(c, sob) { this.folhaDeFogo(c.luzes.filter((l) => l.chama), true, sob); this.folhaDeFogo(c.luzes, false, sob); }
    folhaDeFogo(l, chama, sob) {
      const donos = [];
      const pos = [], dado = [], tinta = [], idx = [];
      const quadro = (x, y, z, t, tipo, cor, f) => { const i = pos.length / 3; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(x, y, z); dado.push(a, b, t, tipo); tinta.push(...cor.map((v) => M3.linear[v] * f)); } idx.push(i, i + 1, i + 2, i, i + 2, i + 3); };
      for (const q of l) { const v = q.alto < 1.1 && sob(q); if (v) donos.push([v, pos.length / 3, !chama ? 4 : q.chama > 0.5 ? 20 : 4]); if (!chama) { quadro(q.x, q.alto, q.y, Math.min(1.7, q.raio * 0.24), 0, M3.hex(q.cor), 0.15 * q.forca); continue; }
        // fogueira e lareira são várias línguas de fogo juntas; tocha e vela, uma só
        const n = q.chama > 0.5 ? 5 : 1; for (let i = 0; i < n; i++) { const a = i * 2.4, d = i ? q.chama * 0.3 : 0, t = q.chama * (i ? 0.62 : 1); quadro(q.x + Math.cos(a) * d, q.alto + t * 0.6, q.y + Math.sin(a) * d * 0.7, t, 1, [255, 255, 255], n > 1 ? 0.62 : 0.9); } }
      if (!pos.length) return;
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("dado", new T.Float32BufferAttribute(dado, 4)); g.setAttribute("tinta", new T.Float32BufferAttribute(tinta, 3)); g.setIndex(idx);
      const gav = chama ? "matFogo" : "matHalo"; if (!this[gav]) this[gav] = new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: chama, blending: T.AdditiveBlending, uniforms: uni,
        vertexShader: "attribute vec4 dado; attribute vec3 tinta; varying vec4 vD; varying vec3 vT, vMundo; varying float vBrilho; void main(){ vD = dado; vT = tinta; vMundo = position; vBrilho = 0.; vec4 mv = viewMatrix * vec4(position, 1.); mv.xy += dado.xy * dado.z * (dado.w > .5 ? vec2(.6, 1.) : vec2(1.)); mv.z += .15; gl_Position = projectionMatrix * mv; }",
        fragmentShader: "precision highp float;\n" + M3.GLSL.replace("varying vec3 vMundo; varying float vBrilho;", "varying vec3 vMundo; varying float vBrilho; varying vec4 vD; varying vec3 vT;") + "void main(){ float some = 1. - coberto(vMundo.xz) * uVeu; vec2 p = vD.xy; float s = vMundo.x * 3.1 + vMundo.z * 1.7; if (vD.w < .5) { float d = length(p); float a = pow(max(0., 1. - d), 2.4) * (1. + .12 * sin(uTempo * 11. + s)); gl_FragColor = vec4(vT * a * some, 1.); } else { float y = p.y * .5 + .5; float o = (nuvem(vec2(p.x * 1.6 + s, y * 2.2 - uTempo * 2.4)) - .5) * y * 1.5 + (nuvem(vec2(p.x * 4. - s, y * 5. - uTempo * 4.)) - .5) * y * .55; float larg = .78 * sin(pow(1. - y, 1.35) * 2.35 + .18) * (.8 + .2 * sin(uTempo * 7. + s)); float f = smoothstep(larg, larg * .25, abs(p.x + o)) * smoothstep(0., .16, y) * smoothstep(1., .72, y); float miolo = smoothstep(.3, 1., f * (1.25 - y)); vec3 c = mix(vec3(.9, .12, .01), vec3(1., .46, .07), smoothstep(.1, .6, f)); c = mix(c, vec3(1., .82, .42), miolo); gl_FragColor = vec4(c * f * 1.5 * some, 1.); }\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}" });
      for (const [v, ini, n] of donos) v.fogos.push({ a: g.attributes.dado, ini, n, t: Array.from({ length: n }, (_, i) => dado[(ini + i) * 4 + 2]) });
      const o = new T.Mesh(g, this[gav]); o.frustumCulled = false; o.renderOrder = 5; this.grupo.add(o);
    }
    po() {
      const q = 150, pos = new Float32Array(q * 3), d = new Float32Array(q * 4); for (let i = 0; i < q; i++) { pos.set([Math.random(), Math.random(), Math.random()], i * 3); d.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4); }
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("dado", new T.BufferAttribute(d, 4));
      this.matPo = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { ...uni, uMeio: { value: new T.Vector3() }, uPx: { value: 1 } },
        vertexShader: "uniform float uTempo, uPx; uniform vec3 uMeio; attribute vec4 dado; varying vec3 vMundo; varying float vBrilho, vA; void main(){ vec3 t = vec3(18., 4., 18.); vec3 p = fract(position + vec3(uTempo * .006 * (dado.x - .3), uTempo * .012 * (.4 + dado.y), uTempo * .005 * (dado.z - .5)) - uMeio / t) * t - t * .5 + uMeio; p.y = abs(mod(p.y, 4.)); p.x += sin(uTempo * .4 + dado.w * 9.) * .3; vMundo = p; vBrilho = 0.; vA = (.35 + .65 * sin(uTempo * (.5 + dado.x) + dado.w * 20.)) * smoothstep(0., .4, p.y) * smoothstep(4., 3., p.y); vec4 mv = viewMatrix * vec4(p, 1.); gl_PointSize = uPx * (16. + 26. * dado.y) / -mv.z * 1.6; gl_Position = projectionMatrix * mv; }",
        fragmentShader: "precision highp float; varying float vA;\n" + M3.GLSL + "void main(){ vec2 uv = vMundo.xz / uTam; if (uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.) discard; vec3 l = texture2D(uLuz, uv).rgb; l = l * l * 3. * uTocha; float d = length(gl_PointCoord - .5) * 2.; float a = pow(max(0., 1. - d), 2.) * max(0., vA) * (1. - coberto(vMundo.xz)); gl_FragColor = vec4((l * .55 + vec3(.035, .04, .05)) * a, 1.);\n#include <colorspace_fragment>\n}" });
      const o = new T.Points(g, this.matPo); o.frustumCulled = false; o.renderOrder = 6; this.cena.add(o); this.poeira = o;
    }
    // Bruma rasteira: duas folhas de nuvem perto do chão, mais densas longe das luzes.
    bruma(c) {
      if (!c.bruma) return; const m = this.mapa.m;
      if (!this.matBruma) this.matBruma = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...uni, uForca: { value: 1 } }, vertexShader: "varying vec3 vMundo; varying float vBrilho; void main(){ vBrilho = 0.; vMundo = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vMundo, 1.); }", fragmentShader: "precision highp float; uniform float uForca;\n" + M3.GLSL + "void main(){ vec2 p = vMundo.xz; mat2 r = mat2(.8, .6, -.6, .8); vec2 w = vec2(nuvem(p * .3 + uTempo * .05), nuvem(p * .3 + 9. - uTempo * .04)) * 2.6; vec2 q = r * (p + w); float n = nuvem(q * .33 + uTempo * vec2(.09, .04) + vMundo.y * 7.) * .46; q = r * q; n += nuvem(q * .71 - uTempo * vec2(.05, .11)) * .28; q = r * q; n += nuvem(q * 1.5 + uTempo * .07) * .17 + nuvem(r * q * 3.1) * .09; n *= 1.08; vec2 uv = p / uTam; vec2 b = min(uv, 1. - uv) * uTam; float beira = smoothstep(0., 1.5, min(b.x, b.y)); vec3 l = texture2D(uLuz, uv).rgb; l = l * l * 3. * uTocha; float a = smoothstep(.38, .85, n) * .5 * beira * uForca; gl_FragColor = vec4(vec3(.20, .24, .31) + l * .5, a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}" });
      this.matBruma.uniforms.uForca.value = c.bruma;
      for (const y of [0.22, 0.5]) { const g = new T.PlaneGeometry(m.cols, m.lins); g.rotateX(-Math.PI / 2); g.translate(m.cols / 2, y, m.lins / 2); const o = new T.Mesh(g, this.matBruma); o.frustumCulled = false; o.renderOrder = 4; this.grupo.add(o); }
    }
    vinheta() {
      const g = new T.PlaneGeometry(2, 2), o = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { uTempo: uni.uTempo }, vertexShader: "varying vec2 p; void main(){ p = position.xy; gl_Position = vec4(position.xy, 0., 1.); }", fragmentShader: "precision highp float; varying vec2 p; uniform float uTempo; void main(){ float d = dot(p * vec2(.82, .88), p * vec2(.82, .88)); float g = fract(sin(dot(gl_FragCoord.xy + floor(uTempo * 12.) * 7., vec2(12.9898, 78.233))) * 43758.5453); gl_FragColor = vec4(vec3(g * .05), smoothstep(.35, 1.55, d) * .72 + .025); }" }));
      o.frustumCulled = false; o.renderOrder = 20; this.cena.add(o);
    }
    molduraDaVez() {
      this.vez = new T.Group(); this.corVez = { value: new T.Color("#ffce54") };
      const anel = new T.Mesh(new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uTempo: uni.uTempo, uCor: this.corVez }, vertexShader: "varying vec2 p; void main(){ p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: "precision highp float; varying vec2 p; uniform float uTempo; uniform vec3 uCor; void main(){ float d = length(p), a = atan(p.y, p.x); float r = smoothstep(.035, .0, abs(d - .74)) + smoothstep(.02, .0, abs(d - .88)) * step(.0, sin(a * 12. + uTempo * 1.6)) + smoothstep(.6, .95, d) * smoothstep(1., .9, d) * .16; r += smoothstep(.06, 0., abs(d - .81)) * step(.82, sin(a * 4. - uTempo * 1.1)) * 1.4; gl_FragColor = vec4(uCor * r * (.8 + .2 * sin(uTempo * 3.)), 1.);\n#include <colorspace_fragment>\n}" }));
      const g = new T.CylinderGeometry(0.62, 0.74, 3.6, 28, 1, true), feixe = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { uTempo: uni.uTempo, uCor: this.corVez }, vertexShader: "varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: "precision highp float; varying vec2 u; uniform vec3 uCor; uniform float uTempo; void main(){ float a = pow(1. - u.y, 2.2) * (.055 + .03 * sin(u.x * 38. + uTempo) * sin(u.x * 23. - uTempo * .7)); gl_FragColor = vec4(uCor * a, 1.);\n#include <colorspace_fragment>\n}" })); feixe.position.y = 1.8;
      anel.position.y = 0.03; anel.renderOrder = 3; feixe.renderOrder = 7; this.vez.add(anel, feixe); this.vez.visible = false; this.cena.add(this.vez);
    }

    // ---------- névoa de guerra ----------
    nevoa() {
      const m = this.mapa.m, n = m.cols * m.lins; uni.uTemNevoa.value = m.nevoa ? 1 : 0; uni.uVeu.value = this.mapa.info.mestre ? 0.62 : 1;
      if (!m.nevoa) { this.vendo = null; return; }
      if (!this.vendo || this.vendo.length !== n || this.vendoCols !== m.cols) { this.vendo = new Float32Array(n).fill(-1); this.vendoCols = m.cols; if (uni.uNevoa.value) uni.uNevoa.value.dispose(); const t = new T.DataTexture(new Uint8Array(n * 4), m.cols, m.lins, T.RGBAFormat); t.minFilter = t.magFilter = T.LinearFilter; uni.uNevoa.value = t; }
      this.abrindo = true;
    }
    soltarNevoa(dt) {
      if (!this.abrindo || !this.vendo) return; const m = this.mapa.m, d = uni.uNevoa.value.image.data; let falta = false;
      for (let y = 0, i = 0; y < m.lins; y++) for (let x = 0; x < m.cols; x++, i++) { const a = this.mapa.aberta(x, y) ? 0 : 1; let v = this.vendo[i]; if (v < 0 || PARADO.matches || (a && !this.mapa.info.mestre)) v = a; else if (v !== a) { v += Math.sign(a - v) * Math.min(Math.abs(a - v), dt * 1.9); if (v !== a) falta = true; } this.vendo[i] = v; d[i * 4] = v * 255; }
      uni.uNevoa.value.needsUpdate = true; this.abrindo = falta;
    }

    // ---------- quem está na mesa ----------
    base(cor) {
      if (!this.geoBase) { this.geoBase = new Map(); } if (this.geoBase.has(cor)) return this.geoBase.get(cor);
      const g = M3.unir(M3.formas([["c", "#2a211c", 0, 0.05, 0, [0.4, 0.45, 0.1, 28], {}], ["a", "#c99a45", 0, 0.1, 0, [0.405, 0.022, 360], { rx: 90 }], ["c", "#" + M3.hex(cor).map((v) => Math.round(v * 0.72).toString(16).padStart(2, "0")).join(""), 0, 0.1, 0, [0.385, 0.385, 0.02, 28], {}]])); this.geoBase.set(cor, g); return g;
    }
    // Retrato ou monstro desenhado: uma figura recortada em pé, sempre virada para quem olha.
    recorte(p) {
      const ch = p.boneco ? JSON.stringify(p.boneco) : "r" + (p.retrato || p.nome) + "|" + p.cor; if (this.fotos.has(ch)) return this.fotos.get(ch);
      let tela, larg, alto;
      if (p.boneco) { const q = raiz.Boneco.QUADROS.inteiro, img = raiz.Boneco.imagem(p.boneco, 420, { base: null, semBase: true }); tela = document.createElement("canvas"); tela.width = img.width; tela.height = img.height; tela.getContext("2d").drawImage(img, 0, 0); larg = 1.75 * q[2] / q[3]; alto = 1.75; }
      else {
        const img = this.mapa.imagem(p.retrato); if (p.retrato && !img) return null;
        tela = document.createElement("canvas"); tela.width = tela.height = 256; const x = tela.getContext("2d"); x.fillStyle = "#c99a45"; x.beginPath(); x.arc(128, 128, 127, 0, 7); x.fill(); x.fillStyle = p.cor; x.beginPath(); x.arc(128, 128, 118, 0, 7); x.fill(); x.save(); x.beginPath(); x.arc(128, 128, 108, 0, 7); x.clip();
        if (img) { const k = Math.max(216 / img.width, 216 / img.height); x.drawImage(img, 128 - img.width * k / 2, 128 - img.height * k / 2, img.width * k, img.height * k); } else { x.font = `700 118px ${raiz.Temas.cores.letreiro}`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#fff4d8"; x.fillText(raiz.iniciais ? raiz.iniciais(p.nome) : p.nome.slice(0, 2), 128, 136); }
        x.restore(); larg = alto = 1.02;
      }
      const t = new T.CanvasTexture(tela); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; const mat = new T.MeshStandardMaterial({ map: t, alphaTest: 0.45, side: T.DoubleSide, roughness: 0.55 }); mat.userData.semBrilho = true; M3.ensinar(mat, { gente: true });
      const g = new T.PlaneGeometry(larg, alto); g.translate(0, alto / 2 + 0.06, 0); const f = { g, mat, alto: alto + 0.1, figura: true }; this.fotos.set(ch, f); return f;
    }
    gente() {
      const m = this.mapa.m, info = this.mapa.info, vistos = new Set(), agora = performance.now();
      for (const p of m.pecas) {
        vistos.add(p.id); let s = this.seres.get(p.id); const ch = [JSON.stringify(p.boneco), p.boneco ? "" : p.retrato, p.boneco ? "" : p.nome, p.cor, p.tam].join("|");
        if (!s || s.ch !== ch || s.espera) {
          const novo = this.fazer(p, ch); if (!novo) continue;
          if (s) { this.tirar(s); Object.assign(novo, { x: s.x, y: s.y, giro: s.giro, vida: s.vida }); } else { novo.x = p.x; novo.y = p.y; novo.vida = p.vida ? p.vida.v : null; if (this.pronta && !PARADO.matches) novo.nasce = agora; }
          s = novo; this.seres.set(p.id, s); this.pecas.add(s.g); if (s.mix) this.fazendo(s, s.fig.parado);
        }
        s.p = p; s.oculta = p.oculta;
        const v = p.vida && p.vida.max > 0 ? p.vida.v : null;
        if (v != null && s.vida != null && v !== s.vida) { const d = v - s.vida; this.numeros.push({ id: p.id, t: agora, v: (d > 0 ? "+" : "−") + Math.abs(d), bom: d > 0 }); if (d < 0 && v > 0) { this.agir(s, "apanha"); this.tremer = Math.min(1, -d / Math.max(6, p.vida.max * 0.4)); } }
        if (v != null && v <= 0 ? !s.caido : s.caido) { if (s.caido) this.levantar(s); else this.cair(s, s.vida == null); } s.vida = v;
      }
      for (const [id, s] of this.seres) if (!vistos.has(id)) { this.tirar(s); this.seres.delete(id); } this.faxina();
      if (info.vez !== this.ultimaVez) { const primeira = this.ultimaVez === undefined; this.ultimaVez = info.vez; const p = info.vez && m.pecas.find((q) => q.fid === info.vez); if (p && !primeira && agora - (this.mexeu || 0) > 2500) this.focar(p); }
      this.pronta = true;
    }
    fazer(p, ch) {
      const g = new T.Group(), b = new T.Mesh(this.base(p.cor), this.matBase); b.receiveShadow = true; b.castShadow = true; g.add(b); const s = { g, ch, giro: 0, p };
      const bicho = p.boneco && p.boneco.criatura && M3.montarBicho(p.boneco);
      if (bicho && bicho.bicho) {
        const e = M3.esqueletoBicho(bicho.bicho), c = new T.SkinnedMesh(bicho.g, this.matGente); c.add(e.raiz); c.bind(e.sk, new T.Matrix4()); c.scale.set(...bicho.escala); c.castShadow = true; c.receiveShadow = true; c.frustumCulled = false; g.add(c);
        Object.assign(s, { corpo: c, fig: bicho, bicho: bicho.bicho, os: e.os, passo: 0, anda: 0, queda: 0, alto: bicho.alto + 0.12, luz: bicho.luz, olha: 0 });
      } else if (p.boneco) {
        const f = bicho || M3.montarGente(p.boneco), e = M3.esqueleto(), c = new T.SkinnedMesh(f.g, this.matGente); c.add(e.raiz); c.bind(e.sk, new T.Matrix4()); c.scale.set(...f.escala); c.position.y = 0.1; c.castShadow = true; c.receiveShadow = true; c.frustumCulled = false; g.add(c);
        s.corpo = c; s.fig = f; s.mix = new T.AnimationMixer(c); s.alto = f.alto + 0.12; s.luz = f.luz; s.mix.addEventListener("finished", () => { if (!s.caido) this.fazendo(s, s.fig.parado); });
      } else {
        const f = this.recorte(p); if (!f) { s.espera = true; s.alto = 1.1; } else { const c = new T.Mesh(f.g, f.mat); c.castShadow = true; g.add(c); s.corpo = c; s.figura = true; s.foto = f; s.alto = f.alto; }
      }
      g.scale.setScalar(p.tam); return s;
    }
    // Troca de movimento com passagem suave. `uma`: faz uma vez e volta ao repouso.
    fazendo(s, nome, uma) {
      if (!s.mix || (s.faz === nome && !uma) || (PARADO.matches && uma && nome !== "cai")) return; const clip = M3.clipes[nome]; if (!clip) return;
      const a = s.mix.clipAction(clip), antes = s.acao; a.reset(); a.setLoop(uma ? T.LoopOnce : T.LoopRepeat, uma ? 1 : Infinity); a.clampWhenFinished = !!uma; a.timeScale = nome === "anda" ? 1.5 : nome === "corre" ? 1.25 : 1; if (!uma) a.time = (s.p.id.charCodeAt(0) % 10) / 10 * clip.duration;
      a.play(); if (PARADO.matches) { if (antes && antes !== a) antes.stop(); a.time = nome === "cai" ? clip.duration : 0; } else if (antes && antes !== a) antes.crossFadeTo(a, 0.16, false); s.acao = a; s.faz = nome;
    }
    agir(s, nome) { if (!s || s.caido) return; if (s.mix) this.fazendo(s, nome, true); else if (s.bicho) { s.bote = performance.now(); s.dor = nome === "apanha"; } else s.pulo = performance.now(); this.acordar(); }
    cair(s, ja) { s.caido = true; if (s.mix) { this.fazendo(s, "cai", true); if (ja) s.acao.time = s.acao.getClip().duration; } }
    levantar(s) { s.caido = false; if (s.mix) this.fazendo(s, s.fig.parado); }
    // Uma rolagem de alguém que está no mapa: o personagem faz o gesto, e quem está na vez vira para o inimigo mais perto.
    gesto(fid, tipo) {
      const p = this.mapa.m.pecas.find((q) => q.fid === fid), s = p && this.seres.get(p.id); if (!s) return;
      if (tipo === "ataque") { let m = null, d = 9; for (const o of this.seres.values()) if (o !== s && !o.caido && (o.p.dono || "mestre") === "mestre" !== ((p.dono || "mestre") === "mestre")) { const k = Math.hypot(o.x - s.x, o.y - s.y); if (k < d) { d = k; m = o; } } if (m) s.olha = Math.atan2(m.x - s.x, m.y - s.y); this.agir(s, s.fig ? s.fig.golpe : ""); }
      else this.agir(s, tipo === "magia" ? "magia" : tipo === "critico" ? "vibra" : tipo === "defesa" ? "defende" : "usa");
      if (performance.now() - (this.mexeu || 0) > 4000) { const [x, y] = this.tela(s.x + 0.5, s.y + 0.5); if (x < 30 || y < 30 || x > this.w - 30 || y > this.h - 30) this.focar(p); }
    }
    mover(s, dt, agora) {
      const arr = this.mapa.arr && this.mapa.arr.id === s.p.id ? this.mapa.arr : null, p = s.p; let alto = 0, anda = false;
      if (arr && arr.mexeu) { const dx = arr.x - s.x, dy = arr.y - s.y; if (Math.hypot(dx, dy) > 0.02) s.olha = Math.atan2(dx, dy); s.x = arr.x; s.y = arr.y; alto = 0.3; s.leva = true; }
      else {
        if (s.leva) s.leva = false;
        const dx = p.x - s.x, dy = p.y - s.y, d = Math.hypot(dx, dy);
        if (d > 0.01) { if (PARADO.matches) { s.x = p.x; s.y = p.y; } else { const v = Math.max(3.4, s.vel || 0); if (!s.vel) s.vel = Math.max(3.4, d / 1.7); const q = Math.min(d, v * dt); s.x += dx / d * q; s.y += dy / d * q; anda = d > 0.06; if (d > 0.15) s.olha = Math.atan2(dx, dy); if (!s.mix) alto = Math.abs(Math.sin(agora / 90)) * 0.16; } } else { s.x = p.x; s.y = p.y; s.vel = 0; }
      }
      if (s.mix && !s.caido) { if (anda) this.fazendo(s, (s.vel || 0) > 5 ? "corre" : "anda"); else if (s.leva) this.fazendo(s, "solto"); else if (s.faz === "anda" || s.faz === "corre" || (s.faz === "solto" && s.fig.parado !== "solto")) this.fazendo(s, s.fig.parado); }
      let k = 1; if (s.nasce) { const q = (agora - s.nasce) / 480; if (q >= 1) s.nasce = 0; else { alto += 2.4 * (1 - Math.min(1, q / 0.62)) ** 2 + (q > 0.62 ? 0.12 * Math.sin((q - 0.62) / 0.38 * Math.PI) : 0); k = 0.6 + 0.4 * Math.min(1, q * 2); } }
      if (s.bicho) { // o bicho tem movimento próprio: passo, bote e queda
        const m = s.bicho; s.anda += ((anda ? 1 : 0) - s.anda) * Math.min(1, dt * 9); s.passo += dt * 9 * m.passo * (s.anda > 0.05 ? 1 : 0); let b = 0; if (s.bote) { const q = (agora - s.bote) / 620; if (q >= 1) s.bote = 0; else b = s.dor ? -0.45 * Math.sin(q * Math.PI) * Math.cos(q * 14) : q < 0.3 ? -0.35 * Math.sin(q / 0.3 * Math.PI / 2) : Math.sin((q - 0.3) / 0.7 * Math.PI) * 1.05 - 0.35 * (1 - Math.min(1, (q - 0.3) / 0.15)); }
        s.queda += ((s.caido ? 1 : 0) - s.queda) * Math.min(1, dt * 6); M3.mexer(m, s.os, PARADO.matches ? 0 : agora / 1000 * (1 - s.queda) + s.p.id.charCodeAt(1), s.passo, s.anda, b);
        if (PARADO.matches) s.queda = s.caido ? 1 : 0; const q = s.queda, mole = m.desliza || m.luz, tomba = mole ? 0 : q * 1.45, meio = mole ? 0 : m.alto * 0.56 * 0.42 * Math.sin(tomba), e = 0.56; // cai de lado, com o meio do corpo em cima da base; o que não tem pernas murcha
        s.corpo.position.set(Math.sin(s.giro) * Math.max(0, b) * 0.28 + Math.cos(s.giro) * meio, 0.11 + (m.voa || 0) * 0.56 * (1 - q) + (mole ? 0 : q * 0.16), Math.cos(s.giro) * Math.max(0, b) * 0.28 - Math.sin(s.giro) * meio); s.corpo.rotation.z = tomba; if (mole) s.corpo.scale.set(e * (1 + q * (m.luz ? -0.6 : 0.12)), e * (1 - q * (m.luz ? 0.75 : 0.62)), e * (1 + q * (m.luz ? -0.6 : 0.12))); if (s.bote || Math.abs(s.queda - (s.caido ? 1 : 0)) > 0.02) anda = true;
      }
      if (s.pulo) { const q = (agora - s.pulo) / 420; if (q >= 1) s.pulo = 0; else alto += 0.3 * Math.sin(q * Math.PI); }
      s.g.position.set(s.x + p.tam / 2, alto, s.y + p.tam / 2); s.g.scale.setScalar(p.tam * k);
      if (s.corpo) { if (s.figura) { s.giro = this.alvo.giro; s.corpo.rotation.set(s.caido ? -1.35 : -Math.max(0, this.alvo.incl - 0.9) * 0.55, s.giro, 0, "YXZ"); } else { if (s.olha == null) s.olha = this.alvo.giro * 0; s.giro += perto(s.giro, s.olha) * Math.min(1, dt * 11); s.corpo.rotation.y = s.giro; } s.corpo.visible = true; }
      if (s.mix) s.mix.update(dt);
      return anda || alto > 0;
    }
    descoberta(p) { for (let y = 0; y < p.tam; y++) for (let x = 0; x < p.tam; x++) if (this.mapa.aberta(p.x + x, p.y + y)) return true; return false; } // a mesma regra do mestre: basta uma casa aberta
    // Quem está sendo tocado: o corpo desenhado na tela, e não só a casa embaixo dele.
    pegar(px, py) {
      let m = null, md = 1e9;
      for (const s of this.seres.values()) { const x = s.x + s.p.tam / 2, y = s.y + s.p.tam / 2, a = this.tela(x, y, 0.05), b = this.tela(x, y, s.alto * s.p.tam * 0.9); if (!a[2]) continue; const dx = b[0] - a[0], dy = b[1] - a[1], q = dx * dx + dy * dy, t = q ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / q)) : 0, d = Math.hypot(px - a[0] - dx * t, py - a[1] - dy * t), c = this.tela(x + 0.5 * s.p.tam * Math.cos(this.alvo.giro), y - 0.5 * s.p.tam * Math.sin(this.alvo.giro), 0.05), raio = Math.max(18, Math.hypot(c[0] - a[0], c[1] - a[1]) * 0.92); if (d < raio && d / raio - (a[1] / this.h) * 0.3 < md) { md = d / raio - (a[1] / this.h) * 0.3; m = s.p; } }
      return m;
    }

    // ---------- o tempo passando ----------
    acordar() { if (this.espera) { clearTimeout(this.espera); this.espera = 0; this.viva = false; this.olhou = 0; } if (!this.viva) { this.viva = true; this.ultimo = 0; requestAnimationFrame((t) => this.quadro(t)); } this.pede = true; }
    // Solta tudo que está na placa de vídeo: o iPhone só aceita poucas cenas vivas.
    largar() {
      if (this.morta) return; this.morta = true; clearTimeout(this.espera); document.removeEventListener("visibilitychange", this.voltou); this.vigia.disconnect(); this.esvaziar(); this.limpar(this.grupo);
      this.cena.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); for (const k of ["matCena", "matMovel", "matGente", "matBase", "matVulto", "matFogo", "matHalo", "matBruma", "matBeira"]) if (this[k]) this[k].dispose(); if (this.matChao) { this.matChao.map.dispose(); this.matChao.dispose(); }
      if (this.luz) { this.luz.luz.dispose(); this.luz.dir.dispose(); } for (const k of ["uNevoa", "uDetalhe"]) if (uni[k].value) { uni[k].value.dispose(); uni[k].value = null; } this.sol.dispose(); this.r.dispose(); if (!this.r.getContext().isContextLost()) this.r.forceContextLoss();
    }
    // Saiu da mesa: ninguém em pé, e as figuras já prontas saem da memória.
    esvaziar() { for (const s of this.seres.values()) this.tirar(s); this.seres.clear(); for (const f of this.fotos.values()) { f.g.dispose(); f.mat.map.dispose(); f.mat.dispose(); } this.fotos.clear(); for (const g of this.geoBase ? this.geoBase.values() : []) g.dispose(); this.geoBase = null; M3.esquecer([]); this.numeros = []; }
    tirar(s) { this.pecas.remove(s.g); if (s.mix) s.mix.stopAllAction(); if (s.corpo && s.corpo.skeleton) s.corpo.skeleton.dispose(); }
    faxina() { if (M3.guardadas() > 60) M3.esquecer([...this.seres.values()].map((s) => s.fig)); if (this.fotos.size > 60) { const usadas = new Set([...this.seres.values()].map((s) => s.foto)); for (const [k, f] of this.fotos) if (!usadas.has(f)) { f.g.dispose(); f.mat.map.dispose(); f.mat.dispose(); this.fotos.delete(k); } } }
    coberta(t) { if (this.olhou && t - this.olhou < 450) return false; this.olhou = t; const r = this.c.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!e && !this.c.parentNode.contains(e) && !e.contains(this.c); }
    quadro(t) { try { this.desenhar(t); } catch (e) { console.warn("Mapa em 2D:", e); this.viva = false; this.mapa.sem3D(); } }
    desenhar(t) {
      if (this.caiu || this.morta || !this.mapa.m || !this.w || !this.visivel || document.hidden || !this.lugar) { this.viva = false; return; }
      if (this.coberta(t)) { this.espera = setTimeout(() => { this.espera = 0; requestAnimationFrame((u) => this.quadro(u)); }, 400); return; } // o chat ou a ficha tapou a mesa: descansa a bateria
      const agora = performance.now(), correndo = agora < (this.rapido || 0) || this.mapa.dedos.size > 0 || this.animado, passo = correndo ? 0 : 31;
      if (PARADO.matches && !this.pede && !correndo) { this.viva = false; return; } requestAnimationFrame((u) => this.quadro(u));
      if (this.ultimo && t - this.ultimo < passo) return; this.pede = false;
      const dt = Math.min(0.1, this.ultimo ? (t - this.ultimo) / 1000 : 0.016); this.ritmo(t - this.ultimo, correndo); this.ultimo = t;
      if (!PARADO.matches) uni.uTempo.value = (agora / 1000) % 3600;
      // câmera: chega macia no lugar pedido
      const a = this.alvo, v = this.vai, k = 1 - Math.exp(-dt * 5.2); let anda = false; for (const q of ["x", "y", "dist", "giro", "incl"]) { const d = v[q] - a[q]; if (Math.abs(d) > 1e-3) { a[q] += d * k; anda = true; } else a[q] = v[q]; }
      this.mirar(); if (this.tremer > 0.02) { this.cam.position.x += Math.sin(agora * 0.09) * this.tremer * 0.12; this.cam.position.y += Math.sin(agora * 0.13) * this.tremer * 0.1; this.cam.updateMatrixWorld(); this.tremer *= Math.exp(-dt * 7); anda = true; }
      this.soltarNevoa(dt); let mexe = this.abrindo; const luzes = [];
      for (const s of this.seres.values()) { if (this.mover(s, dt, agora)) mexe = true; const oculto = s.oculta || (this.mapa.info.mestre && this.mapa.m.nevoa && !this.descoberta(s.p)); s.fantasma = oculto; const mat = oculto ? "fantasma" : ""; if (s.corpo && s.veste !== mat) { s.veste = mat; if (!s.figura) s.corpo.material = oculto ? this.matVulto : this.matGente; s.g.children[0].material = oculto ? this.matVulto : this.matBase; s.g.children.forEach((c) => { c.castShadow = !oculto; }); }
        const c = this.tela(s.x + s.p.tam / 2, s.y + s.p.tam / 2, 0.6 * s.p.tam), f = 90 + 900 * s.p.tam / a.dist; s.g.visible = c[2] && c[0] > -f && c[1] > -f && c[0] < this.w + f && c[1] < this.h + f; if (s.luz && !s.oculta && !s.caido) luzes.push(s); }
      const perto2 = (s) => Math.hypot(s.x - a.x, s.y - a.y); luzes.sort((x, y) => perto2(x) - perto2(y));
      for (let i = 0; i < 4; i++) { const s = luzes[i], p = uni.uVivaP.value[i]; if (!s) { p.w = 0; continue; } const c = M3.hex(s.luz[0]); p.set(s.x + s.p.tam / 2 + Math.sin(s.giro + 1.2) * 0.45, 0.95, s.y + s.p.tam / 2 + Math.cos(s.giro + 1.2) * 0.45, s.luz[1]); uni.uVivaC.value[i].set(...c.map((q) => M3.linear[q] * s.luz[2])); }
      const l = [...this.seres.values()].sort((x, y) => perto2(x) - perto2(y)).slice(0, 10); uni.uQuantos.value = this.deCima() ? 0 : l.length; l.forEach((s, i) => uni.uCorpos.value[i].set(s.x + s.p.tam / 2, 0.55 * s.p.tam, s.y + s.p.tam / 2, 0.85 * s.p.tam));
      const vez = this.mapa.info.vez && [...this.seres.values()].find((s) => s.p.fid === this.mapa.info.vez); this.vez.visible = !!vez; if (vez) { this.vez.position.set(vez.x + vez.p.tam / 2, 0, vez.y + vez.p.tam / 2); this.vez.scale.set(vez.p.tam, 1, vez.p.tam); this.corVez.value.setStyle(`rgb(${raiz.Temas.cores.vez})`); }
      this.desviar(dt); this.assombrar();
      this.matPo.uniforms.uMeio.value.set(a.x, 0, a.y); this.matPo.uniforms.uPx.value = this.r.getPixelRatio() * this.h / 500; this.poeira.visible = !PARADO.matches;
      this.r.render(this.cena, this.cam); this.animado = anda || mexe || this.numeros.length > 0 || !!this.mapa.pontos.length; this.mapa.sobrepor(agora);
    }
    // Móvel na casa de um personagem se recolhe, para ninguém ficar atravessado na mesa de jantar.
    desviar(dt) {
      const z = this.zero || (this.zero = new T.Matrix4()); for (const o of this.moveis) { let c = 1; for (const s of this.seres.values()) { const t = s.p.tam / 2; if (Math.abs(s.x + t - o.x) < t * 0.7 + o.rx - 0.12 && Math.abs(s.y + t - o.y) < t * 0.7 + o.ry - 0.12) { c = 0; break; } } if (o.k === c) continue; if (PARADO.matches) o.k = c; else o.k = c > o.k ? Math.min(c, o.k + dt * 4) : Math.max(c, o.k - dt * 4); const k = Math.max(0.0001, macio(o.k)); for (const q of [o, ...o.junto]) { z.copy(q.mat); const e = z.elements; for (const i of [0, 1, 2, 4, 5, 6, 8, 9, 10]) e[i] *= k; if (q !== o) e[13] *= k; q.im.setMatrixAt(q.i, z); q.im.instanceMatrix.needsUpdate = true; } for (const f of o.fogos) { f.t.forEach((t, i) => f.a.setZ(f.ini + i, t * k)); f.a.needsUpdate = true; } }
    }
    // A sombra só cobre o pedaço que a câmera vê: fica nítida mesmo num mapa grande.
    assombrar() {
      const a = this.alvo, R = Math.min(26, a.dist * 0.42 / Math.min(1, this.cam.aspect) + 3), h = HORAS[this.hora], passo = R * 2 / 1536 * 8, x = Math.round(a.x / passo) * passo, y = Math.round(a.y / passo) * passo, c = this.sol.shadow.camera;
      this.sol.target.position.set(x, 0, y); this.sol.position.set(x + h.pos[0] * 2, h.pos[1] * 2, y + h.pos[2] * 2); if (Math.abs((this.raioSombra || 0) - R) > 1) { this.raioSombra = R; c.left = c.bottom = -R; c.right = c.top = R; c.near = 1; c.far = 80; c.updateProjectionMatrix(); }
    }
    // Aparelho cansado desenha com menos pontos, e por fim sem sombra, em vez de engasgar.
    ritmo(ms, correndo) {
      if (ms > 500 || ms <= 0) return; this.cadencia = Math.min(ms, (this.cadencia || 16) * 1.004 + 0.01); // em Pouca Energia a própria tela anda a 30 por segundo: isso não é cansaço
      const alvo = Math.max(correndo ? 26 : 44, Math.min(36, this.cadencia) * 1.45); this.lento = this.lento * 0.94 + (ms > alvo ? 1 : 0) * 0.06; this.desde = (this.desde || 0) + 1;
      if (this.desde > 600 && this.lento < 0.05 && (this.quedas || 0) < 3) { this.desde = 0; if (!this.sol.castShadow) this.sol.castShadow = true; else if (this.qual < 1) { this.qual = Math.min(1, this.qual + 0.17); this.medir(this.w, this.h); } return; }
      if (this.desde < 50 || this.lento < 0.7) return; this.desde = 0; this.lento = 0.2; this.quedas = (this.quedas || 0) + 1;
      if (this.qual > 0.55) { this.qual = Math.max(0.5, this.qual - 0.17); this.medir(this.w, this.h); } else if (this.sol.castShadow) { this.sol.castShadow = false; }
    }
  }
  raiz.Cena3D = Cena3D;
})(window);
