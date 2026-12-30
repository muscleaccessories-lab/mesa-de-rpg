/* Rede da mesa. O aparelho do mestre é o centro: cada jogador fala só com ele.
   Caminho principal: conexão direta (WebRTC). Reserva: servidores MQTT públicos.
   Tudo vai cifrado (AES-GCM) com uma chave que só o mestre e aquele jogador têm,
   então nem o servidor nem os outros jogadores leem o chat privado. */
(function (raiz) {
  "use strict";
  const LETRAS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sem I, O, 0 e 1
  const PEDACO = 18000, LIMITE_MSG = 9e6;
  const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const pq = new URLSearchParams(location.search);
  const SERVIDORES = local && pq.get("servidor") ? pq.get("servidor").split(",")
    : ["wss://broker.emqx.io:8084/mqtt", "wss://broker.hivemq.com:8884/mqtt", "wss://test.mosquitto.org:8081/mqtt"];
  const SEM_DIRETA = local && pq.get("direta") === "0";
  const enc = new TextEncoder(), dec = new TextDecoder();
  const sub = crypto.subtle;
  const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
  const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b)));
  const deB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const sorte = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));

  function criarCodigo() { return [...crypto.getRandomValues(new Uint8Array(8))].map((x) => LETRAS[x % 32]).join(""); }
  function limparCodigo(c) { return String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8); }

  async function criarIdentidade() {
    const par = await sub.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
    return { priv: await sub.exportKey("jwk", par.privateKey), pub: b64(await sub.exportKey("raw", par.publicKey)) };
  }
  const pidDe = async (pub) => hex(await sub.digest("SHA-256", deB64(pub))).slice(0, 16);

  class Base {
    constructor(codigo, identidade) {
      this.codigo = codigo; this.eu = identidade; this.clientes = []; this.vistos = new Set(); this.partes = new Map();
      this.ouvintes = {}; this.sessao = sorte(4); this.conta = 0; this.fechada = false;
    }
    on(e, f) { this.ouvintes[e] = f; return this; }
    emitir(e, ...x) { if (this.ouvintes[e]) this.ouvintes[e](...x); }
    async preparar() {
      // O nome do canal também sai da conta lenta: quem espia o servidor não consegue testar códigos depressa.
      const m = await sub.importKey("raw", enc.encode(this.codigo), "PBKDF2", false, ["deriveKey", "deriveBits"]);
      this.topico = "tavola/" + hex(await sub.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode("tavola-topico"), iterations: 200000 }, m, 128));
      this.chaveSala = await sub.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode("tavola-sala"), iterations: 200000 }, m, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
      this.priv = await sub.importKey("jwk", this.eu.priv, { name: "ECDH", namedCurve: "P-256" }, false, ["deriveBits"]);
    }
    async chavePar(pub) {
      const outra = await sub.importKey("raw", deB64(pub), { name: "ECDH", namedCurve: "P-256" }, false, []);
      const bits = await sub.deriveBits({ name: "ECDH", public: outra }, this.priv, 256);
      const h = await sub.importKey("raw", bits, "HKDF", false, ["deriveKey"]);
      return sub.deriveKey({ name: "HKDF", hash: "SHA-256", salt: enc.encode(this.codigo), info: enc.encode("tavola-par") }, h, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
    }
    async cifrar(tipo, chave, obj) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const c = new Uint8Array(await sub.encrypt({ name: "AES-GCM", iv, additionalData: new Uint8Array([tipo]) }, chave, enc.encode(JSON.stringify(obj))));
      const r = new Uint8Array(13 + c.length); r[0] = tipo; r.set(iv, 1); r.set(c, 13); return r;
    }
    async abrir(chave, bytes) {
      const claro = await sub.decrypt({ name: "AES-GCM", iv: bytes.slice(1, 13), additionalData: bytes.slice(0, 1) }, chave, bytes.slice(13));
      return JSON.parse(dec.decode(claro));
    }
    ligarServidores(assina) {
      for (const url of SERVIDORES) {
        const c = raiz.mqtt.connect(url, { clientId: "tv_" + sorte(8), clean: true, keepalive: 25, reconnectPeriod: 3000, connectTimeout: 9000, protocolVersion: 4 });
        c.on("connect", () => { c.subscribe(assina, { qos: 1 }, () => this.emitir("servidor", this.ligados())); });
        c.on("close", () => this.emitir("servidor", this.ligados()));
        c.on("error", () => {});
        c.on("message", (t, p) => { this.chegou(t, new Uint8Array(p)).catch(() => {}); });
        this.clientes.push(c);
      }
    }
    ligados() { return this.clientes.filter((c) => c.connected).length; }
    publicar(topico, bytes) { for (const c of this.clientes) if (c.connected) c.publish(topico, bytes, { qos: 1 }); }
    acordar() { for (const c of this.clientes) if (!c.connected && !c.disconnecting) { try { c.reconnect(); } catch (_) { /* já está tentando */ } } }

    // Envia por um par {chave, canal, topico}, dividindo o que for grande.
    async enviarPar(par, obj) {
      const f = obj.k === "arq" || obj.k === "sobe" ? "filaArq" : "fila"; // arquivo grande não segura o chat nem os dados
      par[f] = (par[f] || Promise.resolve()).then(() => this._enviar(par, obj)).catch(() => {});
      return par[f];
    }
    async _enviar(par, obj) {
      const s = JSON.stringify(obj), quadros = [];
      if (s.length <= PEDACO) quadros.push(obj);
      else { const g = sorte(6), n = Math.ceil(s.length / PEDACO); for (let i = 0; i < n; i++) quadros.push({ k: "_p", g, i, n, d: s.slice(i * PEDACO, (i + 1) * PEDACO) }); }
      for (const q of quadros) {
        const bytes = await this.cifrar(1, par.chave, { ...q, m: `${this.sessao}.${++this.conta}` });
        const dc = par.canal;
        if (dc && dc.readyState === "open") {
          while (par.canal === dc && dc.readyState === "open" && dc.bufferedAmount > 1e6) await new Promise((r) => setTimeout(r, 30));
          if (par.canal === dc && dc.readyState === "open") { try { dc.send(bytes); continue; } catch (_) { /* usa a reserva */ } }
        }
        this.publicar(par.topico, bytes);
        if (quadros.length > 1) await new Promise((r) => setTimeout(r, 25));
      }
    }
    // O mesmo "olá" chega uma vez por servidor; só o primeiro vale.
    olaRepetido(bytes) { const marca = "o|" + hex(bytes.slice(1, 13)); if (this.vistos.has(marca)) return true; this.vistos.add(marca); return false; }
    // Descarta repetidos (o mesmo quadro chega por mais de um servidor) e junta pedaços.
    receber(par, o) {
      if (typeof o.m !== "string" || o.m.length > 40) return null;
      const marca = par.pid + "|" + o.m;
      if (this.vistos.has(marca)) return null;
      this.vistos.add(marca);
      if (this.vistos.size > 6000) { const it = this.vistos.values(); for (let i = 0; i < 3000; i++) this.vistos.delete(it.next().value); }
      if (o.k !== "_p") return o;
      if (!Number.isInteger(o.n) || !Number.isInteger(o.i) || o.i < 0 || o.i >= o.n || o.n * PEDACO > LIMITE_MSG || typeof o.d !== "string" || o.d.length > PEDACO) return null;
      const g = par.pid + "|" + o.g;
      let p = this.partes.get(g);
      if (!p) {
        const doPar = [...this.partes.keys()].filter((x) => x.startsWith(par.pid + "|"));
        if (doPar.length >= 8) this.partes.delete(doPar[0]);
        p = { n: o.n, tem: 0, d: [] }; this.partes.set(g, p);
      }
      if (p.n !== o.n) return null;
      if (p.d[o.i] == null) { p.d[o.i] = o.d; p.tem++; }
      if (p.tem < p.n) return null;
      this.partes.delete(g);
      return JSON.parse(p.d.join(""));
    }
    novaConexao(par) {
      const pc = new RTCPeerConnection({ iceServers: [{ urls: ["stun:stun.l.google.com:19302", "stun:stun.cloudflare.com:3478"] }] });
      par.pc = pc;
      pc.onconnectionstatechange = () => { if (["failed", "closed"].includes(pc.connectionState) && par.pc === pc) { par.canal = null; this.emitir("caminho", par.pid); } };
      return pc;
    }
    usarCanal(par, dc) {
      dc.binaryType = "arraybuffer";
      dc.onopen = () => { par.canal = dc; this.emitir("caminho", par.pid); };
      dc.onclose = () => { if (par.canal === dc) { par.canal = null; this.emitir("caminho", par.pid); } };
      dc.onmessage = (ev) => { this.doPar(par, new Uint8Array(ev.data)).catch(() => {}); };
    }
    esperarGelo(pc) {
      return new Promise((ok) => {
        if (pc.iceGatheringState === "complete") return ok();
        const t = setTimeout(ok, 2500);
        pc.addEventListener("icegatheringstatechange", () => { if (pc.iceGatheringState === "complete") { clearTimeout(t); ok(); } });
      });
    }
    fechar() {
      this.fechada = true; clearInterval(this.relogio);
      for (const c of this.clientes) c.end(true);
      for (const p of this.pares ? this.pares.values() : [this.par]) if (p && p.pc) p.pc.close();
    }
  }

  class Anfitriao extends Base {
    constructor(codigo, identidade) { super(codigo, identidade); this.pares = new Map(); }
    async iniciar() {
      await this.preparar();
      this.ligarServidores(this.topico + "/h/+");
      this.relogio = setInterval(() => this.conferir(), 5000);
      this.selo = (await pidDe(this.eu.pub));
      return this;
    }
    async chegou(topico, bytes) {
      const pid = topico.split("/").pop();
      if (!/^[a-f0-9]{16}$/.test(pid) || bytes.length < 30) return;
      if (bytes[0] === 0) {
        if (this.olaRepetido(bytes)) return;
        const o = await this.abrir(this.chaveSala, bytes);
        if (o.k !== "ola" || (await pidDe(o.pub)) !== pid) return;
        let par = this.pares.get(pid);
        if (!par) {
          if (this.pares.size >= 40) return;
          const chave = await this.chavePar(o.pub);
          par = this.pares.get(pid) || { pid, chave, topico: `${this.topico}/p/${pid}`, ultimo: 0, online: false };
          this.pares.set(pid, par);
        }
        this.publicar(par.topico, await this.cifrar(0, this.chaveSala, { k: "ola", pub: this.eu.pub }));
        return;
      }
      const par = this.pares.get(pid);
      if (par) await this.doPar(par, bytes, true);
    }
    async doPar(par, bytes, reserva) {
      const o = this.receber(par, await this.abrir(par.chave, bytes));
      par.ultimo = Date.now();
      if (!o) return;
      if (o.k === "oi" && reserva && par.canal) { const v = par.canal; par.canal = null; try { v.close(); } catch (_) { /* já estava fechado */ } } // chegou pela reserva: o canal direto antigo morreu ou é de outra aba
      if (o.k === "rtc") return this.responder(par, o);
      if (!par.online && o.k !== "oi") { this.enviarPar(par, { k: "quem" }); return; }
      this.emitir("mensagem", par.pid, o);
    }
    async responder(par, o) {
      if (SEM_DIRETA || typeof RTCPeerConnection === "undefined") return;
      if (par.pc) { const v = par.pc; par.pc = null; par.canal = null; v.close(); }
      const pc = this.novaConexao(par);
      pc.ondatachannel = (ev) => this.usarCanal(par, ev.channel);
      await pc.setRemoteDescription({ type: "offer", sdp: o.sdp });
      await pc.setLocalDescription(await pc.createAnswer());
      await this.esperarGelo(pc);
      this.enviarPar(par, { k: "rtc", sdp: pc.localDescription.sdp });
    }
    enviar(pid, obj) { const p = this.pares.get(pid); if (p) return this.enviarPar(p, obj); }
    marcar(pid, on) { const p = this.pares.get(pid); if (p) p.online = on; }
    esquecer(pid) { const p = this.pares.get(pid); if (p) { p.online = false; setTimeout(() => { if (p.pc) p.pc.close(); this.pares.delete(pid); }, 1500); } }
    conferir() {
      for (const p of this.pares.values()) if (p.online && Date.now() - p.ultimo > 17000) { p.online = false; this.emitir("sumiu", p.pid); }
      this.emitir("batida");
    }
    direto(pid) { const p = this.pares.get(pid); return !!(p && p.canal); }
  }

  class Convidado extends Base {
    constructor(codigo, identidade, selo) { super(codigo, identidade); this.selo = selo || null; this.par = null; this.visto = 0; this.tentativas = 0; }
    async iniciar() {
      await this.preparar();
      this.pid = await pidDe(this.eu.pub);
      this.meu = `${this.topico}/p/${this.pid}`; this.dele = `${this.topico}/h/${this.pid}`;
      this.ligarServidores(this.meu);
      for (const c of this.clientes) c.on("connect", () => setTimeout(() => { if (!this.vivo()) this.ola(); }, 150));
      this.relogio = setInterval(() => this.conferir(), 4000);
      return this;
    }
    vivo() { return !!this.par && Date.now() - this.visto < 15000; }
    ola() {
      if (this.tOla || this.fechada) return;
      this.tOla = setTimeout(async () => { this.tOla = null; this.ultimoOla = Date.now(); if (!this.fechada) this.publicar(this.dele, await this.cifrar(0, this.chaveSala, { k: "ola", pub: this.eu.pub })); }, Math.max(0, 1500 - (Date.now() - (this.ultimoOla || 0))));
    }
    async chegou(_t, bytes) {
      if (bytes.length < 30) return;
      if (bytes[0] === 0) {
        if (this.olaRepetido(bytes)) return;
        const o = await this.abrir(this.chaveSala, bytes);
        if (o.k !== "ola") return;
        const selo = await pidDe(o.pub);
        if (this.selo && this.selo !== selo) { if (!this.vivo()) this.emitir("falso"); return; }
        this.selo = selo;
        if (!this.par) {
          const chave = await this.chavePar(o.pub);
          if (!this.par) this.par = { pid: "h", chave, topico: this.dele };
        }
        this.emitir("pronto");
        return;
      }
      if (this.par) await this.doPar(this.par, bytes);
    }
    async doPar(par, bytes) {
      const o = this.receber(par, await this.abrir(par.chave, bytes));
      const antes = this.vivo(); this.visto = Date.now();
      if (!antes) this.emitir("caminho");
      if (!o) return;
      if (o.k === "rtc") { if (par.pc && par.pc.signalingState === "have-local-offer") await par.pc.setRemoteDescription({ type: "answer", sdp: o.sdp }); return; }
      if (o.k === "quem") return this.emitir("pronto");
      this.emitir("mensagem", o);
    }
    async oferecer() {
      const par = this.par;
      if (SEM_DIRETA || !par || par.canal || this.oferecendo || this.tentativas >= 6 || typeof RTCPeerConnection === "undefined") return;
      this.oferecendo = true; this.tentativas++;
      try {
        if (par.pc) { const v = par.pc; par.pc = null; v.close(); }
        const pc = this.novaConexao(par);
        this.usarCanal(par, pc.createDataChannel("mesa", { ordered: true }));
        await pc.setLocalDescription(await pc.createOffer());
        await this.esperarGelo(pc);
        await this.enviarPar(par, { k: "rtc", sdp: pc.localDescription.sdp });
      } catch (_) { /* segue pela reserva */ }
      setTimeout(() => { this.oferecendo = false; }, 14000);
    }
    enviar(obj) { if (this.par) return this.enviarPar(this.par, obj); }
    conferir() {
      if (!this.vivo()) { this.emitir("caminho"); if (this.par && this.par.canal && Date.now() - this.visto > 20000) { this.par.canal = null; this.tentativas = 0; } this.ola(); return; }
      this.enviar({ k: "vivo" });
      this.oferecer();
    }
    direto() { return !!(this.par && this.par.canal); }
  }

  raiz.Rede = { Anfitriao, Convidado, criarCodigo, limparCodigo, criarIdentidade, pidDe, sorte };
})(window);
