/* Criador de personagem: classe, visual da miniatura e atributos, em três passos (quatro nos jogos em que a ocupação dá pontos de perícia).
   Também serve para mudar o visual depois. */
(function (raiz) {
  "use strict";
  const { Boneco, Sistemas, Acervo } = raiz, tem = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const ROTULO = { especie: "Espécie", corpo: "Corpo", pele: "Pele", cabelo: "Cabelo", corCabelo: "Cor do cabelo", barba: "Barba", rosto: "Rosto", roupa: "Roupa", cor1: "Cor principal", cor2: "Segunda cor", cabeca: "Na cabeça", arma: "Arma", outra: "Outra mão", costas: "Nas costas", efeito: "Efeito" };
  const ABAS = [["corpo", "Corpo", ["especie", "pele", "corpo"]], ["rosto", "Rosto", ["cabelo", "corCabelo", "barba", "rosto"]], ["roupa", "Roupa", ["cor1", "cor2", "roupa"]], ["cabeca", "Cabeça", ["cabeca"]], ["armas", "Armas", ["arma", "outra"]], ["extras", "Extras", ["costas", "efeito"]]];
  const QUADRO = { especie: "cabeca", cabelo: "cabeca", barba: "rosto", rosto: "rosto", cabeca: "cabeca", roupa: "corpo" };
  const DESCOBERTA = ["cabelo", "barba", "rosto"]; // com elmo não dá para escolher o rosto, então aqui ele sai
  const pontos = (n) => Math.round(n * Math.min(3, raiz.devicePixelRatio || 1));

  raiz.Criador = function (u) {
    const { h, bt, btIco, campo, numero, folha, recado, confirmar } = u;
    let rascunho = null;
    const tela = (alt, quadro = "inteiro") => { const q = Boneco.QUADROS[quadro], c = h("canvas", { "aria-hidden": "true" }); c.height = pontos(alt); c.width = Math.round(c.height * q[2] / q[3]); return c; };

    // O iPhone demora a devolver a memória de um canvas que saiu da tela, então ela é solta na hora.
    const soltar = (e) => e.querySelectorAll("canvas").forEach((c) => { c.width = c.height = 0; });
    // Folha que troca de conteúdo e de botões a cada passo, sem fechar.
    function janela(titulo, aoFechar) {
      const d = folha(titulo, null, [{ t: "" }], { class: "criador", aoFechar: () => { soltar(d); if (aoFechar) aoFechar(); } }), corpo = d.querySelector(".folha-corpo"), pe = d.querySelector(".folha-pe"), h2 = d.querySelector("h2"); let passos = 0;
      return { d, por(t, conteudo, acoes, cheio) {
        h2.textContent = t; d.setAttribute("aria-label", t); corpo.classList.toggle("cheio", !!cheio); soltar(corpo); corpo.replaceChildren(...[conteudo].flat().filter(Boolean)); corpo.scrollTop = 0;
        pe.replaceChildren(...acoes.filter(Boolean).map((a) => bt(a.t, async (e) => { const b = e.currentTarget; if (b.disabled) return; b.disabled = true; try { await a.f(); } finally { b.disabled = false; } }, { class: a.c || "" })));
        // O segundo toque de um toque duplo cairia no botão do passo seguinte, que nasce no mesmo lugar.
        if (passos++) { const novos = [...pe.children]; novos.forEach((b) => { b.disabled = true; b.classList.add("chegando"); }); setTimeout(() => novos.forEach((b) => { b.disabled = false; b.classList.remove("chegando"); }), 400); d.focus(); }
      } };
    }

    // ---------- visual: miniatura grande e as peças de cada parte do corpo ----------
    function montador(b0, cor, aoMudar) {
      let b = b0, aba = "corpo"; const abertas = {}; let miudos = [];
      const grande = tela(320), nota = h("p", { class: "nota-vitrine" }), abas = h("div", { class: "abas-visual", role: "tablist" }), opcoes = h("div", { class: "opcoes" });
      const pintaGrande = () => { const some = aba === "rosto" && b.cabeca !== "nada"; Boneco.pintar(grande, some ? { ...b, cabeca: "nada" } : b, { base: cor }); nota.textContent = some ? "Sem o que vai na cabeça, só para ver o rosto." : ""; };
      let mudada = null, quadroPedido = 0;
      const mudar = (novo, chave) => { b = novo; aoMudar(b); pintaGrande(); mudada = !quadroPedido || mudada === chave ? chave : ""; if (!quadroPedido) quadroPedido = requestAnimationFrame(() => { quadroPedido = 0; for (const m of miudos) m(mudada); }); };
      function pecas(k) {
        const suas = Boneco.CLASSES[b.classe][k], todas = Object.keys(Boneco.PECAS[k]), aberta = !Array.isArray(suas) || abertas[k];
        const lista = Array.isArray(suas) ? [...suas, ...todas.filter((x) => !suas.includes(x) && (aberta || x === b[k]))] : todas;
        const quadro = QUADRO[k] || "inteiro", muda = (id) => (k === "especie" ? Boneco.mudarEspecie(b, id) : { ...b, [k]: id });
        const bots = lista.map((id) => {
          const c = tela(quadro === "corpo" ? 74 : 84, quadro), ver = () => Boneco.pintar(c, DESCOBERTA.includes(k) ? { ...muda(id), cabeca: "nada" } : muda(id), { quadro }); ver();
          const e = bt([c, h("span", {}, Boneco.PECAS[k][id])], () => mudar(muda(id), k), { class: "peca-visual", dados: { peca: id } });
          const marca = () => { const sim = b[k] === id; e.classList.toggle("ativa", sim); e.setAttribute("aria-pressed", String(sim)); }; marca();
          miudos.push((qual) => { marca(); if (qual !== k) ver(); }); return e;
        });
        return h("section", { dados: { parte: k } }, h("h3", {}, ROTULO[k]), h("div", { class: "grade-visual" }, bots), aberta ? null : bt(`Ver as outras ${todas.length - lista.length} opções`, () => { abertas[k] = true; abrir(aba, true); }, { class: "mais-pecas", i: "mais" }));
      }
      function cores(k) {
        const cs = Boneco.CORES[k], livre = h("input", { type: "color", value: b[k], "aria-label": `${ROTULO[k]}: escolher outra`, oninput: (e) => mudar({ ...b, [k]: e.target.value }, k) }), fora = h("label", { class: "cor-livre" }, livre, h("span", {}, "Outra"));
        const bots = cs.map((c, i) => { const e = h("button", { type: "button", class: "cor", "aria-label": `${ROTULO[k]} ${i + 1}`, estilo: { "--c": c }, onclick: () => mudar({ ...b, [k]: c }, k) }); return e; });
        const marca = () => { bots.forEach((e, i) => { const sim = cs[i] === b[k]; e.classList.toggle("ativa", sim); e.setAttribute("aria-pressed", String(sim)); }); fora.classList.toggle("ativa", !cs.includes(b[k])); if (livre.value !== b[k]) livre.value = b[k]; }; marca(); miudos.push(marca);
        return h("section", { dados: { parte: k } }, h("h3", {}, ROTULO[k]), h("div", { class: "cores" }, bots, fora));
      }
      function abrir(id, fica) {
        const y = fica ? opcoes.scrollTop : 0; aba = id; miudos = []; soltar(opcoes);
        abas.replaceChildren(...ABAS.map(([k, t]) => bt(t, () => abrir(k), { role: "tab", class: k === aba ? "ativa" : "", "aria-selected": String(k === aba), dados: { visual: k } })));
        opcoes.replaceChildren(...ABAS.find((x) => x[0] === id)[2].map((k) => (tem(Boneco.CORES, k) ? cores(k) : pecas(k)))); opcoes.scrollTop = y; pintaGrande();
      }
      abrir(aba);
      return h("div", { class: "montar" }, h("div", { class: "vitrine" }, grande, nota, bt("Sortear", () => { const n = Boneco.sortear(b.classe); mudar(n, ""); abrir(aba, true); }, { i: "d20", class: "sortear" })), h("div", { class: "montar-lado" }, abas, opcoes));
    }

    // ---------- figura de criatura: escolhe o corpo e duas cores ----------
    function figurador(b0, cor, aoMudar) {
      let b = b0; const grande = tela(320), marcas = [], cores = h("div", { class: "cores" }), pinta = () => Boneco.pintar(grande, b, { base: cor });
      const mudar = (n) => { b = n; aoMudar(b); pinta(); for (const m of marcas) m(); };
      const corDe = (k, t) => h("label", { class: "cor-livre" }, h("input", { type: "color", value: b[k], "aria-label": t, oninput: (e) => mudar({ ...b, [k]: e.target.value }) }), h("span", {}, t)), verCores = () => cores.replaceChildren(corDe("cor1", "Cor do corpo"), corDe("cor2", "Segunda cor"));
      const bots = Object.entries(Boneco.FIGURAS).map(([id, f]) => { const c = tela(84), e = bt([c, h("span", {}, f.nome)], () => { mudar({ criatura: id, cor1: f.cores[0], cor2: f.cores[1] }); verCores(); }, { class: "peca-visual", dados: { criatura: id } }); Boneco.pintar(c, { criatura: id, cor1: f.cores[0], cor2: f.cores[1] }); const m = () => { const sim = b.criatura === id; e.classList.toggle("ativa", sim); e.setAttribute("aria-pressed", String(sim)); }; m(); marcas.push(m); return e; });
      verCores(); pinta();
      return h("div", { class: "montar" }, h("div", { class: "vitrine" }, grande), h("div", { class: "montar-lado" }, h("div", { class: "opcoes" }, cores, h("div", { class: "grade-visual figuras" }, bots))));
    }

    // Só o visual, para um personagem ou uma peça que já existe. aoSalvar(null) tira a miniatura. criaturas: também oferece as figuras de monstro.
    function visual(op) {
      let b = Boneco.limpar(op.boneco) || Boneco.padrao(op.classe || Boneco.classesDe(op.sid)[0].id), pessoa = b.criatura ? null : b, bicho = b.criatura ? b : null;
      const j = janela(op.titulo), salvar = async (v) => { if (await op.aoSalvar(v)) j.d.fechar(); };
      const daMesa = Boneco.classesDe(op.sid), ids = daMesa.map((c) => c.id), todas = [...daMesa, ...Object.keys(Boneco.CLASSES).filter((id) => !ids.includes(id)).map((id) => ({ id, nome: Boneco.CLASSES[id].nome }))];
      const muda = (n) => { b = n; if (n.criatura) bicho = n; else pessoa = n; };
      const trocar = (criatura) => { if (criatura === !!b.criatura) return; const [id, f] = Object.entries(Boneco.FIGURAS)[0]; muda(criatura ? bicho || { criatura: id, cor1: f.cores[0], cor2: f.cores[1] } : pessoa || Boneco.padrao(daMesa[0].id)); mostra(); };
      const mostra = () => {
        const classe = h("select", { "aria-label": "Classe", onchange: () => { muda(Boneco.vestir(b, classe.value)); mostra(); } }); classe.append(...todas.map((c) => h("option", { value: c.id, selected: c.id === b.classe }, c.nome)));
        const tipo = op.criaturas || bicho ? h("div", { class: "segmento" }, [["Pessoa", false], ["Criatura", true]].map(([t, v]) => bt(t, () => trocar(v), { class: v === !!b.criatura ? "ativa" : "", "aria-pressed": String(v === !!b.criatura) }))) : null;
        j.por(op.titulo, [h("div", { class: "classe-visual" }, tipo, b.criatura ? null : campo("Classe", classe)), b.criatura ? figurador(b, op.cor, muda) : montador(b, op.cor, muda)], [op.boneco && !op.semTirar ? { t: "Tirar miniatura", c: "perigo", f: () => confirmar("Tirar miniatura", "No tabuleiro volta a ficar só a peça redonda, e este visual se perde.", "Tirar", () => salvar(null)) } : null, { t: "Salvar visual", c: "forte", f: () => salvar(b) }], true);
      };
      mostra();
    }

    // ---------- personagem novo ----------
    const TONS = [2, 0, 4, 1, 5, 3], DO_ROSTO = ["pele", "corCabelo", "cabelo", "barba", "rosto", "corpo"], ORDEM_COC = ["int", "pod", "des", "con", "tam", "apa", "for"];
    const UTEIS = ["encontrar", "escutar", "esquivar", "primeiros_socorros", "furtividade", "briga", "ocultismo", "dirigir", "persuasao", "psicologia", "pistolas", "historia", "arremessar", "biblioteca"];
    function novo(op) {
      const s = Sistemas.obter(op.sid), regra = Sistemas.criacao(s.id), atributos = s.ficha.atributos, prontas = Acervo.classes(s.id), nomePer = (id) => (s.ficha.pericias.find((p) => p.id === id) || {}).nome;
      // Classes que o mestre criou vêm primeiro; depois as do jogo. Cada uma aponta para uma miniatura do catálogo.
      const daMesa = [...(op.classes || []).map((c) => ({ ...c, id: "mesa-" + c.id, jeito: {}, soma: Acervo.FORMULAS[c.formula], escolhas: c.pericias.length < 8 ? [[8 - c.pericias.length, null]] : [], minha: true })),
        ...(prontas.length ? prontas.map((c, i) => ({ ...c, jeito: { pele: Boneco.CORES.pele[TONS[i % 6]], corCabelo: Boneco.CORES.corCabelo[i % 5], ...c.jeito } })) : Boneco.classesDe(s.id).map((c) => ({ id: c.id, nome: c.nome, visual: c.id, jeito: {} })))];
      let E = rascunho; rascunho = null;
      if (!E || E.sid !== s.id || E.mesa !== op.mesa) { E = { sid: s.id, mesa: op.mesa, pedido: raiz.crypto.randomUUID ? raiz.crypto.randomUUID() : `p${Date.now()}${Math.floor(Math.random() * 1e9)}`, nome: "", cl: daMesa[0].id, b: null, sem: false, todas: false, atr: {}, idade: 30, per: {}, esc: [], mexeu: false, montou: false, itens: true, mapa: !op.mestre, troca: null }; for (const a of atributos) E.atr[a.id] = a.padrao == null ? 0 : a.padrao; }
      const classe = () => daMesa.find((c) => c.id === E.cl) || (!prontas.length && tem(Boneco.CLASSES, E.cl) ? { id: E.cl, nome: Boneco.CLASSES[E.cl].nome, visual: E.cl, jeito: {} } : daMesa[0]);
      E.cl = classe().id; // a classe do rascunho pode ter saído da mesa
      // Quem já montou o rosto não o perde ao trocar de classe.
      const daClasse = (c) => { if (!E.montou) return { ...Boneco.padrao(c.visual), ...c.jeito }; const j = { ...c.jeito }; for (const k of DO_ROSTO) delete j[k]; return { ...Boneco.vestir(E.b, c.visual), ...j }; };
      if (!E.b) { E.b = daClasse(classe()); distribuir(); }
      let feito = false, encherAtr = null; const j = janela("Seu personagem", () => { op.sorteio(null); op.estudo(null); if (!feito) rascunho = E; }); // fechou sem querer? volta de onde parou
      const pronto = () => { feito = true; if (rascunho === E) rascunho = null; j.d.fechar(); };
      const usar = (v) => { E.sorteado = !!v; E.edu = null; distribuir(v); E.mexeu = true; E.troca = null; if (encherAtr) encherAtr(); };
      op.estudo((v) => { if (E.edu != null) return; E.edu = v; E.atr.edu = v; E.mexeu = true; if (encherAtr) encherAtr(); });
      op.sorteio((v) => { usar(v); recado("Atributos sorteados. A mesa viu o resultado."); });
      const nomeClasse = () => classe().nome, comPontos = () => !E.sem && !!classe().credito;
      const resumo = () => (E.sem ? "" : [E.b.especie === "humano" && (prontas.length || Boneco.CLASSES[E.b.classe].grupo !== "fantasia") ? null : Boneco.PECAS.especie[E.b.especie], nomeClasse()].filter(Boolean).join(", "));

      function distribuir(valores) {
        const v = valores || (regra && regra.padroes); if (!v) return;
        const l = atributos.map((a) => a.id), c = classe(), pref = c.credito ? ["edu", ...(c.soma || []), ...ORDEM_COC] : Boneco.CLASSES[c.visual].ordem, ordem = regra.livre || !valores ? [...new Set(pref.filter((x) => l.includes(x)))] : l; for (const x of l) if (!ordem.includes(x)) ordem.push(x);
        ordem.forEach((x, i) => { if (v[i] != null) E.atr[x] = v[i]; });
      }

      // ---------- pontos de perícia (jogos com ocupação) ----------
      const base = (id) => (id === "esquivar" ? Math.floor(E.atr.des / 2) : id === "lingua_nativa" ? E.atr.edu : (s.ficha.pericias.find((p) => p.id === id) || {}).padrao || 0), valor = (id) => Math.max(base(id), tem(E.per, id) ? E.per[id] : 0);
      const vagas = () => classe().escolhas.flatMap(([n, de]) => Array(n).fill(de)), daOcupacao = () => [...new Set(["credito", ...classe().pericias, ...E.esc.filter(Boolean)])];
      const pode = (id) => id !== "mythos" && id !== "credito";
      function conta() {
        const oc = daOcupacao(), total = Math.floor(Acervo.pontosDe(classe(), E.atr)), pessoal = E.atr.int * 2; let gastoOc = 0, gastoP = 0;
        for (const p of s.ficha.pericias) { const g = valor(p.id) - base(p.id); if (oc.includes(p.id)) gastoOc += g; else gastoP += g; }
        const passou = Math.max(0, gastoOc - total); return { total, pessoal, faltaOc: Math.max(0, total - gastoOc), faltaP: pessoal - gastoP - passou };
      }
      // Preenche tudo de um jeito razoável, para quem quer jogar logo. A pessoa muda o que quiser depois.
      function sugerir() {
        const c = classe(); E.per = {}; E.esc = []; E.perDe = assina(c); E.perMexeu = false;
        for (const de of vagas()) E.esc.push((de || UTEIS).find((id) => pode(id) && !c.pericias.includes(id) && !E.esc.includes(id)) || null);
        E.per.credito = Math.min(c.credito[1], c.credito[0] + Math.round((c.credito[1] - c.credito[0]) / 20) * 5);
        const encher = (ids, falta, teto) => { for (let mudou = true; falta() > 0 && mudou;) { mudou = false; for (const id of ids) { const n = Math.min(5, falta(), teto - valor(id)); if (n > 0) { E.per[id] = valor(id) + n; mudou = true; } } } };
        const oc = daOcupacao().filter((x) => x !== "credito"); encher(oc, () => conta().faltaOc, 75); encher(oc, () => conta().faltaOc, 90);
        const soltas = UTEIS.filter((id) => !oc.includes(id)).slice(0, 5); encher(soltas, () => conta().faltaP, 70); encher(soltas, () => conta().faltaP, 90);
      }
      const assina = (c) => JSON.stringify([c.id, c.pericias, c.escolhas, c.credito, c.soma]); // se o mestre mudar a ocupação, a distribuição antiga não vale mais
      const prepararPericias = () => { if (E.perDe !== assina(classe()) || !E.perMexeu) sugerir(); };

      async function criar() {
        const pe = resumo(), outros = {}, c = classe(), extras = [], mais = {};
        if (!E.sem) for (const o of s.ficha.outros) if (o.tipo !== "numero") { if (["classe", "ocupacao", "funcao"].includes(o.id) && daMesa.some((x) => x.id === E.cl)) outros[o.id] = nomeClasse(); if (["especie", "raca", "ancestralidade", "arquetipo"].includes(o.id)) outros[o.id] = Boneco.PECAS.especie[E.b.especie]; }
        if (comPontos()) { prepararPericias(); mais.pericias = { ...E.per }; for (const id of Object.keys(mais.pericias)) mais.pericias[id] = valor(id); Object.assign(outros, { dinheiro: Acervo.dinheiro(valor("credito")), especialidades: c.especial || "" }); }
        if (s.ficha.outros.some((o) => o.id === "idade")) outros.idade = E.idade;
        if (!E.sem && c.minha && (c.desc || c.pericias.length)) extras.push({ nome: c.nome, valor: [c.desc, !c.credito && c.pericias.length ? "Perícias: " + c.pericias.map(nomePer).join(", ") + "." : ""].filter(Boolean).join(" ") });
        await op.criar({ pedido: E.pedido, nome: E.nome.trim() || (E.sem ? "" : nomeClasse()), boneco: E.sem ? null : E.b, resumo: pe, atributos: { ...E.atr }, outros, extras, ...mais, itens: !E.sem && E.itens ? Boneco.itens(E.b) : [] }, { mapa: E.mapa, pronto });
      }

      function passoClasse() {
        encherAtr = null;
        const nome = h("input", { maxlength: 40, placeholder: "Nome do personagem", autocomplete: "off", value: E.nome, oninput: (e) => { E.nome = e.target.value; } }), grade = h("div", {}), sobre = h("div", { class: "sobre-classe", "aria-live": "polite" });
        const contar = () => { const c = classe(); sobre.hidden = E.sem || !(c.desc || c.pericias && c.pericias.length); if (!sobre.hidden) sobre.replaceChildren(h("b", {}, c.nome), ...[c.desc ? h("p", {}, c.desc) : null, c.pericias && c.pericias.length ? h("p", { class: "nota" }, `${c.pericias.map(nomePer).join(", ")}${c.escolhas.length ? " e mais " + c.escolhas.reduce((n, x) => n + x[0], 0) + " à sua escolha" : ""}.${c.credito ? ` Crédito de ${c.credito[0]} a ${c.credito[1]}.` : ""}`) : null].filter(Boolean)); };
        const cartao = (c) => { const v = E.cl === c.id && !E.sem, t = tela(104), e = bt([t, h("span", {}, c.nome)], () => { if (E.cl !== c.id) { E.cl = c.id; E.b = daClasse(c); } E.sem = false; if (!E.mexeu) distribuir(); marcar(); }, { class: "classe" + (v ? " ativa" : ""), "aria-pressed": String(v), dados: { classe: c.id } }); Boneco.pintar(t, E.cl === c.id ? E.b : daClasse(c), { base: op.cor }); return e; };
        const pes = () => j.d.querySelector(".folha-pe .forte");
        const marcar = () => { grade.querySelectorAll(".classe").forEach((e) => { const sim = E.sem ? e.dataset.classe === "" : e.dataset.classe === E.cl; e.classList.toggle("ativa", sim); e.setAttribute("aria-pressed", String(sim)); }); if (pes()) pes().textContent = E.sem ? "Atributos" : "Montar visual"; contar(); };
        const encher = () => {
          const ids = daMesa.map((c) => c.id), mais = prontas.length ? [] : Object.keys(Boneco.CLASSES).filter((id) => !ids.includes(id)); if (mais.includes(E.cl)) E.todas = true;
          const grupos = E.todas ? Object.entries(Boneco.GRUPOS).map(([g, t]) => [t, mais.filter((id) => Boneco.CLASSES[id].grupo === g).map((id) => ({ id, nome: Boneco.CLASSES[id].nome, visual: id, jeito: {} }))]) : [];
          grade.replaceChildren(...[h("div", { class: "grade-classes" }, daMesa.map(cartao), op.mestre ? bt([h("i", { class: "sem-mini" }), h("span", {}, "Sem miniatura")], () => { E.sem = true; marcar(); }, { class: "classe" + (E.sem ? " ativa" : ""), dados: { classe: "" } }) : null),
            mais.length && !E.todas ? bt("Ver todas as classes", () => { E.todas = true; encher(); }, { class: "mais-pecas", i: "mais" }) : null, grupos.filter(([, l]) => l.length).map(([t, l]) => [h("h3", {}, t), h("div", { class: "grade-classes" }, l.map(cartao))])].flat(2).filter(Boolean));
        };
        encher(); contar();
        j.por(op.mestre ? "Nova ficha" : "Seu personagem", [campo("Nome", nome), h("h3", {}, prontas.length ? "Ocupação" : "Classe"), sobre, grade], [{ t: "Criar já", f: criar }, { t: E.sem ? "Atributos" : "Montar visual", c: "forte", f: () => (E.sem ? passoAtributos() : passoVisual()) }]);
      }
      function passoVisual() { encherAtr = null; j.por("Visual", montador(E.b, op.cor, (b) => { E.b = b; E.montou = true; }), [{ t: "Voltar", f: passoClasse }, { t: "Continuar", c: "forte", f: passoAtributos }], true); }
      const marca = (k, t) => h("label", { class: "marca" }, h("input", { type: "checkbox", checked: E[k], onchange: (e) => { E[k] = e.target.checked; } }), t);
      const marcas = () => h("div", { class: "marcas" }, E.sem ? null : marca("itens", "Pôr arma e equipamento no inventário"), op.mestre ? null : marca("mapa", "Já colocar no tabuleiro")), fim = () => ({ t: op.mestre ? "Criar ficha" : "Criar personagem", c: "forte", f: criar });
      const quemE = () => { const mini = E.sem ? null : tela(96); if (mini) Boneco.pintar(mini, E.b, { base: op.cor }); return h("div", { class: "quem-e" }, mini, h("div", {}, h("b", {}, E.nome.trim() || (E.sem ? "Sem nome" : nomeClasse())), resumo() ? h("p", {}, resumo()) : null)); };
      const NOTA_IDADE = [[15, "Pela idade: tire 5 de Força ou Tamanho e 5 de Educação. A Sorte é rolada duas vezes e fica a maior."], [20, "A idade dá uma melhoria de Educação. Role aqui embaixo, à vista da mesa."], [40, "Pela idade: tire 5 entre Força, Constituição e Destreza, e 5 de Aparência. São duas melhorias de Educação."], [50, "Pela idade: tire 10 entre Força, Constituição e Destreza, e 10 de Aparência. São três melhorias de Educação."], [60, "Pela idade: tire 20 entre Força, Constituição e Destreza, e 15 de Aparência. São quatro melhorias de Educação."], [70, "Pela idade: tire 40 entre Força, Constituição e Destreza, e 20 de Aparência. São quatro melhorias de Educação."], [80, "Pela idade: tire 80 entre Força, Constituição e Destreza, e 25 de Aparência. São quatro melhorias de Educação."]];
      function passoAtributos() {
        const passo = (regra && regra.passo) || 1, lista = h("div", { class: "atr-lista" }), contas = h("div", { class: "contas" }), temIdade = !!Acervo.derivados(s.id, E.atr), notaIdade = h("p", { class: "nota" }), estudar = bt("", async () => { if (estudar.disabled) return; estudar.disabled = true; try { await op.pedirEstudo(E.atr.edu, E.idade); } finally { estudar.disabled = false; } }, { class: "estudar" });
        const vercontas = () => { const d = Acervo.derivados(s.id, E.atr, E.idade); if (!d) return; contas.replaceChildren(...[["Vida", d.recursos.pv], ["Magia", d.recursos.pm], ["Sanidade", d.sanidade], ["Movimento", d.outros.mov], ["Dano extra", d.outros.dano_extra.toUpperCase()], ["Corpo", d.outros.corpo]].map(([t, v]) => h("div", {}, h("b", {}, v), h("span", {}, t)))); const i = [...NOTA_IDADE].reverse().find(([n]) => E.idade >= n); notaIdade.textContent = i ? i[1] : ""; const n = Acervo.melhoriasDeEdu(E.idade); estudar.hidden = !n || E.edu != null; estudar.textContent = `Rolar ${n === 1 ? "a melhoria" : `as ${n} melhorias`} de Educação`; };
        const encher = () => { lista.replaceChildren(...atributos.map((a) => {
          const conv = Sistemas.modificador(s.id, 14, a.id) !== 14, min = a.min == null ? -9999 : a.min, max = a.max == null ? 9999 : a.max, mod = h("em", {}), v = numero(E.atr[a.id], { "aria-label": a.nome });
          const por = (n, escreve) => { E.atr[a.id] = Math.max(min, Math.min(max, prontas.length ? Math.round(n) : n)); E.mexeu = true; if (escreve) v.value = E.atr[a.id]; vermod(); vercontas(); }, vermod = () => { if (conv) { const m = Sistemas.modificador(s.id, E.atr[a.id], a.id); mod.textContent = m >= 0 ? `+${m}` : m; } };
          v.addEventListener("input", () => { const n = Number(u.limpaNum({ target: v })); if (v.value.trim() && Number.isFinite(n)) por(n); }); v.addEventListener("change", () => { v.value = E.atr[a.id]; }); vermod();
          const troca = regra && (regra.livre || (regra.padroesLivres && !E.sorteado)) ? btIco("trocar", E.troca && E.troca !== a.id ? `Trocar com ${a.nome}` : `Trocar o valor de ${a.nome}`, () => { if (!E.troca) { E.troca = a.id; } else { const o = E.troca, g = E.atr[o]; E.troca = null; if (o !== a.id) { E.atr[o] = E.atr[a.id]; E.atr[a.id] = g; E.mexeu = true; } } encher(); }, { class: "troca" }) : null;
          return h("div", { class: "atr" + (E.troca === a.id ? " escolhida" : E.troca ? " alvo" : "") }, troca, h("span", {}, a.nome), mod, btIco("menos", `Diminuir ${a.nome}`, () => por(E.atr[a.id] - passo, true)), v, btIco("mais", `Aumentar ${a.nome}`, () => por(E.atr[a.id] + passo, true)));
        })); vercontas(); }; encher(); encherAtr = encher;
        const idade = temIdade ? numero(E.idade, { "aria-label": "Idade", oninput: (e) => { const n = Number(u.limpaNum(e)); if (e.target.value.trim() && Number.isFinite(n)) { E.idade = Math.max(15, Math.min(90, Math.round(n))); vercontas(); } }, onchange: (e) => { e.target.value = E.idade; } }) : null;
        j.por(atributos.length ? "Atributos" : "Para terminar", [quemE(),
          atributos.length ? h("p", { class: "nota" }, regra && regra.nota ? regra.nota : op.mestre ? "Comece pelo padrão e ajuste como quiser." : "Combine com o mestre quantos pontos cada um distribui.") : null,
          regra && regra.sorteio ? h("div", { class: "botoes" }, regra.padroes ? bt("Valores padrão", () => usar()) : null, bt(regra.rotulo, () => op.pedirSorteio(), { i: "d20" })) : null, lista,
          temIdade ? [contas, h("div", { class: "idade" }, campo("Idade", idade), notaIdade), h("div", { class: "botoes" }, estudar)] : null, comPontos() ? null : marcas()].flat(),
        [{ t: "Voltar", f: () => (E.sem ? passoClasse() : passoVisual()) }, comPontos() ? { t: "Perícias", c: "forte", f: passoPericias } : fim()]);
      }
      function passoPericias() {
        encherAtr = null; prepararPericias();
        const c = classe(), placar = h("div", { class: "placar-pontos", "aria-live": "polite" }), corpo = h("div", {});
        const contar = () => { const k = conta(); placar.replaceChildren(...[["Ocupação", k.faltaOc, k.total], ["Interesses", k.faltaP, k.pessoal]].map(([t, n, de]) => h("div", { class: n < 0 ? "passou" : n ? "falta" : "" }, h("b", {}, Math.abs(n)), h("span", {}, `${n < 0 ? "a mais em" : "livres em"} ${t}, de ${de}`)))); };
        const linha = (id, rot, min, max, tira) => {
          const v = numero(valor(id), { "aria-label": nomePer(id) }), por = (n, escreve) => { E.per[id] = Math.max(min, Math.min(max, Math.round(n))); E.perMexeu = true; if (escreve) v.value = E.per[id]; contar(); };
          v.addEventListener("input", () => { const n = Number(u.limpaNum({ target: v })); if (v.value.trim() && Number.isFinite(n)) por(n); }); v.addEventListener("change", () => { v.value = valor(id); });
          return h("div", { class: "atr per", dados: { pericia: id } }, h("span", {}, rot || nomePer(id), h("small", {}, id === "credito" ? `de ${c.credito[0]} a ${c.credito[1]}` : `começa em ${base(id)}`)), tira || h("em", {}), btIco("menos", `Diminuir ${nomePer(id)}`, () => por(valor(id) - 5, true)), v, btIco("mais", `Aumentar ${nomePer(id)}`, () => por(valor(id) + 5, true)));
        };
        // O segundo toque de um toque duplo não pode tirar também a perícia que subiu para o lugar.
        const trancar = (e) => { const l = [...e.querySelectorAll("button")]; l.forEach((b) => { b.disabled = true; b.classList.add("chegando"); }); setTimeout(() => l.forEach((b) => { b.disabled = false; b.classList.remove("chegando"); }), 400); };
        const lista = (ids, atual, rot) => h("select", { "aria-label": rot, onchange: (e) => escolher(e.target.value, atual) }, h("option", { value: "" }, "Escolher…"), ids.map((id) => h("option", { value: id, selected: id === atual.id }, nomePer(id))));
        function escolher(id, atual) { E.perMexeu = true; if (atual.id) delete E.per[atual.id]; if (atual.k != null) E.esc[atual.k] = id || null; else if (id) E.per[id] = Math.min(99, base(id) + 5); encher(); }
        function encher() {
          const y = corpo.closest(".folha-corpo") ? corpo.closest(".folha-corpo").scrollTop : 0, oc = daOcupacao(), todas = s.ficha.pericias.map((p) => p.id).filter(pode), soltas = todas.filter((id) => !oc.includes(id) && valor(id) > base(id));
          const vs = vagas();
          corpo.replaceChildren(h("h3", {}, "Da ocupação"), h("p", { class: "nota" }, `${c.nome} dá ${Acervo.contaDe(c)} pontos para estas perícias.`), linha("credito", "Nível de crédito", c.credito[0], c.credito[1]), ...c.pericias.filter((id) => id !== "credito").map((id) => linha(id, null, base(id), 99)),
            ...vs.map((de, k) => { const id = E.esc[k], livres = (de || todas).filter((x) => x === id || !oc.includes(x)), s1 = lista(livres, { id, k }, `Perícia à escolha ${k + 1}`); return h("div", { class: "vaga" }, h("div", { class: "vaga-qual" }, h("small", {}, de ? "Escolha uma destas" : "Escolha qualquer uma"), s1), id ? linha(id, null, base(id), 99) : null); }),
            h("h3", {}, "Interesses pessoais"), h("p", { class: "nota" }, `INT x 2 pontos em qualquer perícia, menos Mythos.`), ...soltas.map((id) => linha(id, null, base(id), 99, btIco("fechar", `Tirar ${nomePer(id)}`, () => { delete E.per[id]; E.perMexeu = true; encher(); trancar(corpo); }, { class: "tira" }))),
            h("div", { class: "vaga-qual" }, h("small", {}, "Acrescentar uma perícia"), lista(todas.filter((id) => !oc.includes(id) && !soltas.includes(id) && base(id) < 99), {}, "Acrescentar perícia")));
          contar(); const f = corpo.closest(".folha-corpo"); if (f) f.scrollTop = y;
        }
        encher();
        j.por("Perícias", [placar, h("div", { class: "botoes" }, bt("Sugerir de novo", () => { sugerir(); encher(); }), bt("Zerar", () => { E.per = { credito: c.credito[0] }; E.perMexeu = true; encher(); })), corpo, marcas()], [{ t: "Voltar", f: passoAtributos }, fim()]);
      }
      passoClasse();
    }
    return { novo, visual };
  };
})(window);
