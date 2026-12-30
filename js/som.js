/* Sons da mesa: efeitos sintetizados no próprio aparelho (sem arquivos) e trilha do YouTube em sincronia. */
(function (raiz) {
  "use strict";
  let ac = null, saida = null, ruidoBuf = null;
  const guardado = (k, p) => { try { const v = localStorage.getItem(k); return v == null ? p : Number(v); } catch (_) { return p; } };
  const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch (_) { /* modo privado */ } };
  let volume = guardado("tavola-vol-efeitos", 0.7);

  // O iPhone cala o som das páginas no modo silencioso. "playback" pede para tocar mesmo assim (iOS 17 em diante);
  // nos mais antigos, uma faixa muda tocando em laço tem o mesmo efeito.
  const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const VERSAO = Number((/ OS (\d+)_/.exec(navigator.userAgent) || /Version\/(\d+)/.exec(navigator.userAgent) || [0, 99])[1]);
  let mudo = null, trilhaToca = false, noSilencioso = guardado("tavola-silencioso", 1);
  function furarSilencioso() {
    if (!noSilencioso) return;
    if (navigator.audioSession) { try { navigator.audioSession.type = "playback"; } catch (_) { /* segue no modo comum */ } if (VERSAO >= 17) return; }
    if (!IOS || trilhaToca) return; // com a trilha tocando, o aparelho já está no modo certo, e a faixa muda poderia cortar o vídeo
    if (!mudo) {
      const n = 4000, v = new DataView(new ArrayBuffer(44 + n)), txt = (p, t) => { for (let i = 0; i < t.length; i++) v.setUint8(p + i, t.charCodeAt(i)); };
      txt(0, "RIFF"); v.setUint32(4, 36 + n, true); txt(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); txt(36, "data"); v.setUint32(40, n, true); for (let i = 0; i < n; i++) v.setUint8(44 + i, 128);
      mudo = new Audio(URL.createObjectURL(new Blob([v.buffer], { type: "audio/wav" }))); mudo.loop = true; mudo.setAttribute("playsinline", "");
    }
    if (mudo.paused) mudo.play().catch(() => {});
  }
  function criar() {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return false;
    ac = new A(); saida = ac.createGain(); saida.gain.value = volume; saida.connect(ac.destination);
    ruidoBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = ruidoBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return true;
  }
  // Depois de bloquear a tela ou atender uma ligação, o iPhone às vezes diz que o som está ligado mas o relógio dele não anda.
  let prova = null, falhas = 0;
  function travado() { const agora = performance.now(), p = prova; prova = { ac, t: ac.currentTime, em: agora }; return !!p && p.ac === ac && agora - p.em > 700 && p.t === ac.currentTime; }
  // Precisa ser chamado durante um toque. Vale chamar em todo toque: só age quando o som não está andando.
  function ligar() {
    furarSilencioso();
    if (ac) {
      const parou = travado(), andando = ac.state === "running"; if (andando && !parou) { falhas = 0; return; }
      if (andando || ++falhas > 3) { ac.close().catch(() => {}); ac = null; falhas = 0; }
    }
    if (!ac && !criar()) return;
    ac.resume().catch(() => {}); const s = ac.createBufferSource(); s.buffer = ac.createBuffer(1, 1, ac.sampleRate); s.connect(ac.destination); s.start(0);
  }
  // De volta à página: desligar e ligar de novo é o que faz o som voltar no iPhone.
  function voltar() { if (!ac || !IOS) return; const a = ac; (a.state === "running" ? a.suspend() : Promise.resolve()).then(() => a.resume()).catch(() => {}); if (mudo) furarSilencioso(); }
  // Página escondida ou fora da mesa: a faixa muda não pode ficar gastando bateria nem aparecer na tela bloqueada.
  function dormir() { if (mudo) mudo.pause(); }
  function tocarNoSilencioso(sim) { noSilencioso = sim ? 1 : 0; guardar("tavola-silencioso", noSilencioso); if (sim) return furarSilencioso(); dormir(); if (navigator.audioSession) { try { navigator.audioSession.type = "auto"; } catch (_) { /* fica como está */ } } }
  // Toca agora se der; se o som ainda está acordando, espera até um segundo. Som atrasado não toca, para não virar uma fila.
  function quandoTocar(f) {
    if (ac.state === "running") return f(), Promise.resolve(true);
    const a = ac, em = performance.now(); return Promise.race([a.resume().then(() => true, () => false), new Promise((s) => setTimeout(s, 1000, false))]).then((ok) => { if (!ok || a !== ac || performance.now() - em > 1200) return false; f(); return true; });
  }
  function env(g, t, pico, ataque, dur) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(pico, t + ataque); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
  function tom({ t = 0, f, ate, dur = 0.4, tipo = "sine", v = 0.3, a = 0.005 }) {
    const o = ac.createOscillator(), g = ac.createGain(), q = ac.currentTime + t; o.type = tipo; o.frequency.setValueAtTime(f, q); if (ate) o.frequency.exponentialRampToValueAtTime(ate, q + dur); env(g, q, v, a, dur); o.connect(g).connect(saida); o.start(q); o.stop(q + dur + 0.05);
  }
  function chiado({ t = 0, dur = 0.3, tipo = "bandpass", f = 1000, ate, q = 1, v = 0.3, a = 0.003 }) {
    const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), z = ac.currentTime + t; s.buffer = ruidoBuf; s.loop = true; b.type = tipo; b.Q.value = q; b.frequency.setValueAtTime(f, z); if (ate) b.frequency.exponentialRampToValueAtTime(ate, z + dur); env(g, z, v, a, dur); s.connect(b).connect(g).connect(saida); s.start(z, Math.random()); s.stop(z + dur + 0.05);
  }
  const EF = {
    espada() { chiado({ dur: 0.14, f: 3500, ate: 7000, v: 0.3 }); [2100, 3170, 4350, 5600].forEach((f, i) => tom({ t: 0.1, f, dur: 0.9 - i * 0.15, tipo: "triangle", v: 0.13 })); chiado({ t: 0.1, dur: 0.06, f: 5000, v: 0.5 }); },
    porta() { for (let i = 0; i < 9; i++) tom({ t: i * 0.09 + Math.random() * 0.03, f: 190 + i * 16 + Math.random() * 40, ate: 150 + i * 14, dur: 0.09, tipo: "sawtooth", v: 0.07 }); chiado({ t: 0.95, dur: 0.3, tipo: "lowpass", f: 420, ate: 90, v: 0.9 }); tom({ t: 0.95, f: 95, ate: 48, dur: 0.35, v: 0.6 }); },
    trovao() { chiado({ dur: 0.18, f: 2400, v: 0.6, q: 0.5 }); chiado({ t: 0.05, dur: 3.2, tipo: "lowpass", f: 380, ate: 50, v: 1.1, a: 0.05 }); chiado({ t: 0.9, dur: 2.2, tipo: "lowpass", f: 200, ate: 45, v: 0.8, a: 0.3 }); },
    tambor() { [0, 0.34, 0.68, 0.85, 1.02].forEach((t, i) => { tom({ t, f: 130, ate: 52, dur: 0.4, v: i === 4 ? 0.95 : 0.7 }); chiado({ t, dur: 0.06, tipo: "lowpass", f: 900, v: 0.4 }); }); },
    moedas() { for (let i = 0; i < 8; i++) { const t = i * 0.06 + Math.random() * 0.05, f = 3200 + Math.random() * 2200; tom({ t, f, dur: 0.22, tipo: "triangle", v: 0.14 }); tom({ t, f: f * 1.52, dur: 0.14, v: 0.08 }); } },
    magia() { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => { tom({ t: i * 0.08, f, dur: 0.9, v: 0.14 }); tom({ t: i * 0.08 + 0.02, f: f * 2.01, dur: 0.5, v: 0.05 }); }); chiado({ dur: 1.1, f: 2000, ate: 9000, q: 3, v: 0.12, a: 0.4 }); },
    rugido() { [68, 74, 101].forEach((f) => tom({ f: f * 1.4, ate: f * 0.7, dur: 1.7, tipo: "sawtooth", v: 0.24, a: 0.18 })); chiado({ dur: 1.7, tipo: "lowpass", f: 1100, ate: 220, v: 0.8, a: 0.2 }); },
    sino() { [220, 442, 663, 921, 1330].forEach((f, i) => tom({ f, dur: 3.2 - i * 0.45, v: 0.26 / (i * 0.6 + 1) })); },
    passos() { for (let i = 0; i < 6; i++) { chiado({ t: i * 0.42, dur: 0.12, tipo: "lowpass", f: i % 2 ? 520 : 620, ate: 120, v: 0.75 }); chiado({ t: i * 0.42 + 0.09, dur: 0.07, tipo: "lowpass", f: 900, v: 0.22 }); } },
    vitoria() { [[392, 0], [392, 0.15], [392, 0.3], [523, 0.45], [659, 0.9], [784, 1.2]].forEach(([f, t], i) => { const d = i < 3 ? 0.14 : i === 5 ? 1.2 : 0.42; tom({ t, f, dur: d, tipo: "sawtooth", v: 0.13, a: 0.02 }); tom({ t, f: f * 1.5, dur: d, tipo: "triangle", v: 0.1, a: 0.02 }); }); },
    dados(n) { for (let i = 0; i < Math.min(14, 4 + n * 2); i++) { const t = 0.12 + Math.pow(i / 14, 0.8) * 1.15 + Math.random() * 0.05, v = 0.5 * (1 - t / 1.8); chiado({ t, dur: 0.035, f: 1500 + Math.random() * 1800, q: 2.5, v }); tom({ t, f: 320 + Math.random() * 200, ate: 170, dur: 0.05, tipo: "triangle", v: v * 0.55 }); } },
    vez() { tom({ f: 660, dur: 0.35, v: 0.22 }); tom({ t: 0.16, f: 990, dur: 0.6, v: 0.22 }); },
  };
  function efeito(nome, n) { if (ac && volume > 0 && EF[nome]) quandoTocar(() => EF[nome](n || 1)); }
  // Para a pessoa conferir o aparelho: true só quando o relógio do som andou de verdade.
  async function testar() {
    ligar(); if (!ac) return false;
    const a = ac; if (!(await quandoTocar(EF.sino))) return false;
    const t = a.currentTime; await new Promise((s) => setTimeout(s, 350)); return a.state === "running" && a.currentTime > t;
  }

  // ---------- YouTube ----------
  let api = null;
  function carregar() {
    if (!api) api = new Promise((ok, erro) => {
      if (window.YT && window.YT.Player) return ok();
      window.onYouTubeIframeAPIReady = ok;
      const s = document.createElement("script"); s.src = "https://www.youtube.com/iframe_api"; s.onerror = () => { api = null; erro(new Error("O YouTube não abriu neste aparelho.")); }; document.head.append(s);
    });
    return api;
  }
  class Trilha {
    constructor(caixa, op) { this.caixa = caixa; this.op = op; this.volume = guardado("tavola-vol-trilha", 60); this.estado = null; }
    async aplicar(a, agora) {
      this.estado = a; this.agora = agora; this.proibido = false;
      if (!a || !a.video) { clearTimeout(this.t); if (this.p) { try { this.p.destroy(); } catch (_) { /* já saiu */ } this.p = null; this.video = null; trilhaToca = false; } this.caixa.replaceChildren(); this.op.situacao("vazia"); return; }
      try { await carregar(); } catch (e) { return this.op.situacao("erro", e.message); }
      if (this.estado !== a) return;
      if (!this.p) {
        const alvo = document.createElement("div"); this.caixa.replaceChildren(alvo); this.pronto = false; this.video = a.video;
        this.p = new window.YT.Player(alvo, { width: "100%", height: "100%", videoId: a.video, host: "https://www.youtube-nocookie.com", playerVars: { playsinline: 1, rel: 0, origin: location.origin },
          events: {
            onReady: () => { this.pronto = true; this.p.setVolume(this.volume); this.ajustar(); },
            onStateChange: (e) => { trilhaToca = e.data === 1 || e.data === 3; if (mudo) { if (trilhaToca) mudo.pause(); else if (!document.hidden) furarSilencioso(); } if (e.data === 0 && this.estado && this.estado.tocando) { if (this.estado.repetir) { this.p.seekTo(0, true); this.p.playVideo(); } else this.acabou(); } if (e.data === 1) { clearTimeout(this.t); this.op.situacao("tocando", (this.p.getVideoData() || {}).title); if (this.estado && !this.estado.tocando) this.p.pauseVideo(); } },
            onAutoplayBlocked: () => { if (!this.p || !this.estado || !this.estado.tocando) return; clearTimeout(this.t); this.op.situacao("bloqueada"); },
            onError: (e) => { clearTimeout(this.t); trilhaToca = false; this.proibido = [2, 100, 101, 150].includes(e.data); this.op.situacao("erro", { 2: "Esse link do YouTube não está certo.", 100: "Esse vídeo foi removido ou é particular.", 101: "O dono desse vídeo não deixa tocar fora do YouTube. Tente outro link.", 150: "O dono desse vídeo não deixa tocar fora do YouTube. Tente outro link." }[e.data] || `O YouTube não conseguiu tocar esse vídeo (erro ${e.data}). Tente outro link.`); },
          } });
      } else if (this.pronto) this.ajustar();
    }
    posicao() { const a = this.estado; return a.pos + (a.tocando ? Math.max(0, this.agora() - a.em) / 1000 : 0); }
    acabou() { clearTimeout(this.t); this.op.situacao("acabou", (this.p.getVideoData() || {}).title); }
    ajustar() {
      const a = this.estado; if (!a || !this.p || !this.pronto || this.proibido) return;
      let alvo = this.posicao(); const dur = this.p.getDuration() || 0; if (dur && a.repetir) alvo %= dur;
      if (dur && !a.repetir && a.tocando && this.video === a.video && alvo >= dur) { this.p.pauseVideo(); return this.acabou(); }
      if (this.video !== a.video) { this.video = a.video; this.p[a.tocando ? "loadVideoById" : "cueVideoById"]({ videoId: a.video, startSeconds: alvo }); }
      else { if (Math.abs((this.p.getCurrentTime() || 0) - alvo) > 3) this.p.seekTo(alvo, true); this.p[a.tocando ? "playVideo" : "pauseVideo"](); }
      this.op.situacao(a.tocando ? "carregando" : "pausada", (this.p.getVideoData() || {}).title);
      clearTimeout(this.t); if (a.tocando) this.t = setTimeout(() => { if (!this.p || !this.p.getPlayerState) return; const q = this.p.getPlayerState(); if (q === 0 && !a.repetir) this.acabou(); else if (q !== 1 && q !== 3) this.op.situacao("bloqueada"); }, 4000);
    }
    tocarAqui() { if (this.p && this.pronto) { this.p.playVideo(); this.ajustar(); } }
    onde() { return this.p && this.pronto ? this.p.getCurrentTime() || 0 : 0; }
    volumeDe(v) { this.volume = v; guardar("tavola-vol-trilha", v); if (this.p && this.pronto) { this.p.setVolume(v); if (v > 0) this.p.unMute(); else this.p.mute(); } }
  }
  function idDoLink(t) {
    t = String(t || "").trim(); if (/^[\w-]{11}$/.test(t)) return t;
    const m = /(?:youtu\.be\/|[?&]v=|\/(?:embed|shorts|live|v)\/)([\w-]{11})(?![\w-])/.exec(t); return m ? m[1] : null;
  }
  raiz.Som = { IOS, ligar, voltar, dormir, testar, get noSilencioso() { return !!noSilencioso; }, tocarNoSilencioso, efeito, Trilha, idDoLink, get volume() { return volume; }, set volume(v) { volume = v; guardar("tavola-vol-efeitos", v); if (saida) saida.gain.value = v; } };
})(window);
