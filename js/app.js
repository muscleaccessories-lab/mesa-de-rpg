/* Telas da Távola. Todo texto vindo de outras pessoas entra por textContent, nunca como HTML. */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const { FUNDOS, EFEITOS, LADO } = window.MesaRPG;
  const larga = matchMedia("(min-width: 900px)");
  let S = null, palco = null, mapa = null, trilha = null, trava = null;
  const ui = { aba: "mesa", canal: "geral", fid: null, parteFicha: "ficha", lidas: {}, busca: "", ultimaRolagem: 0, acordo: null, dados: { itens: {}, mod: 0, livre: "", ver: "geral", aberta: null, vars: {} }, videoTitulo: "", som: "vazia", somErro: "" };

  // ---------- montagem de elementos ----------
  function h(tag, p, ...filhos) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(p || {})) {
      if (v == null || v === false) continue;
      if (k === "class") e.className = v; else if (k === "estilo") { for (const [c, x] of Object.entries(v)) e.style.setProperty(c, x); }
      else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else if (k === "dados") Object.assign(e.dataset, v);
      else if (["value", "checked", "selected", "disabled", "textContent"].includes(k)) e[k] = v; else e.setAttribute(k, v === true ? "" : v);
    }
    e.append(...filhos.flat(3).filter((x) => x != null && x !== false)); return e;
  }
  // Desenhos próprios: os que começam com = ou ! são figuras cheias (! tem partes vazadas); os outros são traço.
  const TRACOS = {
    mesa: "=M2 6.500 12 3l10 3.500L12 10zM4 9.300l3 1V19l-1.700 2H4zM17 10.300l3-1V21h-1.300L17 19z", chat: "!M3 3.500h18v13H11.500L6 21.500v-5H3zM6.500 7.300v1.600h11V7.300zM6.500 11.100v1.600h7v-1.600z", ficha: "!M6 2.500h12.500V18a3.500 3.500 0 0 1-3.500 3.500H6zM8.500 6.500v1.600H16V6.500zM8.500 10.300v1.600H16v-1.600zM8.500 14.100v1.600H13v-1.600z",
    som: "=M8.500 4.500 20 2.500v13.700a3.200 3.200 0 1 1-2.400-3.100V7.200l-6.700 1.200v10.400a3.200 3.200 0 1 1-2.400-3.100z", escudo: "!M12 2 4 5v6.500c0 5 3.300 8.500 8 10.500 4.700-2 8-5.500 8-10.500V5zM12 4.900v14.200c-3.200-1.600-5.300-4-5.300-7.600V6.900z",
    d20: "M12 2.5 20.5 7.3v9.4L12 21.5l-8.500-4.8V7.3zM12 2.5 7 15.500h10zM3.5 7.3 7 15.500l5 6 5-6 3.5-8.200", clipe: "M19 11.500l-7.500 7.500a4.600 4.600 0 0 1-6.500-6.500l8-8a3 3 0 0 1 4.300 4.300l-7.800 7.800a1.500 1.500 0 0 1-2.100-2.100l7-7",
    enviar: "=M1.500 8.500h4.600l2.200 2h6.200V6.800l8 5.200-8 5.200v-3.700H8.300l-2.200 2H1.500L4 12z", mao: "=M12 2.300a4.100 4.100 0 0 1 2.700 7.200c1.500.3 1.500 1.900.2 2.200.3 2.800 1.500 4.700 3.600 6.300h-13c2.100-1.600 3.300-3.500 3.600-6.300-1.300-.3-1.300-1.900.2-2.200A4.100 4.100 0 0 1 12 2.300zM4.800 19.300h14.400V22H4.800z",
    abrir: "=M12.300 1.500c.8 2.700 4.200 4 4.200 7.300a4.500 4.500 0 0 1-9 0c0-1.700.9-2.700 1.600-3.800.2 1.100.6 1.700 1.200 2 0-2 .8-4 2-5.500zM8.300 14.200h7.400l-.9 2.500H9.200zM9.700 17.700h4.600l-1.100 4.800h-2.400z", cobrir: "=M7 19a4.800 4.800 0 0 1-.7-9.500 6.200 6.200 0 0 1 11.800-1A5.300 5.300 0 0 1 17.500 19z",
    medir: "=M10.900 1.500h2.200v1.700a2.500 2.500 0 0 1 .7 4l1.600 5h2.100v1.900H16l2.300 6.900.1 2-1.500-1.400L14 14.100h-4l-2.900 7.500L5.600 23l.1-2L8 14.100H6.500v-1.900h2.100l1.600-5a2.500 2.500 0 0 1 .7-4zM12 8l-1.400 4.200h2.800z", apontar: "=M4.500 1.500h2.200v21H4.500zM8 3.300c4-2 7 2.200 13 .2l-3.200 4.400 3.200 4.400c-6 2-9-2.200-13-.2z", encaixar: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",
    fechar: "M6 6l12 12M18 6 6 18", mais: "M12 5v14M5 12h14", menos: "M5 12h14", lixo: "!M9.500 2.500h5l.8 2H20v2.200H4V4.500h4.700zM5.500 8h13l-1 14h-11zM8.900 10.300l.5 9.200h1.500l-.4-9.200zM13.600 10.300l-.4 9.200h1.500l.5-9.200z", editar: "!M21.500 1.800C14.800 2 9 5.800 7 12.300L3.600 21.800l1.600.7 2.600-5.700c5.700.2 9.500-2.300 10.900-6.300l-3 .2 3.900-2.300c1-2 1.700-4.300 1.900-6.600zM8.600 14.900c1.700-4 4.400-7.200 8-9.400-2.700 2.700-4.900 5.800-6.600 9.300z", dar: "=M2 9.700h8.500V5.500L18 12l-7.500 6.500v-4.200H2zM19.700 3.500H22v17h-2.300z", tocar: "=M6 3.300v17.400L20.500 12z", pausar: "=M5.800 4H10v16H5.800zM14 4h4.200v16H14z", baixar: "=M10 2.500h4V10h4.800L12 17 5.200 10H10zM4 18.700h16v2.600H4z",
    trocar: "=M6.700 21.500v-13H3.400L8 2.500l4.600 6H9.300v13zM14.700 2.500h2.600v13h3.300l-4.600 6-4.600-6h3.300z", foto: "!M2.500 2.500h19v19h-19zM5 5v14h14V5zM12 6.700a3.100 3.100 0 0 1 1.700 5.700c2.200.5 3.400 2.200 3.600 4.900H6.700c.2-2.700 1.400-4.400 3.600-4.900A3.100 3.100 0 0 1 12 6.700z",
    virar: "=M12 6.500c5.700 0 10 2.200 10 5.200 0 2.300-2.600 4.200-6.400 4.900v2.700L10.800 15.600l4.800-3.800v2.400c2.400-.5 3.900-1.500 3.900-2.500 0-1.500-3.200-2.800-7.500-2.800s-7.500 1.300-7.500 2.800c0 1 1.400 1.900 3.600 2.400v2.400C4.400 15.800 2 14 2 11.700c0-3 4.300-5.200 10-5.200z", inclinar: "!M12 2 22 7.500 12 13 2 7.500zM12 4.900 7.300 7.500 12 10.100l4.700-2.600zM3.800 11.500 12 16l8.200-4.500 1.800 1L12 18.200 2 12.500zM3.800 15.700 12 20.200l8.200-4.500 1.800 1L12 22.400 2 16.700z",
    seta: "=M7.500 3 18 12 7.500 21l3-9z", volta: "=M16.500 3 6 12l10.500 9-3-9z", cadeado: "!M6.800 10V7.300a5.200 5.200 0 0 1 10.400 0V10H19.500v12h-15V10zM9.400 10h5.200V7.300a2.600 2.600 0 0 0-5.200 0zM12 12.900a1.800 1.800 0 0 0-.9 3.400l-.5 3h2.800l-.5-3a1.800 1.800 0 0 0-.9-3.400z", carta: "!M5.500 2h13v20h-13zM7.600 4.100v15.800h8.800V4.100zM12 7.200l3 4.800-3 4.800L9 12z",
  };
  function ico(n) { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("viewBox", "0 0 24 24"); const t = TRACOS[n], cheio = /^[=!]/.test(t); s.setAttribute("class", cheio ? "ico cheio" : "ico"); s.setAttribute("aria-hidden", "true"); const p = document.createElementNS("http://www.w3.org/2000/svg", "path"); p.setAttribute("d", cheio ? t.slice(1) : t); if (t[0] === "!") p.setAttribute("fill-rule", "evenodd"); s.append(p); return s; }
  const bt = (rot, f, p = {}) => h("button", { type: "button", ...p, onclick: f }, p.i ? ico(p.i) : null, rot);
  const btIco = (i, nome, f, p = {}) => h("button", { type: "button", "aria-label": nome, title: nome, ...p, class: "so-ico " + (p.class || ""), onclick: f }, ico(i));
  const campo = (rot, el, p = {}) => h("label", { class: "campo " + (p.class || "") }, h("span", {}, rot), el);
  const iniciais = (n) => { const p = String(n || "?").trim().split(/\s+/); return ((p[0] || "?")[0] + (p.length > 1 ? p[p.length - 1][0] : (p[0][1] || ""))).toUpperCase(); };
  window.iniciais = iniciais;
  const hora = (t) => new Date(t).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  const pesoTam = (t) => (t > 1048576 ? `${(t / 1048576).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(t / 1024))} KB`);
  const vibrar = (p) => { try { if (navigator.vibrate) navigator.vibrate(p); } catch (_) { /* sem vibração */ } };

  function recado(t, tipo) {
    const e = h("div", { class: "recado " + (tipo || "") }, t), d = [...document.querySelectorAll("dialog[open]")].pop();
    let c = $("recados"); if (d) { c = d.querySelector(".recados"); if (!c) { c = h("div", { class: "recados", role: "status" }); d.append(c); } } // a folha aberta fica por cima de tudo, então o recado vai dentro dela
    c.append(e); while (c.children.length > 3) c.firstChild.remove(); setTimeout(() => e.remove(), 4200);
  }
  const falhou = (x) => recado(x && x.message ? x.message : "Algo deu errado.", "ruim");
  const pedir = (a) => S.pedir(a).then(() => true, (x) => { falhou(x); return false; });

  function folha(titulo, corpo, acoes = [], p = {}) {
    const d = h("dialog", { class: "folha " + (p.class || ""), "aria-label": titulo });
    const fechar = () => { if (d.open) d.close(); };
    // Formulário comprido (p.mudou) pergunta antes de jogar fora o que a pessoa escreveu.
    const sair = () => { if (p.mudou && p.mudou()) confirmar("Sair sem salvar?", "O que você escreveu aqui se perde.", "Sair sem salvar", () => { fechar(); }); else fechar(); };
    d.addEventListener("cancel", (e) => { if (p.mudou) { e.preventDefault(); sair(); } });
    d.append(...[h("div", { class: "folha-topo" }, h("h2", {}, titulo), btIco("fechar", "Fechar", sair)), h("div", { class: "folha-corpo" }, corpo),
      acoes.length ? h("div", { class: "folha-pe" }, acoes.map((a) => bt(a.t, async (e) => { const b = e.currentTarget; if (b.disabled) return; if (a.sai) return sair(); b.disabled = true; try { if (a.f && (await a.f()) === false) return; fechar(); } finally { b.disabled = false; } }, { class: a.c || "" }))) : null].filter(Boolean));
    let fora = false, dentro = false; d.addEventListener("pointerdown", (e) => { dentro = true; fora = e.target === d; });
    // O toque que abriu a janela não aperta o botão que nasceu embaixo do dedo. Clique de teclado chega com detail 0.
    d.addEventListener("click", (e) => { if (!dentro && e.detail) { e.preventDefault(); e.stopPropagation(); } }, true);
    d.addEventListener("click", (e) => { if (e.target === d && fora) sair(); }); // o toque que abriu a folha não pode fechá-la
    d.addEventListener("close", () => { d.remove(); if (p.aoFechar) p.aoFechar(); });
    d.tabIndex = -1; document.body.append(d); d.showModal(); d.focus(); d.fechar = fechar; return d;
  }
  const confirmar = (titulo, t, sim, f) => folha(titulo, h("p", {}, t), [{ t: "Cancelar" }, { t: sim, c: /^(Apagar|Retirar|Tirar|Encerrar|Sair sem)/.test(sim) ? "forte dano" : "forte", f }]);

  // ---------- desenho com cuidado: nada é refeito com o dedo na tela ou com um campo aberto ----------
  let dedo = 0; const chaves = {}, espera = new Set();
  addEventListener("pointerdown", () => { dedo = performance.now(); }, true);
  const solta = () => setTimeout(() => { dedo = 0; escoar(); }, 60);
  addEventListener("pointerup", solta, true); addEventListener("pointercancel", solta, true);
  addEventListener("focusout", () => setTimeout(escoar, 60));
  const partes = {};
  function parte(nome, alvo, chave, desenhar) { partes[nome] = { alvo, chave, desenhar }; }
  function pintar(...n) { for (const x of n.length ? n : Object.keys(partes)) espera.add(x); escoar(); }
  function escoar() {
    if (!S || !S.visao) return;
    for (const n of [...espera]) {
      const p = partes[n], alvo = $(p.alvo), k = p.chave();
      if (chaves[n] === k) { espera.delete(n); continue; }
      const foco = document.activeElement;
      if ((dedo && performance.now() - dedo < 5000 && alvo.dataset.vivo) || (foco && alvo.contains(foco) && foco.matches("textarea, select, input:not([type=checkbox]):not([type=range]):not([type=file])"))) continue;
      espera.delete(n); chaves[n] = k;
      const rol = alvo.closest(".painel") || alvo, y = rol.scrollTop;
      alvo.replaceChildren(...[p.desenhar()].flat(3).filter(Boolean)); alvo.dataset.vivo = "1"; rol.scrollTop = y;
    }
  }
  // Edição de ficha feita sem contato com o mestre fica guardada e segue assim que ele volta.
  const pend = new Map(), ultima = new Map(); let contaEd = 0;
  // A última edição de cada campo é a que vale: uma falha antiga nunca passa por cima de uma mudança mais nova.
  function gravar(k, a) {
    if (!S) return Promise.resolve(false);
    const s = S, v = ++contaEd, tinha = pend.delete(k); ultima.set(k, v);
    return s.pedir(a).then(() => true, (x) => {
      if (S !== s || ultima.get(k) !== v) return false;
      if (/contato|respondeu/.test(x.message)) { if (!tinha) recado("Sem contato com o mestre. Sua alteração vai assim que ele voltar."); pend.set(k, a); sobrepor(); pintar("ficha"); } else falhou(x);
      return false;
    });
  }
  // Enquanto espera o mestre, a ficha na tela mostra o que a pessoa escreveu.
  function sobrepor() {
    if (!S || S.mestre || !S.visao || !S.parcial.fichas) return;
    let fs = S.parcial.fichas;
    if (pend.size) {
      fs = JSON.parse(JSON.stringify(fs));
      for (const a of pend.values()) { let o = fs[a.fid]; for (const c of a.campo.slice(0, -1)) o = o && o[c]; const k = a.campo[a.campo.length - 1]; if (o) o[k] = typeof o[k] === "number" && Number.isFinite(Number(a.valor)) ? Number(a.valor) : a.valor; }
    }
    S.visao.fichas = fs;
  }
  function reenviar() {
    if (!S || S.mestre || !pend.size || !S.rede || !S.rede.vivo() || ui.reenviando) return;
    const s = S, tira = (k, a) => { if (pend.get(k) === a) pend.delete(k); }; ui.reenviando = true;
    Promise.all([...pend].map(([k, a]) => s.pedir(a).then(() => tira(k, a), (x) => { if (!/contato|respondeu/.test(x.message)) { tira(k, a); if (S === s) falhou(x); } }))).then(() => { ui.reenviando = false; if (S === s) { sobrepor(); pintar("ficha"); } });
  }
  setInterval(reenviar, 4000);
  const esquecerChaves = () => { for (const k of Object.keys(chaves)) delete chaves[k]; };

  // ---------- atalhos de leitura ----------
  const V = () => S.visao;
  const sis = (id) => Sistemas.obter(id || V().mesa.sistemaId) || Sistemas.obter("livre");
  const porGrupos = () => !!(sis().iniciativa || {}).grupos;
  const jogador = (pid) => V().mesa.jogadores.find((j) => j.id === pid);
  const nomeDe = (q) => (q === "mestre" ? V().mesa.mestre : (jogador(q) || {}).nome || "Jogador");
  const corDe = (q) => (q === "mestre" ? "#33291f" : (jogador(q) || {}).cor || "#6b625a");
  const minhas = () => Object.values(V().fichas).filter((f) => !f.publica && (S.mestre || f.dono === S.quem));
  const daVez = () => { const t = V().turnos; return t.ativo ? t.ordem.find((o) => o.id === t.vez) : null; };
  const ehMinhaVez = () => { const o = daVez(); return !!(o && o.fid && V().fichas[o.fid] && V().fichas[o.fid].dono === S.quem); };
  // Rosto de alguém na mesa: a foto escolhida, senão a miniatura, senão as iniciais.
  function foto(nome, cor, { retrato, boneco } = {}, classe = "") {
    const e = h("span", { class: "foto " + classe, estilo: { background: cor } }, iniciais(nome));
    if (!retrato && boneco) { const m = Boneco.imagem(boneco, 128, { quadro: "rosto" }), c = h("canvas", { width: m.width, height: m.height, "aria-hidden": "true" }); c.getContext("2d").drawImage(m, 0, 0); e.replaceChildren(c); }
    if (retrato) S.arquivo(retrato).then((a) => { if (a.imagem) e.replaceChildren(h("img", { src: a.url, alt: "" })); }, () => {});
    return e;
  }

  // ---------- capa ----------
  async function capa(aviso) {
    S = null; Temas.vestir("fantasia"); $("jogo").hidden = true; $("capa").hidden = false; document.title = "Távola, mesa de RPG online";
    const eu = (await Guarda.ler("eu", "perfil").catch(() => null)) || {};
    const lista = ((await Guarda.todos("mesas").catch(() => null)) || []).filter((m) => m && m.estado).sort((a, b) => b.em - a.em);
    const m = /^#([A-Z0-9]{8})(?:\.([a-f0-9]{16}))?$/i.exec(location.hash);
    const nome = h("input", { id: "seuNome", maxlength: 24, autocomplete: "nickname", placeholder: "Como te chamam na mesa", value: eu.nome || "" });
    const codigo = h("input", { id: "codigo", maxlength: 24, autocapitalize: "characters", autocomplete: "off", autocorrect: "off", spellcheck: "false", placeholder: "8 letras", value: m ? m[1].toUpperCase() : "" });
    const temNome = () => { const n = nome.value.trim(); if (!n) { recado("Escreva seu nome primeiro.", "ruim"); nome.focus(); return null; } Guarda.por("eu", "perfil", { ...eu, nome: n }); return n; };
    const entrar = () => {
      const n = temNome(); if (!n) return;
      const c = Rede.limparCodigo(codigo.value); if (c.length !== 8) { recado("O código tem 8 letras e números.", "ruim"); codigo.focus(); return; }
      Som.ligar(); sentar(c, n, m && m[1].toUpperCase() === c ? m[2] : null);
    };
    const nova = () => { const n = temNome(); if (n) novaMesa(n); };
    const formEntrar = h("form", { class: "entrar", onsubmit: (e) => { e.preventDefault(); entrar(); } }, campo("Código da mesa", codigo), h("button", { class: "forte" }, "Sentar à mesa"));
    $("capaCaixa").replaceChildren(...[
      h("h1", {}, h("img", { src: "arte/logo.webp", alt: "Távola", width: 820, height: 275 })), h("p", { class: "lema" }, m ? "Você recebeu um convite. Diga seu nome e sente." : "Sua mesa de RPG, com mestre, dados e até seis jogadores, cada um no seu aparelho."),
      aviso ? h("p", { class: "aviso-capa", role: "alert" }, aviso) : null,
      campo("Seu nome", nome), formEntrar,
      m ? null : h("div", { class: "ou" }, bt("Abrir uma mesa como mestre", nova, { i: "escudo" })),
      lista.length && !m ? h("div", { class: "minhas" }, h("h2", {}, "Suas mesas neste aparelho"), lista.map((x) => h("div", { class: "linha" },
        bt([h("b", {}, x.estado.nome), h("small", {}, `${sis2(x.estado.sistemaId)} · ${new Date(x.em).toLocaleDateString("pt-BR")}`)], () => { Som.ligar(); abrirMesa(x); }, { class: "linha-abre" }),
        btIco("lixo", `Apagar ${x.estado.nome}`, () => confirmar("Apagar mesa", `Apagar "${x.estado.nome}" deste aparelho? Fichas, mapa e conversas somem para sempre.`, "Apagar", async () => { if (!(await travar("tavola-" + x.estado.codigo))) return recado("Essa mesa está aberta em outra aba. Feche lá primeiro.", "ruim"); trava && trava(); trava = null; await Guarda.tirar("mesas", x.estado.codigo); limparArquivos(); capa(); }))))) : null,
      m ? null : h("label", { class: "copia" }, "Abrir uma cópia de mesa salva em arquivo", h("input", { type: "file", accept: ".json,application/json", onchange: async (e) => { const f = e.target.files[0]; if (!f) return; try { const c = await Sessao.SessaoMestre.abrirCopia(await f.text(), (ja, em) => new Promise((ok) => {
            const q = (t) => (t ? new Date(t).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "data desconhecida"); let sim = false;
            folha("Trocar a mesa guardada?", [h("p", {}, `Este aparelho já tem "${ja.estado.nome}", salva em ${q(ja.em)}. A cópia é de ${q(em)}.`), h("p", {}, "Se trocar, o que está guardado aqui some.")], [{ t: "Ficar com a daqui" }, { t: "Trocar pela cópia", c: "forte", f: () => { sim = true; } }], { aoFechar: () => ok(sim) });
          })); if (c) abrirMesa(await Guarda.ler("mesas", c)); e.target.value = ""; } catch (x) { falhou(x); } } })),
    ].filter(Boolean));
  }
  const sis2 = (id) => (Sistemas.obter(id) || { nome: "Livre" }).nome;
  async function limparArquivos() {
    const usados = new Set(); for (const m of (await Guarda.todos("mesas")) || []) for (const i of JSON.stringify(m.estado).match(/[a-f0-9]{32}/g) || []) usados.add(i);
    for (const k of (await Guarda.chaves("arquivos")) || []) if (!usados.has(k)) await Guarda.tirar("arquivos", k);
  }

  function novaMesa(meuNome) {
    let escolhido = "dnd5e";
    const nome = h("input", { maxlength: 60, placeholder: "Ex.: Campanha de quinta" });
    const nota = h("p", { class: "nota" });
    const lista = h("select", { onchange: () => { escolhido = lista.value; mostrar(); } }, Sistemas.lista.slice().sort((a, b) => (a.id === "livre" ? 1 : b.id === "livre" ? -1 : a.nome.localeCompare(b.nome, "pt-BR"))).map((s) => h("option", { value: s.id, selected: s.id === escolhido }, s.nome)));
    const mostrar = () => { const s = Sistemas.obter(escolhido); nota.textContent = `Dados: ${s.dados.join(", ")}. ${s.turnos || ""}`; if (d) Temas.provar(d, Temas.de(escolhido)); }; let d = null; mostrar();
    d = folha("Nova mesa", [campo("Nome da mesa", nome), campo("Sistema de RPG", lista), nota, h("p", { class: "nota" }, "A mesa fica guardada neste aparelho, e ele precisa ficar com a Távola aberta durante o jogo.")], [{ t: "Abrir a mesa", c: "forte", f: async () => {
      Som.ligar();
      const est = window.MesaRPG.novoEstado({ nome: nome.value, mestre: meuNome, sistemaId: escolhido, fundo: Temas.fundoDe(escolhido), codigo: Rede.criarCodigo() });
      await abrirMesa({ estado: est, identidade: await Rede.criarIdentidade() });
    } }]);
  }
  async function abrirMesa(m) {
    if (!(await travar("tavola-" + m.estado.codigo))) return capa("Essa mesa já está aberta em outra aba deste aparelho.");
    ligar(new Sessao.SessaoMestre(m.estado, m.identidade));
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  }
  const travar = (nome) => new Promise((ok) => { if (!navigator.locks) return ok(true); navigator.locks.request(nome, { ifAvailable: true }, (l) => { ok(!!l); return l ? new Promise((s) => { trava = s; }) : null; }).catch(() => ok(true)); });
  // O jogador que abre o convite de novo leva o lugar para a aba nova, e a antiga se despede.
  function assumir(codigo) {
    if (!navigator.locks) return;
    navigator.locks.request("tavola-j-" + codigo, { steal: true }, () => new Promise((s) => { trava = s; })).catch(async () => { if (S && S.codigo === codigo) { trava = null; await largar(); capa("Você abriu esta mesa em outra aba, e ela continua lá."); } });
  }
  async function sentar(codigo, nome, selo) {
    assumir(codigo);
    let id = await Guarda.ler("eu", "id-" + codigo);
    if (!id) { id = { identidade: await Rede.criarIdentidade(), selo }; await Guarda.por("eu", "id-" + codigo, id); }
    if (selo && id.selo !== selo) { id.selo = selo; await Guarda.por("eu", "id-" + codigo, id); }
    ligar(new Sessao.SessaoJogador(codigo, id.identidade, nome, id.selo));
  }

  async function ligar(s) {
    S = s; esquecerChaves(); Object.assign(ui, { aba: "mesa", canal: s.mestre ? "geral" : "geral", fid: null, lidas: {}, ultimaRolagem: null, turnoAvisado: null, chatPronto: false });
    $("capa").hidden = true; $("jogo").hidden = false; $("jogo").classList.toggle("sou-mestre", s.mestre);
    if (!palco) palco = new Dados3D.Palco($("palco"));
    if (!mapa) mapa = new Mapa($("mapa"), {
      arquivo: (id) => S.arquivo(id), podeMover: (p) => S.mestre || p.dono === S.quem, tocar: (p) => verPeca(p.id),
      mover: (p, x, y) => { const v = { x: p.antesX, y: p.antesY }; S.pedir({ a: "peca.mover", id: p.id, x, y }).catch((e) => { falhou(e); p.x = v.x; p.y = v.y; mapa.pedir(); }); },
      nevoa: (casas, abrir) => { const m = V().mapa; for (const [x, y] of casas) { if (abrir) m.abertas[`${x},${y}`] = 1; else delete m.abertas[`${x},${y}`]; } pedir({ a: "mapa.nevoa", casas, abrir }); },
      apontar: (x, y) => pedir({ a: "apontar", x, y }), modo: () => { if (S && S.visao) pintar("ferramentas", "mestre"); },
    });
    if (Mapa.quer3D()) mapa.ligar3D();
    trilha = new Som.Trilha($("video"), { situacao: (q, t) => { ui.som = q; if (q === "erro") ui.somErro = t; else if (t) ui.videoTitulo = t; pintar("som");
      if (q === "tocando" || q === "vazia") { ui.tentou = 0; ui.avisou = null; }
      if (q === "bloqueada") { const aviso = ui.tentou ? "Abra a aba Som e toque no vídeo para ouvir a trilha." : "A trilha está pronta. Toque em qualquer lugar da mesa para ouvir."; if (aviso !== ui.avisou && !$("pSom").classList.contains("aberto")) { ui.avisou = aviso; recado(aviso); } } } });
    ui.audioChave = null; montarChat(); abas(); aba("mesa"); esperando();
    s.on("mudou", mudou).on("rede", () => { esperando(); pintar("lugares", "mestre"); abas(); reenviar(); }).on("zerou", () => { ui.chatCanal = null; ui.ultimaRolagem = null; ui.lidas = {}; })
      .on("selo", async (selo) => { const id = await Guarda.ler("eu", "id-" + s.codigo); if (id && !id.selo && selo) { id.selo = selo; Guarda.por("eu", "id-" + s.codigo, id); } }).on("recado", (t) => recado(t, "ruim")).on("evento", evento)
      .on("chegouAlguem", (pid) => recado(`${nomeDe(pid)} sentou à mesa.`)).on("recusado", async (t) => { await largar(); capa(t); });
    try { await s.iniciar(); } catch (e) { console.error(e); await largar(); return capa("Este navegador não conseguiu abrir a mesa. Atualize o aparelho ou tente pelo Safari ou Chrome."); }
    acordado();
    if (s.mestre && !(await Guarda.duravel())) folha("Este aparelho não guarda a mesa", h("p", {}, "O navegador está em modo privado ou sem espaço. Dá para jogar, mas tudo some ao fechar a página. Antes de sair, baixe uma cópia da mesa no Escudo."), [{ t: "Entendi", c: "forte" }]);
    if (s.mestre) { history.replaceState(null, "", location.pathname + location.search); if (!s.mesa.e.chat.length) convite(); }
  }
  async function largar() {
    const s = S; if (!s) return;
    pend.clear(); ultima.clear();
    if (trilha) trilha.aplicar(null); Som.dormir(); if (trava) { trava(); trava = null; } if (ui.acordo) { ui.acordo.release().catch(() => {}); ui.acordo = null; }
    S = null; if (mapa) mapa.esquecer(); await s.sair();
    document.querySelectorAll("dialog").forEach((d) => d.close());
  }
  async function acordado() { try { if (navigator.wakeLock && !document.hidden && S) ui.acordo = await navigator.wakeLock.request("screen"); } catch (_) { /* bateria fraca ou sem suporte */ } }
  addEventListener("visibilitychange", () => { if (document.hidden) Som.dormir(); if (!document.hidden && S) { acordado(); if (S.rede) S.rede.acordar(); if (S.rede && !S.mestre) S.rede.conferir(); if (trilha) trilha.ajustar(); Som.voltar(); } else if (S && S.visao) { const a = document.activeElement; if (a && a.closest && a.closest("#lado") && a.id !== "texto") a.blur(); if (S.mestre) S.salvar(); } });
  addEventListener("pagehide", () => { if (S && S.mestre && S.visao) S.salvar(); });
  addEventListener("online", () => { if (S && S.rede) S.rede.acordar(); });

  function esperando() {
    if (!S || S.visao) { const e = $("esperando"); if (e) e.remove(); return; }
    const s = S.situacao(); let e = $("esperando");
    if (!e) { e = h("div", { id: "esperando" }, h("div", {}, h("h2", {}, "Puxando a cadeira"), h("p", {}), h("p", { class: "nota" }, "O mestre precisa estar com a mesa aberta. Assim que ele aparecer, você entra sozinho."), bt("Voltar", async () => { await largar(); capa(); }))); $("jogo").append(e); }
    e.querySelector("p").textContent = s.texto;
  }

  function mudou() {
    if (!S || !S.visao) return;
    sobrepor(); esperando();
    const v = V(), o = daVez();
    // A mesa troca de época junto com o sistema. Nada é refeito: só mudam as figuras e a cor dos nomes, para não perder toque nem ponto de leitura.
    if (Temas.vestir(Temas.de(v.mesa.sistemaId, v.mesa.visual), () => mapa.pedir())) for (const b of document.querySelectorAll("#conversa [data-de]")) b.style.color = Temas.legivel(corDe(b.dataset.de));
    document.title = v.mesa.nome + " · Távola";
    for (const p of v.mapa.pecas) { p.antesX = p.x; p.antesY = p.y; }
    mapa.dados(v.mapa, { mestre: S.mestre, quem: S.mestre ? null : S.quem, vez: o && o.fid });
    if (!S.mestre && ["abrir", "cobrir"].includes(mapa.fer)) mapa.fer = "mover";
    if (ui.fid && !v.fichas[ui.fid]) ui.fid = null;
    if (S.mestre && ui.canal !== "geral" && ui.canal !== "mestre" && !jogador(ui.canal)) ui.canal = "geral";
    const ak = JSON.stringify(v.audio); if (ak !== ui.audioChave) { ui.audioChave = ak; ui.tentou = 0; ui.avisou = null; trilha.aplicar(v.audio.video ? v.audio : null, () => S.agora()); }
    const vk = v.turnos.ativo ? v.turnos.rodada + v.turnos.vez : null;
    if (vk !== ui.turnoAvisado) { ui.turnoAvisado = vk; if (vk && !S.mestre && ehMinhaVez()) { Som.efeito("vez"); vibrar([80, 60, 80]); } }
    if (!v.cena) ui.cenaFechada = null;
    reenviar(); novidades(); pintar(); abas();
  }
  function evento(ev, autor) {
    if (ev.tipo === "efeito") Som.efeito(ev.nome);
    if (ev.tipo === "apontar") mapa.apontar(ev);
    if (ev.tipo === "atributos" && ui.aoSortear) ui.aoSortear(ev.valores);
    if (ev.tipo === "educacao" && ui.aoEstudar) ui.aoEstudar(ev.valor);
    if (ev.tipo === "monstros" && ev.fids.length) {
      const f = ev.fids[0];
      if (ev.mapa) { aba("mesa"); mapa.focarQuando((p) => p.fid === f); } else { ui.fid = ev.fids.length > 1 ? null : f; ui.parteFicha = "ficha"; aba("ficha"); pintar("ficha"); }
    }
    if (ev.tipo === "fichaNova") {
      const c = ui.criando && ev.pedido === ui.criando.pedido ? ui.criando : null;
      if (!c && ev.pedido && ev.pedido === ui.criado) return; // resposta repetida do mesmo personagem
      if (c) { ui.criando = null; ui.criado = ev.pedido; c.pronto(); }
      ui.fid = ev.fid; ui.parteFicha = "ficha";
      if (c && c.mapa && !S.mestre) { aba("mesa"); pedir({ a: "peca.minha", fid: ev.fid, ...mapa.centroLivre() }).then((ok) => { if (!ok) return aba("ficha"); recado("Seu personagem está no tabuleiro. Arraste para andar."); mapa.focarQuando((p) => p.fid === ev.fid); }); }
      else if (!S.mestre || autor === "mestre") { aba("ficha"); pintar("ficha"); }
    }
  }

  // ---------- rolagens novas viram dados na mesa ----------
  function novidades() {
    const ms = S.mensagens, ult = ms.length ? ms[ms.length - 1].n : 0;
    if (ui.ultimaRolagem == null) { if (ult < (S.historia || 0)) return; ui.ultimaRolagem = ult; ui.lidas = {}; for (const m of ms) ui.lidas[m.canal] = m.n; return; } // o histórico não vira dado na mesa
    const novas = ms.filter((m) => m.n > ui.ultimaRolagem);
    for (const m of novas.length > 8 ? novas.slice(-2) : novas) {
      if (m.tipo === "rolagem") animar(m);
      if (m.tipo === "carta") { Som.efeito("passos"); placar(m.nome, m.carta, "neutro", "tirou do baralho"); }
      if (m.tipo === "fala" && m.de !== S.quem && !(chatAberto() && ui.canal === m.canal)) recado(`${m.canal === "geral" ? "" : "Em particular, "}${m.nome}: ${m.texto ? m.texto.slice(0, 70) : "enviou um anexo"}`, "fala");
    }
    ui.ultimaRolagem = Math.max(ult, ui.ultimaRolagem);
    if (chatAberto()) marcarLido();
  }
  function animar(m) {
    const n = m.res.grupos.reduce((s, g) => s + g.dados.length, 0);
    if (mapa.v3 && m.fid) { const r = `${m.rotulo || ""}`.toLowerCase(), g = m.leitura && m.leitura.nivel === "critico" ? "critico" : null; mapa.v3.gesto(m.fid, m.dano || /ataq|dano|golpe|luta|tiro|atir|espad|arma|briga|machad|arco|adaga|pistol/.test(r) ? "ataque" : /magi|feiti|ritual|conjur|encant|ocult|arcan/.test(r) ? "magia" : /defe|esquiv|bloq|salva|resist|fortit|reflex/.test(r) ? "defesa" : g || "usa"); }
    const fim = () => { const t = m.res.tipo === "narrativo" ? simbolos(m.res) : m.res.partes && m.res.partes.length > 1 ? m.res.partes.map((p) => p.total).join(" · ") : String(m.res.total) + (m.res.tipo === "sucessos" ? (Math.abs(m.res.total) === 1 ? " sucesso" : " sucessos") : ""); placar(m.nome, t, m.leitura ? m.leitura.nivel : "neutro", [m.rotulo, lido(m)].filter(Boolean).join(" · ") || m.res.expr, m.canal !== "geral"); if (m.leitura && m.leitura.nivel === "critico") vibrar([40, 40, 120]); };
    if (!n || document.hidden) return fim();
    palco.rolar(m.res, corDe(m.de), (q) => { $("placar").replaceChildren(); Som.efeito("dados", q); }, fim, null);
  }
  function simbolos(r) { const s = Object.entries(r.simbolos || {}).filter(([, q]) => q > 0).map(([k, q]) => `${q} ${k}`); return s.length ? s.join(", ") : "sem símbolos"; }
  const lido = (m) => (m.leitura && m.leitura.rotulo && !(m.leitura.nivel === "neutro" && String(m.leitura.rotulo).match(/-?\d+/g)?.join() === String(m.res.total)) ? m.leitura.rotulo : "");
  let tPlacar = 0;
  function placar(nome, total, nivel, sub, privado) {
    $("placar").replaceChildren(h("div", { class: "placa n-" + (nivel || "neutro") + (String(total).length > 9 ? " longa" : "") }, h("span", {}, nome + (privado ? " (em particular)" : "")), h("b", {}, total), sub ? h("small", {}, sub) : null));
    clearTimeout(tPlacar); tPlacar = setTimeout(() => $("placar").replaceChildren(), 2900);
  }

  // ---------- abas ----------
  const chatAberto = () => ui.aba === "chat" || (larga.matches && ui.aba === "mesa");
  function naoLidas(c) { const l = ui.lidas[c] || 0; let q = 0; for (let i = S.mensagens.length - 1; i >= 0 && S.mensagens[i].n > l; i--) { const m = S.mensagens[i]; if (m.canal === c && m.de !== S.quem && m.tipo !== "aviso") q++; } return q; }
  function marcarLido() { for (let i = S.mensagens.length - 1; i >= 0; i--) if (S.mensagens[i].canal === ui.canal) { ui.lidas[ui.canal] = S.mensagens[i].n; break; } }
  function canais() { return S.mestre ? [["geral", "Mesa toda"], ...(V() ? V().mesa.jogadores.map((j) => [j.id, j.nome]) : []), ["mestre", "Só eu"]] : [["geral", "Mesa toda"], [S.quem, "Mestre"]]; }
  let abaChave = "";
  function abas() {
    if (!S) return;
    const total = S.visao ? canais().reduce((s, [c]) => s + naoLidas(c), 0) : 0, k = [ui.aba, total, S.mestre, larga.matches].join();
    if (k === abaChave && $("abas").children.length) return; abaChave = k;
    const uma = (id, nome, i) => h("button", { type: "button", class: (ui.aba === id || (larga.matches && ui.aba === "mesa" && id === "chat")) ? "ativa" : "", dados: { aba: id }, onclick: () => aba(id) }, h("img", { src: Temas.arte("ic-" + i), dados: { arte: "ic-" + i }, alt: "", width: 50, height: 50 }), h("span", {}, nome), id === "chat" && total ? h("i", { class: "bolha", "aria-label": `${total} não lidas` }, total > 99 ? "99+" : total) : null);
    $("abas").replaceChildren(...[larga.matches ? null : uma("mesa", "Mesa", "mesa"), uma("chat", "Chat", "chat"), h("button", { type: "button", id: "rolar", "aria-label": "Rolar dados", onclick: () => abrirDados() }, h("img", { src: Temas.arte("selo"), dados: { arte: "selo" }, alt: "", width: 84, height: 84 })), uma("ficha", S.mestre ? "Fichas" : "Ficha", "ficha"), S.mestre ? uma("mestre", "Escudo", "escudo") : null, uma("som", "Som", "som")].filter(Boolean));
  }
  function aba(id) {
    ui.aba = id; const ver = larga.matches && id === "mesa" ? "chat" : id;
    $("jogo").dataset.aba = id;
    for (const [k, p] of [["chat", "pChat"], ["ficha", "pFicha"], ["som", "pSom"], ["mestre", "pMestre"]]) $(p).classList.toggle("aberto", k === ver);
    if (S && S.visao && ver === "chat") { marcarLido(); pintar("chat"); rolarFim(true); }
    abas();
  }
  larga.addEventListener("change", () => { if (S) { abaChave = ""; aba(ui.aba); } });

  // ---------- mesa: lugares, iniciativa, ferramentas ----------
  parte("lugares", "lugares", () => JSON.stringify([V().mesa, S.situacao(), V().turnos.vez, Object.values(V().fichas).map((f) => [f.id, f.dono, f.nome, f.retrato, f.boneco, f.barra, f.publica ? 0 : f.recursos]), S.mestre && V().mesa.jogadores.map((j) => S.direto(j.id))]), () => {
    const s = S.situacao(), v = V();
    return [h("div", { class: "nome-mesa" }, h("b", {}, v.mesa.nome), h("small", { class: s.ok ? "" : "fora" }, s.ok ? sis().nome.replace(/\s*\(.*\)/, "") : s.texto)),
      h("div", { class: "cadeiras" }, v.mesa.jogadores.map((j) => {
        const f = Object.values(v.fichas).find((x) => x.dono === j.id), b = f && barraDe(f);
        return h("button", { type: "button", class: "cadeira" + (j.online ? "" : " vazia") + (f && daVez() && daVez().fid === f.id ? " na-vez" : ""), title: `${j.nome}${j.online ? "" : ", fora do ar"}`, "aria-label": `${j.nome}${f ? ", " + f.nome : ""}${j.online ? "" : ", fora do ar"}`, onclick: () => verJogador(j.id) }, foto(f ? f.nome : j.nome, j.cor, f), b && b.max > 0 ? h("i", { class: "vida" }, h("i", { estilo: { width: Math.max(0, Math.min(100, b.v / b.max * 100)) + "%" } })) : null, h("span", {}, j.nome));
      }), S.mestre && v.mesa.jogadores.length < 6 ? h("button", { type: "button", class: "cadeira convidar", onclick: convite }, h("span", { class: "foto" }, ico("mais")), h("span", {}, "Convidar")) : null)];
  });
  function barraDe(f) { if (f.publica) return f.barra; const r = sis(f.sistemaId).ficha.recursos.find((x) => x.tipo === "barra"); return r && f.recursos[r.id] ? { nome: r.nome, ...f.recursos[r.id] } : null; }
  function verJogador(pid) {
    const j = jogador(pid); if (!j) return;
    const fs = Object.values(V().fichas).filter((f) => f.dono === pid);
    const d = folha(j.nome, [h("p", { class: "nota" }, j.online ? (S.mestre ? (S.direto(pid) ? "Na mesa, conexão direta." : "Na mesa, conexão pela reserva.") : "Na mesa.") : "Fora do ar."),
      fs.length ? fs.map((f) => h("div", { class: "resumo-ficha" }, foto(f.nome, j.cor, f, "grande"), h("div", {}, h("b", {}, f.nome), f.resumo ? h("p", {}, f.resumo) : null, barraDe(f) ? h("p", {}, `${barraDe(f).nome}: ${barraDe(f).v} de ${barraDe(f).max}`) : null, f.condicoes.length ? h("p", { class: "conds" }, f.condicoes.join(", ")) : null))) : h("p", {}, "Ainda sem personagem."),
      S.mestre ? h("div", { class: "botoes" }, bt("Falar em particular", () => { d.fechar(); ui.canal = pid; aba("chat"); }, { i: "chat" }), fs[0] ? bt("Abrir a ficha", () => { d.fechar(); ui.fid = fs[0].id; aba("ficha"); pintar("ficha"); }, { i: "ficha" }) : null,
        bt("Retirar da mesa", () => { d.fechar(); confirmar("Retirar jogador", `Retirar ${j.nome}? As fichas passam para você e a mesa fica trancada, para a pessoa não voltar com outro nome. Para receber alguém novo, destranque no Escudo.`, "Retirar", async () => { if (await pedir({ a: "jogador.remover", pid })) S.remover(pid); }); }, { class: "perigo" })) : pid === S.quem ? h("div", { class: "botoes" }, bt("Sair da mesa", () => { d.fechar(); sairDaMesa(); }, { class: "perigo" })) : null]);
  }
  function sairDaMesa() { confirmar("Sair da mesa", S.mestre ? "A mesa fecha para todos, mas fica guardada neste aparelho para a próxima sessão." : "Seu lugar e sua ficha continuam guardados. É só entrar de novo com o mesmo código, neste aparelho.", "Sair", async () => { await largar(); history.replaceState(null, "", location.pathname + location.search); capa(); }); }

  parte("iniciativa", "iniciativa", () => JSON.stringify([V().turnos, V().mesa.jogadores.map((j) => j.cor), Object.values(V().fichas).map((f) => [f.id, f.retrato, f.boneco, f.dono]), V().mapa.pecas.map((p) => [p.fid, p.cor, p.boneco])]), () => {
    const t = V().turnos; if (!t.ativo) return [];
    const bots = t.ordem.map((o) => { const f = o.fid && V().fichas[o.fid], p = o.fid && V().mapa.pecas.find((q) => q.fid === o.fid); return h("button", { type: "button", class: "na-ordem" + (o.id === t.vez ? " agora" : "") + (o.oculta ? " oculto" : ""), "aria-label": `${o.nome}, iniciativa ${Math.floor(o.valor)}${o.id === t.vez ? ", na vez" : ""}`, onclick: () => verOrdem(o) }, foto(o.nome, f ? corDe(f.dono) : p ? p.cor : "#4a4f57", f || p || undefined), h("span", {}, o.nome), (sis().iniciativa || {}).grupos ? null : h("em", {}, Math.floor(o.valor))); });
    requestAnimationFrame(() => { const a = $("iniciativa").querySelector(".agora"), c = $("iniciativa").querySelector(".ordem"); if (a && c) c.scrollTo({ left: a.offsetLeft - c.clientWidth / 2 + a.clientWidth / 2, behavior: "smooth" }); });
    return [h("div", { class: "rodada" }, h("small", {}, "Rodada"), h("b", {}, t.rodada)), h("div", { class: "ordem" }, bots.length ? bots : h("span", { class: "nota-clara" }, "Ninguém rolou iniciativa ainda.")),
      S.mestre ? h("div", { class: "passar" }, btIco("volta", "Voltar um turno", () => pedir({ a: "turno.andar", passo: -1 })), btIco("seta", "Próximo turno", () => pedir({ a: "turno.andar", passo: 1 }), { class: "forte" })) : null];
  });
  function verOrdem(o) {
    if (!S.mestre) { const p = V().mapa.pecas.find((q) => q.fid && q.fid === o.fid); if (p) { mapa.focar(p); } return; }
    const val = h("input", { type: "number", inputmode: "numeric", value: o.valor, step: "any" });
    const d = folha(o.nome, [campo("Iniciativa", val), h("div", { class: "botoes" }, bt("Passar a vez para este", () => { d.fechar(); pedir({ a: "turno.ir", id: o.id }); }), bt(o.oculta ? "Mostrar aos jogadores" : "Esconder dos jogadores", () => { d.fechar(); pedir({ a: "turno.editar", id: o.id, oculta: !o.oculta }); }), bt("Tirar da ordem", () => { d.fechar(); pedir({ a: "turno.tirar", id: o.id }); }, { class: "perigo" }))], [{ t: "Salvar", c: "forte", f: () => pedir({ a: "turno.editar", id: o.id, valor: val.value }) }]);
  }
  parte("suaVez", "suaVez", () => JSON.stringify([ehMinhaVez(), V().turnos.ativo, V().turnos.ordem.map((o) => o.fid), minhas().map((f) => [f.id, f.nome])]), () => {
    if (S.mestre || !V().turnos.ativo) return [];
    if (ehMinhaVez()) return h("div", { class: "vez" }, h("b", {}, `É a vez de ${daVez().nome}`), bt("Passar a vez", () => confirmar("Passar a vez", "Terminou suas ações deste turno?", "Passar a vez", () => pedir({ a: "turno.passar" })), { class: "forte" }));
    const falta = minhas().filter((f) => !V().turnos.ordem.some((o) => o.fid === f.id));
    return falta.length ? h("div", { class: "vez" }, h("b", {}, "Combate aberto"), falta.slice(0, 2).map((f) => bt(`Iniciativa de ${f.nome}`, () => iniciativa(f), { class: "forte", i: "d20" }))) : [];
  });
  function iniciativa(f) {
    const ini = sis().iniciativa || {}, r = ini.rolagem && sis().rolagens.find((x) => x.id === ini.rolagem);
    if (ini.tipo === "cartas") return pedir({ a: "turno.iniciativa", fid: f.id });
    if (r) { const vars = Sistemas.iniciativaDaFicha(f.sistemaId, f), campos = {}; const d = r.vars; if (!d.length) return pedir({ a: "turno.iniciativa", fid: f.id }); folha(`Iniciativa de ${f.nome}`, [ini.nota ? h("p", { class: "nota" }, ini.nota) : null, d.map((v) => campo(v.nome, campos[v.id] = numero(vars[v.id] == null ? v.padrao : vars[v.id])))], [{ t: "Rolar iniciativa", c: "forte", f: () => { const o = {}; for (const k in campos) o[k] = campos[k].value; return pedir({ a: "turno.iniciativa", fid: f.id, vars: o }); } }]); return; }
    const val = numero(0); folha(`Ordem de ${f.nome}`, [h("p", { class: "nota" }, ini.nota || "Este sistema não rola iniciativa. Diga um número para a posição na ordem."), campo("Valor", val)], [{ t: "Entrar na ordem", c: "forte", f: () => pedir({ a: "turno.iniciativa", fid: f.id, valor: val.value }) }]);
  }
  const numero = (v, p = {}) => h("input", { type: "text", inputmode: "numeric", pattern: "[0-9,.+\\-]*", ...p, value: v == null ? "" : v, onfocus: (e) => e.target.select() });

  parte("ferramentas", "ferramentas", () => JSON.stringify([mapa.fer, S.mestre, V().mapa.nevoa, mapa.pincel, !!mapa.v3]), () => {
    const f = (id, i, n) => btIco(i, n, () => { mapa.fer = id; pintar("ferramentas"); if (id !== "mover") recado({ medir: "Arraste no mapa para medir.", apontar: "Toque no mapa para mostrar um ponto a todos.", abrir: "Passe o dedo para revelar o mapa.", cobrir: "Passe o dedo para cobrir de névoa." }[id]); }, { class: mapa.fer === id ? "ativa" : "", "aria-pressed": String(mapa.fer === id) });
    return [f("mover", "mao", "Mover"), f("medir", "medir", "Medir"), f("apontar", "apontar", "Apontar"), S.mestre && V().mapa.nevoa ? [f("abrir", "abrir", "Revelar"), f("cobrir", "cobrir", "Cobrir"), ["abrir", "cobrir"].includes(mapa.fer) ? bt(mapa.pincel === 2 ? "3×3" : "1×1", () => { mapa.pincel = mapa.pincel === 2 ? 1 : 2; pintar("ferramentas"); }, { class: "so-ico", "aria-label": "Tamanho do pincel" }) : null] : null, btIco("encaixar", "Ver o mapa inteiro", () => mapa.encaixar()), mapa.v3 ? [btIco("virar", "Girar a mesa", () => mapa.v3.virar()), btIco("inclinar", "Ver de cima ou de lado", () => mapa.v3.inclinar())] : null];
  });
  parte("relogios", "relogios", () => JSON.stringify(V().relogios), () => V().relogios.map((r) => h("button", { type: "button", class: "relogio" + (r.oculto ? " oculto" : ""), "aria-label": `${r.nome}: ${r.cheias} de ${r.fatias}`, disabled: !S.mestre, onclick: () => pedir({ a: "relogio.por", id: r.id, cheias: r.cheias >= r.fatias ? 0 : r.cheias + 1 }) }, pizza(r), h("span", {}, r.nome))));
  function pizza(r) {
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("viewBox", "-20 -20 40 40");
    for (let i = 0; i < r.fatias; i++) { const a = i / r.fatias * 2 * Math.PI - Math.PI / 2, b = (i + 1) / r.fatias * 2 * Math.PI - Math.PI / 2, p = document.createElementNS("http://www.w3.org/2000/svg", "path"); p.setAttribute("d", `M0 0L${18 * Math.cos(a)} ${18 * Math.sin(a)}A18 18 0 0 1 ${18 * Math.cos(b)} ${18 * Math.sin(b)}Z`); p.setAttribute("class", i < r.cheias ? "cheia" : "vaga"); s.append(p); } return s;
  }
  parte("cena", "cena", () => JSON.stringify([V().cena, ui.cenaFechada]), () => {
    const c = V().cena; if (!c || ui.cenaFechada === c.imagem) return [];
    const img = h("img", { alt: c.titulo || "Cena mostrada pelo mestre" }); S.arquivo(c.imagem).then((a) => { if (a.imagem) img.src = a.url; }, falhou);
    return h("div", { class: "cena" }, img, h("div", { class: "cena-pe" }, h("b", {}, c.titulo || ""), S.mestre ? bt("Tirar de todos", () => pedir({ a: "cena" })) : null, bt("Ver o mapa", () => { ui.cenaFechada = c.imagem; pintar("cena"); }, { class: "forte" })));
  });

  function verPeca(id) {
    const p = V().mapa.pecas.find((x) => x.id === id); if (!p) return;
    const f = p.fid && V().fichas[p.fid], meu = S.mestre || p.dono === S.quem, b = f && !f.publica && sis(f.sistemaId).ficha.recursos.find((r) => r.tipo === "barra" && f.recursos[r.id]);
    const corpo = [];
    if (p.condicoes && p.condicoes.length) corpo.push(h("p", { class: "conds" }, p.condicoes.join(", ")));
    if (b && meu) corpo.push(ajusteVida(f, b)); else if (p.vida) corpo.push(h("p", {}, `Vida: ${p.vida.v} de ${p.vida.max}`));
    const d = folha(p.nome, corpo);
    const fechaE = (g) => () => { d.fechar(); g(); }, bs = [];
    if (f && meu) bs.push(bt("Abrir a ficha", fechaE(() => { ui.fid = f.id; aba("ficha"); pintar("ficha"); }), { i: "ficha" }));
    if (f && meu && V().turnos.ativo && !V().turnos.ordem.some((o) => o.fid === f.id)) bs.push(bt("Rolar iniciativa", fechaE(() => iniciativa(f)), { i: "d20" }));
    if (S.mestre) {
      if (!f && V().turnos.ativo) bs.push(bt("Pôr na ordem de turnos", fechaE(() => { const v = numero(10), por = () => pedir({ a: "turno.por", nome: p.nome, valor: v.value, oculta: p.oculta }); if (porGrupos()) return por(); folha(p.nome, campo("Iniciativa", v), [{ t: "Pôr na ordem", c: "forte", f: por }]); })));
      if (!f) bs.push(bt(p.boneco ? "Mudar miniatura" : "Montar miniatura", fechaE(() => criador.visual({ titulo: p.nome, sid: sis().id, boneco: p.boneco, cor: p.cor, criaturas: true, aoSalvar: (b) => pedir({ a: "peca.editar", id, boneco: b }) })), { i: "editar" }));
      bs.push(bt(p.oculta ? "Mostrar aos jogadores" : "Esconder dos jogadores", fechaE(() => pedir({ a: "peca.editar", id, oculta: !p.oculta })), { i: "abrir" }));
      if (f && f.dono === "mestre") bs.push(bt(p.mostrarVida ? "Esconder a vida" : "Mostrar a vida a todos", fechaE(() => pedir({ a: "peca.editar", id, mostrarVida: !p.mostrarVida }))));
      bs.push(h("div", { class: "tamanhos" }, h("span", {}, "Tamanho"), [1, 2, 3, 4, 5].map((t) => bt(`${t}×${t}`, fechaE(() => pedir({ a: "peca.editar", id, tam: t })), { class: p.tam === t ? "ativa" : "" }))));
      bs.push(bt("Tirar do mapa", fechaE(() => confirmar("Tirar do mapa", `Tirar ${p.nome || "esta peça"} do mapa?${f ? " A ficha continua." : ""}`, "Tirar", () => pedir({ a: "peca.apagar", id }))), { class: "perigo", i: "lixo" }));
    }
    if (!bs.length && !corpo.length) corpo.push(h("p", { class: "nota" }, "Você só vê o que o mestre mostrou."));
    d.querySelector(".folha-corpo").append(...(bs.length ? [h("div", { class: "botoes" }, bs)] : corpo));
  }
  function ajusteVida(f, r) {
    const q = numero("", { placeholder: "0", "aria-label": "Quantidade" }), mostra = h("b", {}, `${f.recursos[r.id].v} / ${f.recursos[r.id].max}`);
    const muda = (s) => async () => { const n = Math.abs(Number(String(q.value).replace(",", "."))) || 1; if (await pedir({ a: "ficha.soma", fid: f.id, k: r.id, n: s * n })) setTimeout(() => { const a = V() && V().fichas[f.id] && V().fichas[f.id].recursos[r.id]; if (a) mostra.textContent = `${a.v} / ${a.max}`; }, S.mestre ? 0 : 250); };
    return h("div", { class: "ajuste" }, h("div", {}, h("span", {}, r.nome), mostra), bt("Dano", muda(-1), { class: "dano" }), q, bt("Cura", muda(1), { class: "cura" }));
  }

  // ---------- chat ----------
  function montarChat() {
    ui.anexo = null; ui.chatN = {}; ui.chatCanal = null;
    const cx = h("textarea", { id: "texto", rows: 1, maxlength: 4000, placeholder: "Escreva para a mesa", "aria-label": "Mensagem", enterkeyhint: matchMedia("(hover: hover)").matches ? "send" : "enter" });
    const ajustar = () => { cx.style.height = "auto"; cx.style.height = Math.min(130, cx.scrollHeight) + "px"; };
    const mandar = async () => {
      const t = cx.value.trim(), arq = ui.anexo; if ((!t && !arq) || ui.mandando) return;
      ui.mandando = true; $("pChat").classList.add("mandando"); cx.value = ""; ajustar(); anexar(null);
      try {
        const canal = ui.canal; let anexo = null;
        if (arq) anexo = await S.enviarArquivo(await preparar(arq));
        await S.pedir({ a: "chat", canal: S.mestre || canal === "geral" ? canal : "privado", texto: t, anexo });
      } catch (e) { falhou(e); cx.value = t + (cx.value ? "\n" + cx.value : ""); ajustar(); if (arq && !ui.anexo) anexar(arq); } finally { ui.mandando = false; $("pChat").classList.remove("mandando"); }
    };
    cx.addEventListener("input", ajustar);
    cx.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing && matchMedia("(hover: hover)").matches) { e.preventDefault(); mandar(); } });
    cx.addEventListener("paste", (e) => { const f = [...(e.clipboardData ? e.clipboardData.files : [])][0]; if (f) { e.preventDefault(); anexar(f); } });
    const arq = h("input", { type: "file", id: "anexo", onchange: () => { if (arq.files[0]) anexar(arq.files[0]); arq.value = ""; } });
    $("pChat").replaceChildren(h("div", { id: "canais" }), h("div", { id: "conversa" }), h("div", { id: "previa" }), h("div", { id: "escrever" }, h("label", { class: "so-ico", title: "Anexar foto ou arquivo" }, ico("clipe"), h("span", { class: "oculto-visual" }, "Anexar foto ou arquivo"), arq), cx, btIco("enviar", "Enviar", mandar, { class: "forte" })));
  }
  function anexar(f) { ui.anexo = f; $("previa").replaceChildren(...(f ? [h("span", {}, `${f.name || "imagem"} · ${pesoTam(f.size)}`), btIco("fechar", "Tirar o anexo", () => anexar(null))] : [])); }
  // Fotos grandes são reduzidas antes de enviar; os outros arquivos vão como estão.
  async function preparar(f, lado = 1600) {
    const id = Rede.sorte(16), nome = f.name || "imagem.jpg";
    if (/^image\//.test(f.type) && f.type !== "image/gif" && f.type !== "image/svg+xml") {
      const url = URL.createObjectURL(f);
      try {
        const img = await new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => erro(new Error("Não consegui ler essa imagem.")); i.src = url; });
        const lados = [img.naturalWidth, img.naturalHeight], k = Math.min(1, lado / Math.max(...lados));
        if (k === 1 && f.size < 400 * 1024 && Sessao.IMAGENS.includes(f.type)) return { id, nome, tipo: f.type, buf: await f.arrayBuffer(), lados };
        const c = document.createElement("canvas"); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
        const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
        const b = await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.82));
        return { id, nome: nome.replace(/\.\w+$/, "") + ".jpg", tipo: "image/jpeg", buf: await b.arrayBuffer(), lados };
      } finally { URL.revokeObjectURL(url); }
    }
    let lados; if (f.type === "image/gif") { const b = await createImageBitmap(f).catch(() => null); if (b) { lados = [b.width, b.height]; b.close(); } }
    return { id, nome, tipo: f.type || "application/octet-stream", buf: await f.arrayBuffer(), lados };
  }
  const noFim = () => { const c = $("conversa"); return c.scrollHeight - c.scrollTop - c.clientHeight < 90; };
  function rolarFim(ja) { const c = $("conversa"); if (c) requestAnimationFrame(() => c.scrollTo({ top: c.scrollHeight, behavior: ja ? "auto" : "smooth" })); }
  parte("canais", "canais", () => JSON.stringify([canais(), ui.canal, canais().map(([c]) => naoLidas(c))]), () => canais().map(([c, n]) => { const q = naoLidas(c); return h("button", { type: "button", class: "canal" + (ui.canal === c ? " ativa" : ""), estilo: { "--cor": c === "geral" ? "#33291f" : corDe(c === S.quem && !S.mestre ? S.quem : c) }, onclick: () => { ui.canal = c; if (chatAberto()) marcarLido(); pintar("canais", "chat"); abas(); rolarFim(true); } }, c !== "geral" ? ico("cadeado") : null, n, q ? h("i", { class: "bolha" }, q) : null); }));
  partes.chat = { alvo: "conversa", chave: () => { conversa(); return "x"; }, desenhar: () => [] };
  chaves.chat = "x";
  function conversa() {
    chaves.chat = "x";
    const c = $("conversa"); if (!c) return;
    $("texto").placeholder = ui.canal === "geral" ? "Escreva para a mesa toda" : S.mestre ? (ui.canal === "mestre" ? "Anotação que só você vê" : `Só ${nomeDe(ui.canal)} vai ler`) : "Só o mestre vai ler";
    const l = S.mensagens.filter((m) => m.canal === ui.canal).slice(-300), prim = l.length ? l[0].n : 0;
    const troca = ui.chatCanal !== ui.canal || (ui.chatPrim || 0) > prim; let ult = troca ? 0 : ui.chatUlt || 0;
    if (troca) { c.replaceChildren(); ui.chatCanal = ui.canal; ui.chatPrim = prim; }
    if (!l.length) { if (!c.children.length) c.append(h("p", { class: "vazio" }, ui.canal === "geral" ? "A conversa da mesa aparece aqui, com as rolagens de todos." : S.mestre && ui.canal === "mestre" ? "Rolagens secretas e anotações ficam aqui. Nenhum jogador vê." : "Conversa particular entre o mestre e este jogador. Os outros não têm como ler.")); ui.chatUlt = 0; return; }
    const v = c.querySelector(".vazio"); if (v) v.remove();
    const fundo = troca || noFim(); let meu = false;
    for (const m of l) if (m.n > ult) { c.append(mensagem(m, !troca && ult)); ult = m.n; if (m.de === S.quem) meu = true; }
    if (ult !== ui.chatUlt || troca) { ui.chatUlt = ult; if (fundo || meu) rolarFim(troca); }
  }
  function mensagem(m, nova) {
    if (m.tipo === "aviso") return h("p", { class: "msg-aviso" }, m.texto);
    const cor = corDe(m.de), topo = h("div", { class: "msg-topo" }, h("b", { estilo: { color: Temas.legivel(cor) }, dados: { de: m.de } }, m.nome), h("time", {}, hora(m.em)));
    if (m.tipo === "carta") return h("div", { class: "msg" }, topo, h("div", { class: "msg-rol carta" }, h("span", { class: "rot" }, `Carta do baralho, restam ${m.restam}`), h("strong", {}, m.carta)));
    if (m.tipo === "rolagem") {
      const r = m.res, dados = r.grupos.flatMap((g) => g.dados.map((d) => h("i", { class: "dado" + (d.mantido ? "" : " fora") + (d.sucesso === true ? " bom" : "") + (g.papel ? " papel" : ""), dados: { l: g.dado === "dF" ? 6 : g.lados || 0 }, title: g.dado + (g.papel ? ", " + g.papel : "") }, d.simbolos ? (d.simbolos.map((s) => Dados3D.SIMBOLO[s] || s).join("") || "–") : g.dado === "dF" ? (d.v > 0 ? "+" : d.v < 0 ? "−" : "0") : d.v))).slice(0, 60);
      const total = r.tipo === "narrativo" ? simbolos(r) : r.partes && r.partes.length > 1 ? r.partes.map((p) => p.total).join(" · ") : r.total;
      return h("div", { class: "msg" }, topo, h("div", { class: "msg-rol" + (nova ? " rolando" : "") }, h("span", { class: "rot" }, m.rotulo ? h("b", {}, m.rotulo) : null, " ", r.expr), h("div", { class: "dados" }, dados), h("strong", { class: r.tipo === "narrativo" ? "peq" : "" }, total, r.tipo === "sucessos" ? h("small", {}, Math.abs(r.total) === 1 ? " sucesso" : " sucessos") : null), lido(m) ? h("span", { class: "leitura n-" + m.leitura.nivel }, lido(m)) : null, m.leitura && m.leitura.detalhe ? h("p", { class: "nota" }, m.leitura.detalhe) : null));
    }
    return h("div", { class: "msg" + (m.de === S.quem ? " minha" : "") }, topo, m.texto ? h("p", { class: "fala" }, m.texto) : null, m.anexo ? anexoDe(m.anexo) : null);
  }
  function anexoDe(a) {
    if (Sessao.IMAGENS.includes(a.tipo)) {
      const b = h("button", { type: "button", class: "foto-chat", "aria-label": `Ampliar ${a.nome}` }, h("span", {}, "Carregando imagem…"));
      const pegar = () => S.arquivo(a.id).then((x) => { const i = h("img", { src: x.url, alt: a.nome, onload: () => { if (noFim() || i.naturalHeight) { const c = $("conversa"); if (c.scrollHeight - c.scrollTop - c.clientHeight < 420) rolarFim(true); } } }); b.replaceChildren(i); b.onclick = () => verImagem(x.url, a); }, (e) => { b.replaceChildren(h("span", {}, `${e.message} Toque para tentar de novo.`)); b.onclick = pegar; });
      pegar(); return b;
    }
    const l = bt([h("span", {}, a.nome), h("small", {}, pesoTam(a.tam))], async () => { l.disabled = true; try { const x = await S.arquivo(a.id); const k = h("a", { href: x.url, download: a.nome }); document.body.append(k); k.click(); k.remove(); } catch (e) { falhou(e); } l.disabled = false; }, { class: "arquivo-chat", i: "baixar" });
    return l;
  }
  function verImagem(url, a) { folha(a.nome, h("img", { class: "ampliada", src: url, alt: a.nome }), [S.mestre ? { t: "Mostrar a todos na mesa", f: () => { ui.cenaFechada = null; aba("mesa"); return pedir({ a: "cena", imagem: a.id, titulo: "" }); } } : null, { t: "Fechar", c: "forte" }].filter(Boolean), { class: "larga" }); }

  // ---------- dados ----------
  function rolarDaFicha(f, tipo, idc, nome) {
    const s = sis(f.sistemaId), abre = (r, rotulo) => abrirDados({ aberta: r.id, vars: { [r.id]: r.vars }, rotulo, fid: f.id }), r = Sistemas.rolagemDaFicha(f.sistemaId, f, tipo, idc);
    if (f.sistemaId !== V().mesa.sistemaId) return recado(`Esta ficha é de ${s.nome}, e a mesa agora usa outro sistema.`, "ruim");
    if (!s.somaPericia) return abre(r, nome);
    const dele = (parte) => s.ficha[parte].filter((x) => Object.prototype.hasOwnProperty.call(f[parte], x.id)); // o monstro só tem algumas
    // Jogos que somam atributo e perícia: pergunta o que falta antes de montar a rolagem.
    const chave = Object.keys(r.vars).find((k) => ["parada", "mod"].includes(k)), base = r.vars[chave] || 0, com = (v, outro) => { r.vars[chave] = base + v; abre(r, outro ? `${nome} + ${outro}` : nome); };
    if (tipo === "pericia") { const d = folha(`${nome} com qual atributo?`, h("div", { class: "chips" }, dele("atributos").map((a) => bt(`${a.nome} ${f.atributos[a.id]}`, () => { d.fechar(); com(Number(f.atributos[a.id]) || 0, a.nome); }, { class: "chip" })))); return; }
    const n = numero(0), d = folha(nome, [dele("pericias").length ? h("div", { class: "chips" }, dele("pericias").map((p) => bt(`${p.nome} ${f.pericias[p.id]}`, () => { d.fechar(); com(Number(f.pericias[p.id]) || 0, p.nome); }, { class: "chip" }))) : null, campo("Valor da perícia ou de outro bônus", n)].filter(Boolean), [{ t: "Só o atributo", f: () => com(0) }, { t: "Somar e rolar", c: "forte", f: () => com(Number(n.value) || 0) }]);
  }
  function abrirDados(op = {}) {
    const D = ui.dados, s = sis(), fid = op.fid || (!S.mestre && minhas()[0] ? minhas()[0].id : null);
    D.aberta = op.aberta || null; if (op.vars) Object.assign(D.vars, op.vars); if (!S.mestre && D.ver === "mestre") D.ver = "privado";
    const TIPOS = [...new Set(["d4", "d6", "d8", "d10", "d12", "d20", "d100", ...s.dados.filter((d) => /^d(\d+|F)$/.test(d)), ...Object.keys(s.especiais || {})])];
    const livre = h("input", { placeholder: "Ex.: 2d6+3 ou 4d6kh3", maxlength: 200, value: D.livre, autocapitalize: "none", autocomplete: "off", autocorrect: "off", spellcheck: "false", "aria-label": "Fórmula livre" });
    const soma = h("div", { class: "monte" }), corpo = h("div", { class: "dados-corpo" });
    const formula = () => { const p = Object.entries(D.itens).filter(([, q]) => q > 0).map(([d, q]) => `${q}${d}`); let t = p.join("+"); if (t && D.mod) t += D.mod > 0 ? `+${D.mod}` : D.mod; return t; };
    const mandar = async (a) => { Som.ligar(); const canal = D.ver === "geral" ? "geral" : S.mestre ? "mestre" : "privado"; if (await pedir({ a: "rolar", canal, fid, ...a })) d.fechar(); return false; };
    const pintaMonte = () => { const f = formula(); soma.replaceChildren(...[h("b", {}, f || "Toque nos dados"), f ? h("div", { class: "mods" }, btIco("menos", "Diminuir modificador", () => { D.mod--; pintaMonte(); }), h("span", {}, D.mod >= 0 ? `+${D.mod}` : D.mod), btIco("mais", "Aumentar modificador", () => { D.mod++; pintaMonte(); })) : null, f ? bt("Limpar", () => { D.itens = {}; D.mod = 0; pintaMonte(); pintaBotoes(); }) : null, f ? bt("Rolar", () => mandar({ formula: formula(), rotulo: "" }), { class: "forte" }) : null].filter(Boolean)); };
    const botoes = h("div", { class: "botoes-dado" });
    const pintaBotoes = () => botoes.replaceChildren(...TIPOS.map((t) => { const q = D.itens[t] || 0; return h("button", { type: "button", class: "bd" + (q ? " tem" : ""), title: (s.especiais && s.especiais[t] && s.especiais[t].nome) || t, onclick: () => { D.itens[t] = Math.min(30, q + 1); vibrar(8); pintaMonte(); pintaBotoes(); } }, formaDado(t), h("span", {}, s.especiais && s.especiais[t] ? s.especiais[t].nome.split(" ")[0] : t), q ? h("i", { class: "bolha" }, q) : null); }));
    pintaMonte(); pintaBotoes();
    const lista = h("div", { class: "rolagens" });
    const pintaLista = () => lista.replaceChildren(...s.rolagens.map((r) => {
      const aberta = D.aberta === r.id, vs = D.vars[r.id] || (D.vars[r.id] = {}), campos = {};
      const visiveis = r.vars;
      const vai = () => { const o = {}; for (const v of visiveis) { o[v.id] = campos[v.id] ? campos[v.id].value.trim().replace(",", ".") : vs[v.id]; vs[v.id] = o[v.id]; } return mandar({ rolagem: r.id, vars: o, rotulo: op.rotulo && op.aberta === r.id ? `${op.rotulo}: ${r.nome}` : r.nome }); };
      return h("div", { class: "rolagem" + (aberta ? " aberta" : "") }, h("button", { type: "button", class: "rol-topo", onclick: () => { if (!visiveis.length) return vai(); D.aberta = aberta ? null : r.id; pintaLista(); } }, h("b", {}, aberta && op.rotulo && op.aberta === r.id ? `${op.rotulo}: ${r.nome}` : r.nome), h("small", {}, r.formula.replace(/[{}]/g, "").replace(/\[\w+\]/g, ""))),
        aberta ? h("form", { onsubmit: (e) => { e.preventDefault(); vai(); } }, r.leitura ? h("p", { class: "nota" }, r.leitura) : null, h("div", { class: "vars" }, visiveis.map((v) => campo(v.nome, campos[v.id] = v.opcoes ? h("select", {}, v.opcoes.map((o) => h("option", { value: o, selected: Number(vs[v.id] == null ? v.padrao : vs[v.id]) === o }, v.id === "lados" ? "d" + o : o))) : numero(vs[v.id] == null ? v.padrao : vs[v.id], { placeholder: v.foraDaFormula ? "opcional" : "0" })))), h("button", { class: "forte" }, "Rolar")) : null);
    })); pintaLista();
    const quem = h("div", { class: "segmento", role: "group", "aria-label": "Quem vê" }), pintaQuem = () => quem.replaceChildren(...[["geral", "Todos veem"], [S.mestre ? "mestre" : "privado", S.mestre ? "Só eu vejo" : "Só o mestre vê"]].map(([k, t]) => bt(t, () => { D.ver = k; pintaQuem(); }, { class: D.ver === k ? "ativa" : "", "aria-pressed": String(D.ver === k) }))); pintaQuem();
    corpo.append(quem, botoes, soma, h("h3", {}, `Rolagens de ${s.nome.replace(/\s*\(.*\)/, "")}`), lista, h("form", { class: "livre", onsubmit: (e) => { e.preventDefault(); D.livre = livre.value; mandar({ formula: livre.value }); } }, livre, h("button", {}, "Rolar")), bt("Tirar uma carta do baralho", async () => { const canal = D.ver === "geral" ? "geral" : S.mestre ? "mestre" : "privado"; if (await pedir({ a: "carta", canal, tipo: (s.iniciativa || {}).baralho })) d.fechar(); }, { i: "carta" }));
    const d = folha("Dados", corpo, [], { class: "rolador" });
    if (op.aberta) { const e = lista.querySelector(".aberta"); if (e) e.scrollIntoView({ block: "center" }); }
  }
  function formaDado(t) {
    if (/^d(4|6|8|10|12|20|100)$/.test(t)) return h("img", { src: Temas.arte(t), dados: { arte: t }, alt: "", width: 64, height: 64 });
    const F = { d4: "M16 4 29 27H3z", d6: "M6 6h20v20H6z", d8: "M16 2 29 16 16 30 3 16z", d10: "M16 2 30 13 26 21 16 30 6 21 2 13z", d12: "M16 2 29 12 24 28H8L3 12z", d20: "M16 2 28 9v14L16 30 4 23V9z", dF: "M6 6h20v20H6z" };
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"), p = document.createElementNS("http://www.w3.org/2000/svg", "path"); s.setAttribute("viewBox", "0 0 32 32"); p.setAttribute("d", F[t] || (t === "d100" ? F.d10 : t === "d3" || t === "d2" ? F.d6 : F.d12)); s.append(p); return s;
  }

  // ---------- fichas e inventário ----------
  parte("ficha", "pFicha", () => JSON.stringify([ui.fid, ui.parteFicha, V().fichas, V().mesa.jogadores.map((j) => [j.id, j.nome, j.cor]), V().mapa.pecas.map((p) => p.fid), V().turnos.ativo, V().mesa.sistemaId]), () => {
    const fs = minhas(); let f = ui.fid && V().fichas[ui.fid]; if (f && f.publica) f = null;
    if (!f && !S.mestre && fs.length) { f = fs[0]; ui.fid = f.id; }
    if (!f) return listaFichas(fs);
    return umaFicha(f, fs);
  });
  const semAcento = (t) => String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const limpaNum = (e) => String(e.target.value).trim().replace(",", ".").replace(/^\+/, "");
  const criador = Criador({ h, bt, btIco, campo, numero, folha, recado, limpaNum, confirmar });
  const criarFicha = () => criador.novo({
    sid: sis().id, mesa: V().mesa.codigo || V().mesa.nome, mestre: S.mestre, cor: corDe(S.quem), classes: V().mesa.classes,
    // A ficha pode nascer depois do prazo de resposta: quem termina a criação é o aviso de ficha nova, não a resposta do pedido.
    criar: (dados, o) => { const c = ui.criando = { pedido: dados.pedido, ...o }; return S.pedir({ a: "ficha.nova", ...dados }).catch((x) => { falhou(x); if (!/contato|respondeu/.test(x.message) && ui.criando === c) ui.criando = null; }); },
    sorteio: (f) => { ui.aoSortear = f; }, pedirSorteio: () => pedir({ a: "atributos.sortear" }),
    estudo: (f) => { ui.aoEstudar = f; }, pedirEstudo: (valor, idade) => pedir({ a: "educacao.melhorar", valor, idade }),
  });
  const bestiario = Bestiario({
    h, bt, btIco, ico, campo, numero, folha, recado, pedir, confirmar, limpaNum, foto, V, sis, ui, mestre: () => S.mestre, criador: () => criador, centro: () => mapa.centroLivre(),
    rolarDaFicha, abrirDados, ligarSom: () => Som.ligar(),
  });
  const mudarVisual = (f) => criador.visual({ titulo: f.boneco ? "Mudar visual" : "Montar miniatura", sid: f.sistemaId, boneco: f.boneco, cor: corDe(f.dono), criaturas: S.mestre, aoSalvar: (b) => pedir({ a: "ficha.campo", fid: f.id, campo: ["boneco"], valor: b }) });
  function listaFichas(fs) {
    if (!S.mestre) return h("div", { class: "vazio-ficha" }, h("h2", {}, "Quem você vai ser?"), h("p", {}, "Crie seu personagem para ter ficha, inventário e uma peça no mapa."), bt("Criar personagem", criarFicha, { class: "forte" }), bt("Ler as regras do jogo", bestiario.regras));
    const g = (t, l) => (l.length ? [h("h3", {}, t), h("div", { class: "lista" }, l.map((f) => h("button", { type: "button", class: "item-ficha", onclick: () => { ui.fid = f.id; ui.parteFicha = "ficha"; pintar("ficha"); $("pFicha").scrollTop = 0; } }, foto(f.nome, corDe(f.dono), f), h("span", {}, h("b", {}, f.nome), h("small", {}, f.dono === "mestre" ? f.resumo || "Personagem do mestre" : `${nomeDe(f.dono)}${f.resumo ? " · " + f.resumo : ""}`)), barraDe(f) ? h("em", {}, `${barraDe(f).v}/${barraDe(f).max}`) : null)))] : []);
    return [h("div", { class: "painel-topo" }, h("h2", {}, "Fichas"), bt("Nova ficha", criarFicha, { class: "forte", i: "mais" })), h("div", { class: "botoes acervo" }, bt("Monstros", bestiario.monstros), bt(Acervo.classes(sis().id).length ? "Ocupações" : "Classes", bestiario.classes), bt("Regras", bestiario.regras)), fs.length ? null : h("p", { class: "nota" }, "Aqui ficam as fichas dos jogadores e dos seus monstros e personagens. As suas só você vê."), g("Jogadores", fs.filter((f) => f.dono !== "mestre")), g("Do mestre", fs.filter((f) => f.dono === "mestre"))];
  }
  const editar = (f, campo, valor) => gravar(f.id + campo.join(), { a: "ficha.campo", fid: f.id, campo, valor });
  function umaFicha(f, fs) {
    const s = sis(f.sistemaId), noMapa = V().mapa.pecas.some((p) => p.fid === f.id);
    const topo = h("div", { class: "ficha-topo" },
      S.mestre ? btIco("volta", "Todas as fichas", () => { ui.fid = null; pintar("ficha"); }) : fs.length > 1 ? null : null,
      h("button", { type: "button", class: "retrato", "aria-label": f.boneco ? "Mudar visual" : "Montar miniatura", onclick: () => mudarVisual(V().fichas[f.id] || f) }, foto(f.nome, corDe(f.dono), f, "grande")),
      h("div", { class: "ficha-nome" }, h("input", { class: "nome" + (f.nome.length > 15 ? " comprido" : ""), "aria-label": "Nome", maxlength: 40, value: f.nome, onchange: (e) => editar(f, ["nome"], e.target.value) }), h("input", { "aria-label": "Resumo", maxlength: 120, placeholder: "Classe, raça, nível…", value: f.resumo, onchange: (e) => editar(f, ["resumo"], e.target.value) })));
    const visual = h("div", { class: "botoes ficha-visual" }, bt(f.boneco ? "Mudar visual" : "Montar miniatura", () => mudarVisual(V().fichas[f.id] || f), { i: "editar" }),
      h("label", { class: "botao" }, ico("foto"), f.retrato ? "Trocar foto" : "Usar foto", h("input", { type: "file", accept: "image/*", onchange: async (e) => { const a = e.target.files[0]; if (!a) return; try { recado("Enviando o retrato…"); const r = await S.enviarArquivo(await preparar(a, 512)); editar(f, ["retrato"], r.id); } catch (x) { falhou(x); } } })),
      f.retrato ? bt("Tirar foto", () => editar(f, ["retrato"], null)) : null);
    const partesF = h("div", { class: "segmento" }, [["ficha", "Ficha"], ["inventario", `Inventário${f.inventario.length ? ` (${f.inventario.length})` : ""}`], ["notas", "Notas"]].map(([k, t]) => bt(t, () => { ui.parteFicha = k; pintar("ficha"); }, { class: ui.parteFicha === k ? "ativa" : "" })));
    const troca = !S.mestre && (fs.length > 1 || fs.length < 6) ? h("div", { class: "meus" }, fs.length > 1 ? fs.map((x) => bt(x.nome, () => { ui.fid = x.id; pintar("ficha"); }, { class: x.id === f.id ? "ativa" : "" })) : null, bt("Outro personagem", criarFicha, { i: "mais" })) : null;
    const corpo = ui.parteFicha === "inventario" ? inventario(f) : ui.parteFicha === "notas" ? [campo("Notas do personagem", h("textarea", { class: "notas", rows: 14, maxlength: 20000, value: f.notas, placeholder: "História, aliados, magias, pistas…", oninput: (e) => { clearTimeout(ui.tNotas); const t = e.target; ui.tNotas = setTimeout(() => editar(f, ["notas"], t.value), 1500); }, onchange: (e) => editar(f, ["notas"], e.target.value) }))] : fichaCorpo(f, s);
    const pe = h("div", { class: "botoes ficha-pe" }, noMapa ? null : bt("Pôr no mapa", () => { const c = mapa.centroLivre(); (S.mestre ? pedir({ a: "peca.nova", fid: f.id, nome: f.nome, ...c, oculta: f.dono === "mestre" }) : pedir({ a: "peca.minha", fid: f.id, ...c })).then((ok) => { if (ok) { recado(S.mestre && f.dono === "mestre" ? "No mapa, ainda escondido dos jogadores." : "Peça colocada no mapa."); aba("mesa"); } }); }, { i: "mesa" }),
      V().turnos.ativo && !V().turnos.ordem.some((o) => o.fid === f.id) ? bt("Rolar iniciativa", () => iniciativa(f), { i: "d20" }) : null,
      !f.criatura && Acervo.derivados(f.sistemaId, f.atributos) ? bt("Recalcular pelos atributos", () => confirmar("Recalcular a ficha", "Vida, magia, movimento, dano extra e corpo voltam a sair dos atributos e da idade.", "Recalcular", () => pedir({ a: "ficha.derivar", fid: f.id }))) : null, S.mestre ? null : bt("Regras do jogo", bestiario.regras),
      S.mestre ? bt("Entregar a um jogador", () => { const q = h("select", {}, h("option", { value: "mestre" }, "Fica com o mestre"), V().mesa.jogadores.map((j) => h("option", { value: j.id, selected: f.dono === j.id }, j.nome))); folha("De quem é esta ficha", campo("Dono", q), [{ t: "Salvar", c: "forte", f: () => pedir({ a: "ficha.dono", fid: f.id, dono: q.value }) }]); }) : null,
      S.mestre ? bt("Duplicar", () => pedir({ a: "ficha.copiar", fid: f.id }).then((ok) => ok && recado("Cópia criada nas fichas do mestre."))) : null,
      bt("Apagar ficha", () => confirmar("Apagar ficha", `Apagar ${f.nome} com inventário e notas? Não dá para desfazer.`, "Apagar", () => { ui.fid = null; return pedir({ a: "ficha.apagar", fid: f.id }); }), { class: "perigo", i: "lixo" }));
    return [troca, topo, visual, partesF, h("div", { class: "ficha-corpo" }, corpo), pe];
  }
  function fichaCorpo(f, s) {
    // A ficha de monstro mostra só o que ele tem; a de personagem, tudo o que o jogo pede.
    const c = !!f.criatura, m = s.ficha, dele = (parte) => (c ? m[parte].filter((x) => Object.prototype.hasOwnProperty.call(f[parte], x.id)) : m[parte]), recs = dele("recursos"), atrs = dele("atributos"), pers = dele("pericias"), out = [];
    const barras = recs.filter((r) => r.tipo === "barra"), demais = recs.filter((r) => r.tipo !== "barra");
    if (barras.length) out.push(h("div", { class: "recursos" }, barras.map((r) => recurso(f, r))));
    if (atrs.length) out.push(h("h3", {}, "Atributos"), h("div", { class: "atributos" }, atrs.map((a) => { const conv = Sistemas.modificador(f.sistemaId, 14, a.id) !== 14, md = h("button", { type: "button", class: "mod", "aria-label": `Rolar ${a.nome}`, onclick: () => rolarDaFicha(V().fichas[f.id], "atributo", a.id, a.nome) }); const pm = (v) => { const x = Sistemas.modificador(f.sistemaId, v, a.id); md.replaceChildren(conv ? (x >= 0 ? "+" + x : String(x)) : ico("d20")); }; pm(f.atributos[a.id]); return h("div", { class: "atributo" }, h("span", {}, a.nome), numero(f.atributos[a.id], { "aria-label": a.nome, oninput: (e) => pm(Number(limpaNum(e)) || 0), onchange: (e) => editar(f, ["atributos", a.id], limpaNum(e)) }), md); })));
    if (demais.length) out.push(h("h3", {}, "Recursos"), h("div", { class: "recursos" }, demais.map((r) => recurso(f, r))));
    out.push(bestiario.sanidade(f), ...bestiario.ataques(f));
    if (m.pericias.length) out.push(...pericias(f, m.pericias, pers));
    out.push(h("h3", {}, "Condições"), h("div", { class: "chips ruins" }, f.condicoes.map((c) => h("button", { type: "button", class: "chip tem", "aria-label": `Tirar ${c}`, onclick: () => editar(f, ["condicoes"], f.condicoes.filter((x) => x !== c)) }, c, ico("fechar"))), bt("Acrescentar", () => { const o = h("input", { maxlength: 40, placeholder: "Outra condição" }); const lista = (s.condicoes || []).filter((c) => !f.condicoes.includes(c)); const d = folha("Condições", [h("div", { class: "chips" }, lista.map((c) => bt(c, () => { d.fechar(); editar(f, ["condicoes"], [...f.condicoes, c]); }, { class: "chip" }))), campo("Outra", o)], [{ t: "Acrescentar", c: "forte", f: () => o.value.trim() ? editar(f, ["condicoes"], [...f.condicoes, o.value]) : true }]); }, { class: "chip", i: "mais" })));
    const outros = dele("outros"); if (outros.length) out.push(h("h3", {}, "Detalhes"), h("div", { class: "outros" }, outros.map((o) => campo(o.nome, o.tipo === "numero" ? numero(f.outros[o.id], { onchange: (e) => editar(f, ["outros", o.id], e.target.value) }) : h("textarea", { rows: 1, maxlength: 2000, value: f.outros[o.id], onfocus: (e) => { e.target.style.height = Math.max(46, e.target.scrollHeight) + "px"; }, onchange: (e) => editar(f, ["outros", o.id], e.target.value) }), { class: o.tipo === "numero" || CURTOS.includes(o.id) ? "curto" : "" }))));
    out.push(h("h3", {}, c ? "Poderes e detalhes" : "Seus campos"), f.extras.map((x) => h("div", { class: "extra" + (x.valor.length > 40 ? " longo" : "") }, h("input", { "aria-label": "Nome do campo", maxlength: 60, value: x.nome, onchange: (e) => pedir({ a: "extra.por", fid: f.id, id: x.id, nome: e.target.value, valor: x.valor }) }), x.valor.length > 40 ? h("textarea", { rows: Math.min(6, Math.ceil(x.valor.length / 38)), "aria-label": x.nome, maxlength: 600, value: x.valor, onchange: (e) => pedir({ a: "extra.por", fid: f.id, id: x.id, nome: x.nome, valor: e.target.value }) }) : h("input", { "aria-label": x.nome, maxlength: 600, value: x.valor, onchange: (e) => pedir({ a: "extra.por", fid: f.id, id: x.id, nome: x.nome, valor: e.target.value }) }), btIco("lixo", `Apagar ${x.nome}`, () => pedir({ a: "extra.tirar", fid: f.id, id: x.id })))), bt("Novo campo", () => pedir({ a: "extra.por", fid: f.id, nome: "Novo campo", valor: "" }), { i: "mais" }));
    return out;
  }
  const CURTOS = ["mov", "dano_extra", "corpo"]; // textos de poucas letras cabem lado a lado
  // Lista curta aparece inteira. Na longa vêm primeiro as que a pessoa treinou, e o resto fica recolhido com busca.
  function pericias(f, todas, dele) {
    const linha = (p) => h("div", { class: "pericia", dados: { nome: semAcento(p.nome) } }, h("button", { type: "button", onclick: () => rolarDaFicha(V().fichas[f.id], "pericia", p.id, p.nome) }, ico("d20"), p.nome), numero(f.pericias[p.id], { "aria-label": p.nome, onchange: (e) => editar(f, ["pericias", p.id], limpaNum(e)) }), f.criatura ? btIco("fechar", `Tirar ${p.nome}`, () => editar(f, ["pericias", p.id], null)) : null), lista = (l) => h("div", { class: "pericias" }, l.map(linha));
    if (f.criatura) { const livres = todas.filter((p) => !dele.includes(p)); return [h("h3", {}, "Perícias"), dele.length ? lista(dele) : null, livres.length ? h("select", { class: "mais-pericia", "aria-label": "Acrescentar perícia", onchange: (e) => { const k = e.target.value; e.target.blur(); if (k) editar(f, ["pericias", k], f.sistemaId === "coc7e" ? 40 : 1); } }, h("option", { value: "" }, "Acrescentar perícia…"), livres.map((p) => h("option", { value: p.id }, p.nome))) : null]; }
    if (todas.length <= 24) return [h("h3", {}, "Perícias"), lista(todas)];
    const treinada = (p) => Number(f.pericias[p.id]) > (p.padrao || 0), boas = todas.filter(treinada).sort((a, b) => f.pericias[b.id] - f.pericias[a.id]), resto = todas.filter((p) => !treinada(p));
    const corpo = lista(resto), filtrar = (t) => { const q = semAcento(t.trim()); for (const e of corpo.children) e.hidden = !!q && !e.dataset.nome.includes(q); }, busca = h("input", { type: "search", placeholder: "Procurar perícia", "aria-label": "Procurar perícia", autocomplete: "off", value: ui.busca, oninput: (e) => { ui.busca = e.target.value; filtrar(ui.busca); } }); filtrar(ui.busca);
    return [h("h3", {}, "Perícias"), boas.length ? lista(boas) : null, h("details", { class: "mais-pericias", open: !!ui.maisPericias, ontoggle: (e) => { ui.maisPericias = e.target.open; } }, h("summary", {}, `Mais ${resto.length} perícias`), busca, corpo)];
  }
  function recurso(f, r) {
    const v = f.recursos[r.id]; if (!v) return null;
    const poe = (n) => editar(f, ["recursos", r.id, "v"], n);
    const campoV = numero(v.v, { "aria-label": r.nome, onchange: (e) => { const n = Number(limpaNum(e)); if (Number.isFinite(n)) naTela = n; poe(limpaNum(e)); } }); let naTela = Number(v.v) || 0;
    // O número muda na hora, com os mesmos limites do mestre; se o pedido falhar, volta ao que vale na mesa.
    const min = r.min != null ? r.min : r.tipo === "barra" ? -9999 : 0;
    const soma = (n) => {
      campoV.blur(); const max = r.tipo === "contador" ? 9999 : Number(v.max) || 0;
      naTela = n > 0 ? Math.max(naTela, Math.min(max, naTela + n)) : Math.min(naTela, Math.max(min, naTela + n)); campoV.value = naTela;
      pedir({ a: "ficha.soma", fid: f.id, k: r.id, n }).then((ok) => { const g = !ok && S && V().fichas[f.id]; if (g && g.recursos[r.id]) campoV.value = naTela = Number(g.recursos[r.id].v) || 0; });
    };
    if (r.tipo === "caixas" && v.max <= 24) return h("div", { class: "recurso" }, h("div", { class: "rec-topo" }, h("span", {}, r.nome), h("label", {}, "de ", numero(v.max, { "aria-label": `Máximo de ${r.nome}`, onchange: (e) => editar(f, ["recursos", r.id, "max"], limpaNum(e)) }))), h("div", { class: "caixas" }, [...Array(Math.max(0, Math.round(v.max)))].map((_, i) => h("button", { type: "button", class: i < v.v ? "cheia" : "", "aria-label": `${r.nome} ${i + 1}`, "aria-pressed": String(i < v.v), onclick: () => poe(v.v === i + 1 ? i : i + 1) }))));
    const barra = r.tipo === "barra";
    return h("div", { class: "recurso" + (barra ? " barra" : ""), dados: { rec: r.id } }, h("div", { class: "rec-topo" }, h("span", {}, r.nome), barra ? h("label", {}, "máx. ", numero(v.max, { "aria-label": `Máximo de ${r.nome}`, onchange: (e) => editar(f, ["recursos", r.id, "max"], limpaNum(e)) })) : null), h("div", { class: "contador" }, btIco("menos", `Diminuir ${r.nome}`, () => soma(-1)), campoV, btIco("mais", `Aumentar ${r.nome}`, () => soma(1))), barra ? h("div", { class: "medidor" }, h("i", { estilo: { width: (v.max > 0 ? Math.max(0, Math.min(100, v.v / v.max * 100)) : 0) + "%" } })) : null);
  }
  function inventario(f) {
    const peso = f.inventario.reduce((s, i) => s + i.qtd * i.peso, 0), item = (i) => h("div", { class: "item" + (i.equipado ? " eq" : "") }, h("button", { type: "button", class: "item-abre", onclick: () => editarItem(f, i) }, h("b", {}, i.nome), h("small", {}, [i.equipado ? "Equipado" : null, i.peso ? `${(i.qtd * i.peso).toLocaleString("pt-BR")} kg` : null, i.desc].filter(Boolean).join(" · "))), h("div", { class: "contador" }, btIco("menos", `Tirar um ${i.nome}`, () => i.qtd <= 1 ? confirmar("Tirar do inventário", `Acabou ${i.nome}? O item sai da lista.`, "Tirar", () => pedir({ a: "item.tirar", fid: f.id, id: i.id })) : pedir({ a: "item.soma", fid: f.id, id: i.id, n: -1 })), h("span", {}, i.qtd), btIco("mais", `Mais um ${i.nome}`, () => pedir({ a: "item.soma", fid: f.id, id: i.id, n: 1 }))));
    const ord = [...f.inventario].sort((a, b) => b.equipado - a.equipado || a.nome.localeCompare(b.nome, "pt-BR"));
    return [h("div", { class: "inv-topo" }, campo("Dinheiro", h("input", { maxlength: 80, value: f.moedas, placeholder: "Ex.: 25 moedas", onchange: (e) => editar(f, ["moedas"], e.target.value) })), h("div", { class: "peso" }, h("b", {}, peso.toLocaleString("pt-BR", { maximumFractionDigits: 1 })), h("small", {}, "kg no total"))), bt("Novo item", () => editarItem(f, null), { class: "forte", i: "mais" }), ord.length ? h("div", { class: "itens" }, ord.map(item)) : h("p", { class: "nota" }, "A mochila está vazia. Anote armas, poções, tesouros e o que mais o personagem carrega.")];
  }
  function editarItem(f, i) {
    const n = h("input", { maxlength: 80, value: i ? i.nome : "", placeholder: "Ex.: Espada longa" }), q = numero(i ? i.qtd : 1), p = h("input", { inputmode: "decimal", value: i ? String(i.peso).replace(".", ",") : "0", onfocus: (e) => e.target.select() }), de = h("textarea", { rows: 3, maxlength: 1000, value: i ? i.desc : "", placeholder: "Dano, efeito, história…" }), eq = h("input", { type: "checkbox", checked: i ? i.equipado : false });
    const alvos = i ? Object.values(V().fichas).filter((x) => x.id !== f.id && (S.mestre || x.dono !== "mestre")) : [];
    const d = folha(i ? i.nome : "Novo item", [campo("Nome", n), h("div", { class: "dupla" }, campo("Quantidade", q), campo("Peso de cada (kg)", p)), campo("Descrição", de), h("label", { class: "marca" }, eq, "Equipado"), i ? h("div", { class: "botoes" }, alvos.length ? bt("Entregar a outro personagem", () => { d.fechar(); const s = h("select", {}, alvos.map((x) => h("option", { value: x.id }, x.nome))), qq = numero(1); folha(`Entregar ${i.nome}`, [campo("Para", s), campo(`Quantidade (você tem ${i.qtd})`, qq)], [{ t: "Entregar", c: "forte", f: () => pedir({ a: "item.dar", fid: f.id, id: i.id, para: s.value, qtd: qq.value }) }]); }, { i: "dar" }) : null, bt("Apagar item", () => { d.fechar(); confirmar("Apagar item", `Apagar ${i.nome} do inventário?`, "Apagar", () => pedir({ a: "item.tirar", fid: f.id, id: i.id })); }, { class: "perigo", i: "lixo" })) : null],
      [{ t: "Salvar", c: "forte", f: () => pedir({ a: "item.por", fid: f.id, item: { id: i ? i.id : null, nome: n.value, qtd: q.value, peso: String(p.value).replace(",", "."), desc: de.value, equipado: eq.checked } }) }]);
  }

  // ---------- som ----------
  const MOEDA = { espada: "espadas", tambor: "tambores" };
  const NOME_EFEITO = { espada: "Espadas", porta: "Porta", trovao: "Trovão", tambor: "Tambores", moedas: "Moedas", magia: "Magia", rugido: "Rugido", sino: "Sino", passos: "Passos", vitoria: "Vitória" };
  parte("som", "somCorpo", () => JSON.stringify([V().audio, ui.som, ui.somErro, ui.videoTitulo, S.mestre]), () => {
    const a = V().audio, link = h("input", { inputmode: "url", placeholder: "Cole o link do YouTube", autocapitalize: "none", autocomplete: "off", "aria-label": "Link do YouTube" });
    const sit = { vazia: S.mestre ? "Nenhuma trilha tocando." : "O mestre ainda não pôs uma trilha.", erro: ui.somErro, bloqueada: "O aparelho segurou o som. Toque direto no vídeo para ouvir.", pausada: "Pausada", acabou: "A trilha acabou.", carregando: "Abrindo…", tocando: "Tocando para a mesa" }[ui.som];
    const tocar = (id) => pedir({ a: "audio", video: id, tocando: true });
    $("video").classList.toggle("tem", !!a.video);
    const faixa = (rot, v, max, f) => campo(rot, h("input", { type: "range", min: 0, max, step: max > 1 ? 1 : 0.05, value: v, oninput: (e) => f(Number(e.target.value)) }));
    return [h("div", { class: "trilha" }, a.video && ui.videoTitulo ? h("b", {}, ui.videoTitulo) : null, h("p", { class: ui.som === "bloqueada" || ui.som === "erro" ? "alerta" : "nota" }, sit), ui.som === "bloqueada" ? bt("Ouvir a trilha", () => trilha.tocarAqui(), { class: "forte", i: "tocar" }) : null),
      S.mestre ? [a.video ? h("div", { class: "botoes" }, a.tocando ? bt("Pausar para todos", () => pedir({ a: "audio", tocando: false, pos: trilha.onde() }), { i: "pausar" }) : bt("Tocar para todos", () => pedir({ a: "audio", tocando: true, pos: trilha.onde() }), { i: "tocar", class: "forte" }), bt("Do começo", () => pedir({ a: "audio", tocando: true, pos: 0 })), bt("Tirar", () => pedir({ a: "audio", video: null })), h("label", { class: "marca" }, h("input", { type: "checkbox", checked: a.repetir, onchange: (e) => pedir({ a: "audio", repetir: e.target.checked, pos: trilha.onde() }) }), "Repetir")) : null,
        h("form", { class: "livre", onsubmit: (e) => { e.preventDefault(); const id = Som.idDoLink(link.value); if (!id) return recado("Não achei o vídeo nesse link.", "ruim"); link.blur(); tocar(id); } }, link, h("button", { class: "forte" }, "Tocar")),
        h("h3", {}, "Efeitos para a mesa"), h("div", { class: "efeitos" }, EFEITOS.map((n) => bt([h("img", { src: Temas.arte("mo-" + (MOEDA[n] || n)), dados: { arte: "mo-" + (MOEDA[n] || n) }, alt: "", width: 76, height: 76 }), NOME_EFEITO[n]], () => { Som.ligar(); pedir({ a: "efeito", nome: n }); })))] : null,
      h("h3", {}, "Volume neste aparelho"), faixa("Trilha", trilha.volume, 100, (v) => trilha.volumeDe(v)), faixa("Dados e efeitos", Som.volume, 1, (v) => { Som.volume = v; }), bt("Testar o som", async () => { const ok = await Som.testar(); recado(!ok ? "O aparelho segurou o som. Toque de novo em Testar o som." : Som.volume > 0 ? "Um sino tocou. Se não ouviu, aumente o volume e tire o aparelho do silencioso." : "O volume de dados e efeitos está no zero.", ok && Som.volume > 0 ? "" : "ruim"); }, { i: "som" }),
      Som.IOS ? [h("label", { class: "marca" }, h("input", { type: "checkbox", checked: Som.noSilencioso, onchange: (e) => Som.tocarNoSilencioso(e.target.checked) }), "Tocar mesmo no modo silencioso"), h("p", { class: "nota" }, "Se isso interromper sua chamada de voz ou sua música, desligue.")] : null, h("p", { class: "nota" }, "No iPhone e no iPad o volume da trilha segue os botões do aparelho."),
      S.mestre ? null : h("div", { class: "botoes" }, bt("Sair da mesa", sairDaMesa, { class: "perigo" }))];
  });

  // ---------- escudo do mestre ----------
  const NOME_FUNDO = { pergaminho: "Pergaminho", pedra: "Masmorra", grama: "Campo", areia: "Deserto", agua: "Mar", madeira: "Taverna", ladrilho: "Ladrilho", concreto: "Concreto", asfalto: "Asfalto" };
  const link = () => `${location.origin}${location.pathname}#${S.mesa.e.codigo}${S.selo ? "." + S.selo : ""}`;
  async function copiar(t) { try { await navigator.clipboard.writeText(t); recado("Convite copiado."); } catch (_) { folha("Convite", h("p", { class: "copiavel" }, t)); } }
  function convite() {
    const c = S.mesa.e.codigo;
    folha("Chame os jogadores", [h("p", {}, "Mande o convite para até 6 pessoas. Elas abrem no navegador do celular, tablet ou computador, sem conta e sem instalar."), h("p", { class: "codigo", role: "img", "aria-label": `Código ${[...c].join(" ")}` }, [c.slice(0, 4), c.slice(4)].map((q) => [h("span", { class: "quatro" }, [...q].map((x) => h("i", {}, x))), " "]))],
      [navigator.share ? { t: "Compartilhar", c: "forte", f: () => { navigator.share({ title: V().mesa.nome, text: `Vem jogar: ${V().mesa.nome}`, url: link() }).catch(() => {}); return false; } } : null, { t: "Copiar convite", c: navigator.share ? "" : "forte", f: () => { copiar(link()); return false; } }].filter(Boolean));
  }
  parte("mestre", "pMestre", () => S.mestre ? JSON.stringify([V().mesa, V().mapa.fundo, V().mapa.cenario, V().mapa.luz, !!mapa.v3, mapa.falhou3D, Temas.id, V().mapa.imagem, V().mapa.cols, V().mapa.lins, V().mapa.grade, V().mapa.nevoa, V().mapa.medida, V().relogios, V().turnos.ativo, V().notas, V().cena, S.situacao(), S.selo]) : "", () => {
    if (!S.mestre) return [];
    const v = V(), m = v.mapa, s = sis(), lugar = Cenarios.de(m, Temas.id), medida = (k, r) => campo(r, numero(m[k], { onchange: (e) => pedir({ a: "mapa.config", [k]: limpaNum(e) }) }));
    const peca = () => { const n = h("input", { maxlength: 40, placeholder: "Ex.: Baú, Goblin 1" }), c = h("input", { type: "color", value: "#4a4f57" }), o = h("input", { type: "checkbox", checked: true }), q = numero(1); folha("Nova peça", [campo("Nome", n), h("div", { class: "dupla" }, campo("Quantas", q), campo("Cor", c)), h("label", { class: "marca" }, o, "Começa escondida dos jogadores"), h("p", { class: "nota" }, "Para um inimigo com vida e ataques, use Monstros.")], [{ t: "Pôr no mapa", c: "forte", f: async () => { const t = Math.max(1, Math.min(20, Number(q.value) || 1)); for (let i = 0; i < t; i++) if (!(await pedir({ a: "peca.nova", nome: (n.value.trim() || "Peça") + (t > 1 ? ` ${i + 1}` : ""), cor: c.value, oculta: o.checked, ...mapa.centroLivre() }))) return false; aba("mesa"); } }]); };
    // A primeira imagem encolhe a mesa quadrada para o formato dela, senão as pontas ficariam cortadas.
    const proporcao = (l) => { if (!l || Math.max(m.cols, m.lins) !== LADO) return {}; const k = LADO / Math.max(...l); return { cols: Math.max(5, Math.round(l[0] * k)), lins: Math.max(5, Math.round(l[1] * k)), centro: true }; };
    const imagem = (rot, f, lado) => h("label", { class: "botao" }, ico("clipe"), rot, h("input", { type: "file", accept: "image/*", onchange: async (e) => { const a = e.target.files[0]; if (!a) return; e.target.value = ""; try { recado("Preparando a imagem…"); const { lados, ...pronta } = await preparar(a, lado), r = await S.enviarArquivo(pronta); await f(r.id, lados); } catch (x) { falhou(x); } } }));
    const nsis = h("select", { onchange: () => { const id = nsis.value; nsis.blur(); /* senão a janela devolve o foco ao fechar e o painel não se refaz */ confirmar("Trocar o sistema", `Usar ${sis2(id)} nesta mesa? As fichas já criadas continuam com os campos antigos; as novas usam o novo sistema.`, "Trocar", async () => { const { sistemaId: antes, visual } = V().mesa, era = Temas.fundoDe(antes, visual), vem = Temas.fundoDe(id, visual), { imagem: comImagem, fundo } = V().mapa; if ((await pedir({ a: "mesa.config", sistemaId: id })) && !comImagem && fundo === era && vem !== era) pedir({ a: "mapa.config", fundo: vem }); }); nsis.value = v.mesa.sistemaId; } }, Sistemas.lista.map((x) => h("option", { value: x.id, selected: x.id === v.mesa.sistemaId }, x.nome)));
    return [h("div", { class: "painel-topo" }, h("h2", {}, "Escudo do mestre"), h("small", { class: S.situacao().ok ? "nota" : "alerta" }, S.situacao().texto)),
      h("div", { class: "convite" }, h("div", {}, h("span", {}, "Código da mesa"), h("b", {}, `${S.mesa.e.codigo.slice(0, 4)} ${S.mesa.e.codigo.slice(4)}`)), bt("Convidar", convite, { class: "forte" })),
      h("h3", {}, "Combate"), v.turnos.ativo ? h("div", { class: "botoes" }, bt("Pôr alguém na ordem", () => { const n = h("input", { maxlength: 40 }), i = numero(10), o = h("input", { type: "checkbox" }); folha("Pôr na ordem", [campo("Nome", n), porGrupos() ? null : campo("Iniciativa", i), h("label", { class: "marca" }, o, "Escondido dos jogadores")], [{ t: "Pôr na ordem", c: "forte", f: () => pedir({ a: "turno.por", nome: n.value, valor: i.value, oculta: o.checked }) }]); }), bt("Encerrar combate", () => confirmar("Encerrar combate", "A ordem de turnos será apagada.", "Encerrar", () => pedir({ a: "turno.encerrar" })), { class: "perigo" })) : h("div", { class: "botoes" }, bt("Começar combate", () => { pedir({ a: "turno.abrir" }); aba("mesa"); }, { class: "forte" })), s.iniciativa && s.iniciativa.nota ? h("p", { class: "nota" }, s.iniciativa.nota) : null,
      h("h3", {}, "Lugar"), h("div", { class: "lugares3d" }, Cenarios.IDS.filter((c) => c !== "liso").map((c) => h("button", { type: "button", class: "lugar" + (lugar === c ? " ativa" : ""), "aria-pressed": String(lugar === c), onclick: () => { aba("mesa"); pedir({ a: "mapa.config", cenario: c, imagem: null, ...(m.imagem ? { cols: Math.max(LADO, m.cols), lins: Math.max(LADO, m.lins), centro: true } : {}) }); } }, h("img", { src: `arte/3d/l-${c}.webp`, alt: "", width: 200, height: 130, loading: "lazy" }), h("span", {}, Cenarios.nome(c))))),
      mapa.v3 ? campo("Luz", h("select", { onchange: (e) => pedir({ a: "mapa.config", luz: e.target.value }) }, Cenarios.LUZES.map((l) => h("option", { value: l, selected: l === (m.luz || "") }, Cenarios.NOME_LUZ[l])))) : null,
      h("h4", {}, "Ou só o chão"), h("div", { class: "fundos" }, FUNDOS.map((f) => bt(NOME_FUNDO[f], () => pedir({ a: "mapa.config", cenario: "liso", fundo: f, imagem: null, ...(m.imagem ? { cols: Math.max(LADO, m.cols), lins: Math.max(LADO, m.lins), centro: true } : {}) }), { class: "fundo f-" + f + (!m.imagem && lugar === "liso" && m.fundo === f ? " ativa" : "") }))),
      h("div", { class: "botoes" }, imagem(m.imagem ? "Trocar a imagem do mapa" : "Usar uma imagem de mapa", (id, lados) => pedir({ a: "mapa.config", imagem: id, ...proporcao(lados) }), 2400), bt("Nova peça", peca, { i: "mais" }), bt("Monstros", bestiario.monstros, { i: "mais" })),
      h("div", { class: "tripla" }, medida("cols", "Colunas"), medida("lins", "Linhas"), campo("Casa vale", h("input", { maxlength: 20, value: m.medida, onchange: (e) => pedir({ a: "mapa.config", medida: e.target.value }) }))),
      h("label", { class: "marca" }, h("input", { type: "checkbox", checked: m.grade, onchange: (e) => pedir({ a: "mapa.config", grade: e.target.checked }) }), "Mostrar o quadriculado"),
      h("label", { class: "marca" }, h("input", { type: "checkbox", checked: !!mapa.v3, disabled: !!mapa.nunca3D, onchange: (e) => (e.target.checked ? mapa.ligar3D() : mapa.desligar3D(true)) }), mapa.nunca3D ? "Mesa em 3D (este aparelho não consegue abrir)" : mapa.falhou3D ? "Mesa em 3D (não abriu agora; toque para tentar de novo)" : "Mesa em 3D neste aparelho"),
      h("label", { class: "marca" }, h("input", { type: "checkbox", checked: m.nevoa, onchange: (e) => pedir({ a: "mapa.config", nevoa: e.target.checked }) }), "Névoa: jogadores só veem o que você revelar"),
      m.nevoa ? h("div", { class: "botoes" }, bt("Cobrir tudo", () => pedir({ a: "mapa.config", cobrirTudo: true })), bt("Revelar tudo", () => pedir({ a: "mapa.config", abrirTudo: true }))) : null, m.nevoa && m.imagem ? h("p", { class: "nota" }, "As peças sob a névoa ficam mesmo em segredo. Já a imagem do mapa vai inteira para os aparelhos: quem souber mexer nas ferramentas do navegador consegue vê-la.") : null,
      h("h3", {}, "Mostrar uma cena"), h("p", { class: "nota" }, "Uma imagem que cobre a mesa de todos: um lugar, um monstro, uma carta."), h("div", { class: "botoes" }, imagem("Escolher imagem", (id) => { const t = h("input", { maxlength: 100, placeholder: "Ex.: A torre em ruínas" }); folha("Mostrar cena", campo("Título (opcional)", t), [{ t: "Mostrar a todos", c: "forte", f: () => { ui.cenaFechada = null; aba("mesa"); return pedir({ a: "cena", imagem: id, titulo: t.value }); } }]); }, 1600), v.cena ? bt("Tirar a cena", () => pedir({ a: "cena" })) : null),
      h("h3", {}, "Relógios"), h("p", { class: "nota" }, "Para marcar um perigo chegando ou um objetivo avançando. Toque no relógio da mesa para encher uma fatia."), v.relogios.map((r) => h("div", { class: "linha-relogio" }, pizza(r), h("b", {}, r.nome), btIco("menos", `Esvaziar ${r.nome}`, () => pedir({ a: "relogio.por", id: r.id, cheias: Math.max(0, r.cheias - 1) })), btIco("mais", `Encher ${r.nome}`, () => pedir({ a: "relogio.por", id: r.id, cheias: Math.min(r.fatias, r.cheias + 1) })), btIco("lixo", `Apagar ${r.nome}`, () => pedir({ a: "relogio.tirar", id: r.id })))), h("div", { class: "botoes" }, bt("Novo relógio", () => { const n = h("input", { maxlength: 60, placeholder: "Ex.: Guardas chegando" }), q = h("select", {}, [4, 6, 8, 10, 12].map((x) => h("option", { value: x, selected: x === 6 }, `${x} fatias`))), o = h("input", { type: "checkbox" }); folha("Novo relógio", [campo("Nome", n), campo("Tamanho", q), h("label", { class: "marca" }, o, "Só o mestre vê")], [{ t: "Criar", c: "forte", f: () => pedir({ a: "relogio.por", nome: n.value, fatias: q.value, oculto: o.checked }) }]); }, { i: "mais" })),
      h("h3", {}, "Notas secretas"), h("textarea", { class: "notas", rows: 7, maxlength: 50000, "aria-label": "Notas secretas", placeholder: "Roteiro, segredos, nomes. Só você vê.", value: v.notas || "", oninput: (e) => { clearTimeout(ui.tNotas); const t = e.target; ui.tNotas = setTimeout(() => pedir({ a: "mesa.config", notas: t.value }), 800); }, onchange: (e) => { clearTimeout(ui.tNotas); pedir({ a: "mesa.config", notas: e.target.value }); } }),
      h("h3", {}, "A mesa"), campo("Nome da mesa", h("input", { maxlength: 60, value: v.mesa.nome, onchange: (e) => pedir({ a: "mesa.config", nome: e.target.value }) })), campo("Sistema de RPG", nsis),
      campo("Visual da mesa", h("select", { onchange: async (e) => { const visual = e.target.value, { sistemaId, visual: antes } = V().mesa, era = Temas.fundoDe(sistemaId, antes), vem = Temas.fundoDe(sistemaId, visual), { imagem: comImagem, fundo } = V().mapa; e.target.blur(); if ((await pedir({ a: "mesa.config", visual })) && !comImagem && fundo === era && vem !== era) pedir({ a: "mapa.config", fundo: vem }); } }, [["", `O do sistema (${Temas.TEMAS[Temas.de(v.mesa.sistemaId)].nome})`], ...Temas.lista.map((t) => [t, Temas.TEMAS[t].nome])].map(([k, t]) => h("option", { value: k, selected: k === v.mesa.visual }, t)))),
      h("div", { class: "botoes" }, bt(Acervo.classes(s.id).length ? "Ocupações desta mesa" : "Classes desta mesa", bestiario.classes), bt("Regras do jogo", bestiario.regras), sis().id === "coc7e" ? bt("Novo dia de jogo", () => confirmar("Novo dia de jogo", "A soma da Sanidade perdida no dia volta a zero para todos.", "Começar", () => pedir({ a: "dia.novo" }))) : null),
      h("details", {}, h("summary", {}, `Resumo de ${s.nome}`), s.turnos ? h("p", {}, s.turnos) : null, h("ul", {}, s.rolagens.map((r) => h("li", {}, h("b", {}, r.nome + ": "), r.leitura || r.formula))), s.observacoes ? h("p", { class: "nota" }, s.observacoes) : null, s.fonte ? h("p", {}, h("a", { href: s.fonte, target: "_blank", rel: "noopener noreferrer" }, "Fonte consultada")) : null),
      h("label", { class: "marca" }, h("input", { type: "checkbox", checked: v.mesa.trancada, onchange: (e) => pedir({ a: "mesa.config", trancada: e.target.checked }) }), "Trancar: ninguém novo entra"),
      h("p", { class: "nota" }, "A mesa mora só neste aparelho. Baixe uma cópia depois de cada sessão: o navegador pode apagar dados de sites que passam semanas sem uso."),
      h("div", { class: "botoes" }, bt("Baixar cópia da mesa", async () => { const t = await S.copia(), u = URL.createObjectURL(new Blob([t], { type: "application/json" })), k = h("a", { href: u, download: `tavola-${V().mesa.nome.replace(/[^\p{L}\p{N}]+/gu, "-")}.json` }); document.body.append(k); k.click(); k.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); recado("Guarde a cópia só com você: ela abre a mesa como mestre."); }, { i: "baixar" }), bt("Fechar a mesa", sairDaMesa, { class: "perigo" })), creditos()];
  });
  function creditos() { return h("details", { class: "creditos" }, h("summary", {}, "Créditos e licenças dos sistemas"), h("p", {}, "A Távola é independente e não tem ligação com as editoras. Os nomes dos jogos são dos seus donos e aparecem só para dizer com qual a mesa funciona."), Sistemas.lista.filter((s) => s.credito).map((s) => h("p", {}, h("b", {}, s.nome + ". "), s.credito)), h("p", {}, "Conexão: MQTT.js, licença MIT. Letras: Grenze e Grenze Gotisch, de Omnibus-Type; nos outros visuais, Limelight, Gupter, Big Shoulders Stencil, Barlow Semi Condensed e VT323, com medidas ajustadas; licença SIL OFL 1.1. Mesa em 3D: Three.js, licença MIT; parte dos personagens, paredes e móveis vem dos pacotes KayKit, de Kay Lousberg (www.kaylousberg.com), em domínio público (CC0). As peças, os dados e a cena de entrada foram feitos para a Távola.")); }

  // Com o teclado aberto, a tela encolhe para o campo e a última mensagem continuarem à vista.
  const vv = window.visualViewport;
  if (vv) { const acerta = () => { const r = document.documentElement, t = innerHeight - vv.height > 140 && vv.scale < 1.05; r.classList.toggle("teclado", t); r.style.setProperty("--alt", t ? vv.height + "px" : "100dvh"); r.style.setProperty("--topo", t ? vv.offsetTop + "px" : "0px"); if (t && S && chatAberto() && document.activeElement === $("texto")) rolarFim(true); }; vv.addEventListener("resize", acerta); vv.addEventListener("scroll", acerta); }

  // No iPhone, um toque às vezes não vira clique. Se isso acontecer, o clique é refeito, a não ser que o botão estivesse desligado na hora do toque.
  let ultimoClique = 0, toqueEm = null, rolou = 0;
  addEventListener("scroll", () => { rolou = performance.now(); }, true);
  addEventListener("click", () => { ultimoClique = performance.now(); }, true);
  addEventListener("pointerdown", (e) => { toqueEm = e.pointerType === "touch" && performance.now() - rolou > 250 ? { x: e.clientX, y: e.clientY, b: e.target.closest && e.target.closest("button") } : null; }, true);
  addEventListener("pointerup", (e) => { const t = toqueEm; toqueEm = null; if (!t || !t.b || t.b.disabled || Math.hypot(e.clientX - t.x, e.clientY - t.y) > 10) return; const em = performance.now(); setTimeout(() => { if (ultimoClique < em && t.b.isConnected && !t.b.disabled) t.b.click(); }, 380); }, true);
  addEventListener("pointercancel", () => { toqueEm = null; }, true);
  // Qualquer toque na mesa religa o som que o aparelho tiver cortado.
  for (const t of ["touchend", "click", "keydown"]) addEventListener(t, (e) => { if (!S) return; Som.ligar(); if (ui.som === "bloqueada" && (ui.tentou || 0) < 3 && performance.now() - (ui.insistiu || 0) > 1500 && !(e.target.closest && e.target.closest("#somCorpo"))) { ui.insistiu = performance.now(); ui.tentou = (ui.tentou || 0) + 1; trilha.tocarAqui(); } }, { capture: true, passive: true });

  window.__tavola = { get S() { return S; }, ui, get mapa() { return mapa; }, get trilha() { return trilha; } };
  addEventListener("hashchange", () => { if (!S) capa(); });
  capa();
})();
