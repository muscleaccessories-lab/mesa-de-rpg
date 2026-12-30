/* Liga as regras (mesa.js) à rede (rede.js). SessaoMestre manda na mesa; SessaoJogador mostra o que recebe.
   As duas têm a mesma cara para a tela: visao, mensagens, pedir(), arquivo(), enviarArquivo(). */
(function (raiz) {
  "use strict";
  const { Mesa } = raiz.MesaRPG, SECOES = ["mesa", "fichas", "mapa", "turnos", "relogios", "audio", "cena"];
  const MAX_ARQUIVO = 4 * 1024 * 1024, MAX_RESERVA = 1.5 * 1024 * 1024, MAX_POR_JOGADOR = 80 * 1024 * 1024;
  const IMAGENS = ["image/jpeg", "image/png", "image/webp", "image/gif"];
  const paraB64 = (buf) => new Promise((ok, erro) => { const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(",") + 1)); r.onerror = erro; r.readAsDataURL(new Blob([buf])); });
  const deB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer;

  class Comum {
    constructor() { this.ouvintes = {}; this.urls = new Map(); this.visao = null; this.mensagens = []; this.desvio = 0; }
    on(e, f) { this.ouvintes[e] = f; return this; }
    emitir(e, ...x) { if (this.ouvintes[e]) this.ouvintes[e](...x); }
    agora() { return Date.now() + this.desvio; }
    fazerUrl(a) {
      // Só imagem comum ganha tipo de imagem; o resto baixa como arquivo e nunca abre como página.
      const img = IMAGENS.includes(a.tipo);
      const r = { url: URL.createObjectURL(new Blob([a.buf], { type: img ? a.tipo : "application/octet-stream" })), imagem: img, nome: a.nome };
      this.urls.set(a.id, Promise.resolve(r)); return r;
    }
  }

  class SessaoMestre extends Comum {
    constructor(estado, identidade) { super(); this.quem = "mestre"; this.mestre = true; this.identidade = identidade; this.mesa = new Mesa(estado); this.online = {}; this.envio = {}; this.conta = 0; this.uso = {}; }
    async iniciar() {
      const e = this.mesa.e;
      this.rede = new raiz.Rede.Anfitriao(e.codigo, this.identidade);
      this.rede.on("mensagem", (pid, o) => this.chegou(pid, o).catch((x) => console.warn("[mesa]", x)))
        .on("sumiu", (pid) => { this.online[pid] = false; this.atualizar(); })
        .on("batida", () => this.batida()).on("servidor", () => this.emitir("rede")).on("caminho", () => this.emitir("rede"));
      this.atualizar();
      await this.rede.iniciar();
      this.selo = this.rede.selo; this.emitir("rede");
    }
    situacao() { const n = this.rede ? this.rede.ligados() : 0; return n ? { ok: true, texto: "Mesa aberta" } : { ok: false, texto: "Sem conexão, tentando de novo…" }; }
    direto(pid) { return this.rede && this.rede.direto(pid); }

    pedir(a) {
      try { this.eventos(this.mesa.aplicar("mestre", a), "mestre"); this.atualizar(); return Promise.resolve(true); }
      catch (x) { if (!(x instanceof raiz.MesaRPG.Recusa)) console.error(x); return Promise.reject(x instanceof raiz.MesaRPG.Recusa ? x : new Error("Algo deu errado. Tente de novo.")); }
    }
    eventos(l, autor) {
      for (const ev of l) {
        if (ev.para) { if (ev.para === "mestre") this.emitir("evento", ev); else this.rede.enviar(ev.para, { k: "ev", ev }); continue; }
        this.emitir("evento", ev, autor);
        for (const pid of this.ligados()) this.rede.enviar(pid, { k: "ev", ev });
      }
    }
    ligados() { return Object.keys(this.online).filter((p) => this.online[p]); }
    atualizar() {
      this.visao = this.mesa.visao("mestre", this.online); this.mensagens = this.mesa.e.chat;
      this.emitir("mudou");
      for (const pid of this.ligados()) this.sincronizar(pid);
      clearTimeout(this.tSalvar); this.tSalvar = setTimeout(() => this.salvar(), 350);
    }
    async salvar() {
      clearTimeout(this.tSalvar);
      try { await raiz.Guarda.por("mesas", this.mesa.e.codigo, { estado: this.mesa.e, identidade: this.identidade, em: Date.now() }); this.falhou = 0; }
      catch (_) { if (Date.now() - (this.falhou || 0) > 180000) { this.falhou = Date.now(); this.emitir("recado", "Não consegui salvar neste aparelho. Baixe uma cópia da mesa no Escudo."); } }
    }
    sincronizar(pid) {
      const c = this.envio[pid]; if (!c) return;
      const v = this.mesa.visao(pid, this.online);
      for (const s of SECOES) { const j = JSON.stringify(v[s]); if (!c.secs[s] || c.secs[s].j !== j) { c.secs[s] = { j, v: ++this.conta }; this.rede.enviar(pid, { k: "sec", s, v: this.conta, d: v[s], t: Date.now() }); } }
      const ms = this.mesa.mensagens(pid, c.chat);
      if (ms.length) { this.rede.enviar(pid, { k: "chat", ant: c.chat, ms }); c.chat = ms[ms.length - 1].n; }
    }
    batida() {
      for (const pid of this.ligados()) { const c = this.envio[pid], vs = {}; for (const s of SECOES) vs[s] = c.secs[s] && c.secs[s].v; this.rede.enviar(pid, { k: "vivo", t: Date.now(), ult: this.mesa.ultimaPara(pid), vs }); }
    }
    async chegou(pid, o) {
      const e = this.mesa.e;
      if (o.k === "oi") {
        let novo;
        try { novo = this.mesa.entrar(pid, o.nome); } catch (x) { this.rede.enviar(pid, { k: "recusado", t: x.message }); return; }
        const max = Number(o.max) || 0, ult = this.mesa.ultimaPara(pid), zera = max > ult;
        this.envio[pid] = { secs: {}, chat: zera ? 0 : max }; this.online[pid] = true; this.rede.marcar(pid, true);
        this.rede.enviar(pid, { k: "bemvindo", zera, ult, t: Date.now() });
        this.atualizar();
        if (novo) this.emitir("chegouAlguem", pid);
        return;
      }
      if (!e.jogadores[pid] || !this.envio[pid]) { this.rede.enviar(pid, { k: "quem" }); return; }
      if (!this.online[pid]) { this.online[pid] = true; this.rede.marcar(pid, true); this.atualizar(); }
      if (o.k === "acao") {
        try { this.eventos(this.mesa.aplicar(pid, o.a), pid); this.rede.enviar(pid, { k: "feito", r: o.r }); this.atualizar(); }
        catch (x) { const boa = x instanceof raiz.MesaRPG.Recusa; if (!boa) console.error(x); this.rede.enviar(pid, { k: "erro", r: o.r, t: boa ? x.message : "Algo deu errado. Tente de novo." }); this.atualizar(); }
      } else if (o.k === "pedeSec") { for (const s of Array.isArray(o.ss) ? o.ss : []) if (SECOES.includes(s)) delete this.envio[pid].secs[s]; this.sincronizar(pid); }
      else if (o.k === "pedeChat") { this.envio[pid].chat = Math.max(0, Number(o.desde) || 0); this.sincronizar(pid); }
      else if (o.k === "sobe") {
        const nao = (t) => this.rede.enviar(pid, { k: "erro", r: o.r, t });
        if (!/^[a-f0-9]{32}$/.test(o.id) || typeof o.d !== "string" || o.d.length > MAX_ARQUIVO * 1.4) return nao("Arquivo inválido ou grande demais.");
        this.uso[pid] = (this.uso[pid] || 0) + o.d.length;
        if (this.uso[pid] > MAX_POR_JOGADOR) return nao("Você já enviou arquivos demais nesta sessão.");
        if (!(await raiz.Guarda.ler("arquivos", o.id))) await raiz.Guarda.por("arquivos", o.id, { id: o.id, nome: String(o.nome || "arquivo").slice(0, 120), tipo: String(o.tipo || "").slice(0, 80), buf: deB64(o.d) });
        this.rede.enviar(pid, { k: "feito", r: o.r });
      } else if (o.k === "pedeArq") {
        const a = this.mesa.podeVerArquivo(pid, String(o.id)) ? await raiz.Guarda.ler("arquivos", o.id) : null;
        this.rede.enviar(pid, a ? { k: "arq", id: a.id, nome: a.nome, tipo: a.tipo, d: await paraB64(a.buf) } : { k: "semArq", id: o.id });
      }
    }
    async enviarArquivo(f) { if (f.buf.byteLength > MAX_ARQUIVO) throw new Error("O limite é de 4 MB por arquivo."); await raiz.Guarda.por("arquivos", f.id, f); this.fazerUrl(f); return { id: f.id, nome: f.nome, tipo: f.tipo, tam: f.buf.byteLength }; }
    arquivo(id) {
      if (!this.urls.has(id)) this.urls.set(id, raiz.Guarda.ler("arquivos", id).then((a) => { if (!a) { this.urls.delete(id); throw new Error("Arquivo não encontrado neste aparelho."); } return this.fazerUrl(a); }));
      return this.urls.get(id);
    }
    remover(pid) { this.rede.enviar(pid, { k: "recusado", t: "O mestre retirou você desta mesa." }); this.online[pid] = false; delete this.envio[pid]; this.rede.esquecer(pid); }
    async copia() {
      const ids = this.mesa.arquivosEmUso(), arquivos = [];
      for (const id of ids) { const a = await raiz.Guarda.ler("arquivos", id); if (a) arquivos.push({ id: a.id, nome: a.nome, tipo: a.tipo, d: await paraB64(a.buf) }); }
      return JSON.stringify({ tavola: 1, em: Date.now(), estado: this.mesa.e, identidade: this.identidade, arquivos });
    }
    static async abrirCopia(texto, trocar) {
      let c; try { c = JSON.parse(texto); } catch (_) { throw new Error("Esse arquivo não é uma cópia de mesa da Távola."); }
      if (!c || c.tavola !== 1 || !c.estado || !c.estado.codigo || !c.identidade || !raiz.Sistemas.obter(c.estado.sistemaId)) throw new Error("Esse arquivo não é uma cópia de mesa da Távola.");
      const ja = await raiz.Guarda.ler("mesas", c.estado.codigo);
      if (ja && !(await trocar(ja, c.em))) return null;
      for (const a of c.arquivos || []) if (/^[a-f0-9]{32}$/.test(a.id)) await raiz.Guarda.por("arquivos", a.id, { id: a.id, nome: a.nome, tipo: a.tipo, buf: deB64(a.d) });
      await raiz.Guarda.por("mesas", c.estado.codigo, { estado: c.estado, identidade: c.identidade, em: Date.now() });
      return c.estado.codigo;
    }
    async sair() { if (this.rede) this.rede.fechar(); await this.salvar(); }
  }

  class SessaoJogador extends Comum {
    constructor(codigo, identidade, nome, selo) { super(); this.codigo = codigo; this.identidade = identidade; this.nome = nome; this.selo = selo; this.mestre = false; this.parcial = {}; this.vs = {}; this.espera = new Map(); this.contaR = 0; this.esperaArq = new Map(); }
    async iniciar() {
      this.rede = new raiz.Rede.Convidado(this.codigo, this.identidade, this.selo);
      this.rede.on("pronto", () => this.oi()).on("mensagem", (o) => this.chegou(o)).on("caminho", () => this.emitir("rede")).on("servidor", () => this.emitir("rede"))
        .on("falso", () => { if (Date.now() - (this.falso || 0) > 60000) { this.falso = Date.now(); this.emitir("recado", "Alguém tentou se passar pelo mestre desta mesa e foi ignorado. Esperando o mestre de verdade."); } });
      await this.rede.iniciar(); this.quem = this.rede.pid; this.emitir("rede");
    }
    max() { return this.mensagens.length ? this.mensagens[this.mensagens.length - 1].n : 0; }
    oi() { if (Date.now() - (this.ultimoOi || 0) < 1000) return; this.ultimoOi = Date.now(); this.vs = {}; this.rede.enviar({ k: "oi", nome: this.nome, max: this.max() }); }
    situacao() {
      if (this.rede && this.rede.vivo()) return { ok: true, texto: this.rede.direto() ? "Conectado direto ao mestre" : "Conectado pela reserva" };
      return { ok: false, texto: !this.rede || !this.rede.ligados() ? "Sem conexão, tentando de novo…" : this.visao ? "Mestre fora do ar, esperando…" : "Procurando o mestre…" };
    }
    direto() { return this.rede && this.rede.direto(); }
    chegou(o) {
      if (o.t && typeof o.t === "number") this.desvio = o.t - Date.now();
      if (o.k === "recusado") return this.emitir("recusado", o.t);
      if (o.k === "bemvindo") { this.historia = Number(o.ult) || 0; if (o.zera) { this.mensagens = []; this.emitir("zerou"); } this.vs = {}; this.emitir("selo", this.rede.selo); return; }
      if (o.k === "sec") {
        if (!SECOES.includes(o.s) || (this.vs[o.s] || 0) >= o.v) return;
        this.vs[o.s] = o.v; this.parcial[o.s] = o.d;
        if (SECOES.every((s) => s in this.parcial)) { this.visao = { ...this.parcial }; this.emitir("mudou"); }
      } else if (o.k === "chat") {
        if (o.ant > this.max()) return void this.rede.enviar({ k: "pedeChat", desde: this.max() });
        const m = this.max(), novas = o.ms.filter((x) => x.n > m);
        if (novas.length) { this.mensagens = this.mensagens.concat(novas); this.emitir("mudou"); }
      } else if (o.k === "vivo") {
        const ss = SECOES.filter((s) => (this.vs[s] || 0) < (o.vs[s] || 0)); if (ss.length) this.rede.enviar({ k: "pedeSec", ss });
        if (o.ult > this.max()) this.rede.enviar({ k: "pedeChat", desde: this.max() });
      } else if (o.k === "ev") this.emitir("evento", o.ev);
      else if (o.k === "feito" || o.k === "erro") { const p = this.espera.get(o.r); if (p) { this.espera.delete(o.r); clearTimeout(p.t); if (o.k === "feito") p.ok(true); else p.erro(new Error(o.t)); } }
      else if (o.k === "arq") { const p = this.esperaArq.get(o.id); if (p) { this.esperaArq.delete(o.id); clearTimeout(p.t); p.ok(this.fazerUrl({ id: o.id, nome: o.nome, tipo: o.tipo, buf: deB64(o.d) })); } }
      else if (o.k === "semArq") { const p = this.esperaArq.get(o.id); if (p) { this.esperaArq.delete(o.id); clearTimeout(p.t); p.erro(new Error("O mestre não tem mais esse arquivo.")); } }
    }
    mandar(obj, prazo) {
      const r = ++this.contaR;
      if (!this.rede || !this.rede.vivo()) return Promise.reject(new Error("Sem contato com o mestre agora. Espere reconectar."));
      return new Promise((ok, erro) => { this.espera.set(r, { ok, erro, t: setTimeout(() => { this.espera.delete(r); erro(new Error("O mestre não respondeu. Confira a conexão.")); }, prazo) }); this.rede.enviar({ ...obj, r }); });
    }
    pedir(a) { return this.mandar({ k: "acao", a }, 12000); }
    async enviarArquivo(f) {
      const tam = f.buf.byteLength;
      if (tam > MAX_ARQUIVO) throw new Error("O limite é de 4 MB por arquivo.");
      if (tam > MAX_RESERVA && !this.direto()) throw new Error("A conexão está pela reserva. Por ela o limite é de 1,5 MB por arquivo.");
      await this.mandar({ k: "sobe", id: f.id, nome: f.nome, tipo: f.tipo, d: await paraB64(f.buf) }, 90000);
      this.fazerUrl(f); return { id: f.id, nome: f.nome, tipo: f.tipo, tam };
    }
    arquivo(id) {
      if (!this.urls.has(id)) {
        const p = new Promise((ok, erro) => { this.esperaArq.set(id, { ok, erro, t: setTimeout(() => { this.esperaArq.delete(id); erro(new Error("O arquivo demorou demais para chegar.")); }, 90000) }); this.rede.enviar({ k: "pedeArq", id }); });
        this.urls.set(id, p); p.catch(() => { if (this.urls.get(id) === p) this.urls.delete(id); });
      }
      return this.urls.get(id);
    }
    async sair() { if (this.rede) this.rede.fechar(); }
  }
  raiz.Sessao = { SessaoMestre, SessaoJogador, IMAGENS };
})(window);
