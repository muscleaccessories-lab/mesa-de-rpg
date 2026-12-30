/* Criador de personagem: classe, visual da miniatura e atributos, em três passos. Também serve para mudar o visual depois. */
(function (raiz) {
  "use strict";
  const { Boneco, Sistemas } = raiz, tem = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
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

    // Só o visual, para um personagem ou uma peça que já existe. aoSalvar(null) tira a miniatura.
    function visual(op) {
      let b = Boneco.limpar(op.boneco) || Boneco.padrao(op.classe || Boneco.classesDe(op.sid)[0].id);
      const j = janela(op.titulo), salvar = async (v) => { if (await op.aoSalvar(v)) j.d.fechar(); };
      const classe = h("select", { "aria-label": "Classe" });
      const daMesa = Boneco.classesDe(op.sid), ids = daMesa.map((c) => c.id), todas = [...daMesa, ...Object.keys(Boneco.CLASSES).filter((id) => !ids.includes(id)).map((id) => ({ id, nome: Boneco.CLASSES[id].nome }))];
      classe.append(...todas.map((c) => h("option", { value: c.id, selected: c.id === b.classe }, c.nome)));
      const mostra = () => j.por(op.titulo, [h("div", { class: "classe-visual" }, campo("Classe", classe)), montador(b, op.cor, (n) => { b = n; })], [op.boneco ? { t: "Tirar miniatura", c: "perigo", f: () => confirmar("Tirar miniatura", "No tabuleiro volta a ficar só a peça redonda, e este visual se perde.", "Tirar", () => salvar(null)) } : null, { t: "Salvar visual", c: "forte", f: () => salvar(b) }], true);
      classe.addEventListener("change", () => { b = Boneco.vestir(b, classe.value); mostra(); });
      mostra();
    }

    // ---------- personagem novo ----------
    function novo(op) {
      const s = Sistemas.obter(op.sid), regra = Sistemas.criacao(s.id), atributos = s.ficha.atributos, daMesa = Boneco.classesDe(s.id);
      let E = rascunho; rascunho = null;
      if (!E || E.sid !== s.id || E.mesa !== op.mesa) { E = { sid: s.id, mesa: op.mesa, pedido: raiz.crypto.randomUUID ? raiz.crypto.randomUUID() : `p${Date.now()}${Math.floor(Math.random() * 1e9)}`, nome: "", b: Boneco.padrao(daMesa[0].id), sem: false, todas: false, atr: {}, mexeu: false, montou: false, itens: true, mapa: !op.mestre, troca: null }; for (const a of atributos) E.atr[a.id] = a.padrao == null ? 0 : a.padrao; distribuir(); }
      let feito = false, encherAtr = null; const j = janela("Seu personagem", () => { op.sorteio(null); if (!feito) rascunho = E; }); // fechou sem querer? volta de onde parou
      const pronto = () => { feito = true; if (rascunho === E) rascunho = null; j.d.fechar(); };
      const usar = (v) => { distribuir(v); E.mexeu = true; E.troca = null; if (encherAtr) encherAtr(); };
      op.sorteio((v) => { usar(v); recado("Atributos sorteados. A mesa viu o resultado."); });
      const nomeClasse = () => (daMesa.find((c) => c.id === E.b.classe) || Boneco.CLASSES[E.b.classe]).nome;
      const resumo = () => (E.sem ? "" : [E.b.especie === "humano" && Boneco.CLASSES[E.b.classe].grupo !== "fantasia" ? null : Boneco.PECAS.especie[E.b.especie], nomeClasse()].filter(Boolean).join(", "));

      function distribuir(valores) {
        const v = valores || (regra && regra.padroes); if (!v) return;
        const l = atributos.map((a) => a.id), ordem = regra.livre ? [...Boneco.CLASSES[E.b.classe].ordem.filter((x) => l.includes(x))] : l; for (const x of l) if (!ordem.includes(x)) ordem.push(x);
        ordem.forEach((x, i) => { if (v[i] != null) E.atr[x] = v[i]; });
      }
      async function criar() {
        const pe = resumo(), outros = {};
        if (!E.sem) for (const o of s.ficha.outros) if (o.tipo !== "numero") { if (["classe", "ocupacao", "funcao"].includes(o.id) && daMesa.some((c) => c.id === E.b.classe)) outros[o.id] = nomeClasse(); if (["especie", "raca", "ancestralidade", "arquetipo"].includes(o.id)) outros[o.id] = Boneco.PECAS.especie[E.b.especie]; }
        await op.criar({ pedido: E.pedido, nome: E.nome.trim() || (E.sem ? "" : nomeClasse()), boneco: E.sem ? null : E.b, resumo: pe, atributos: { ...E.atr }, outros, itens: !E.sem && E.itens ? Boneco.itens(E.b) : [] }, { mapa: E.mapa, pronto });
      }

      function passoClasse() {
        encherAtr = null;
        const nome = h("input", { maxlength: 40, placeholder: "Nome do personagem", autocomplete: "off", value: E.nome, oninput: (e) => { E.nome = e.target.value; } }), grade = h("div", {});
        const daClasse = (id) => (E.montou ? Boneco.vestir(E.b, id) : Boneco.padrao(id)); // quem já montou o rosto não o perde ao trocar de classe
        const cartao = (c) => { const v = E.b.classe === c.id && !E.sem, t = tela(104), e = bt([t, h("span", {}, c.nome)], () => { if (E.b.classe !== c.id) E.b = daClasse(c.id); E.sem = false; if (!E.mexeu) distribuir(); marcar(); }, { class: "classe" + (v ? " ativa" : ""), "aria-pressed": String(v), dados: { classe: c.id } }); Boneco.pintar(t, E.b.classe === c.id ? E.b : daClasse(c.id), { base: op.cor }); return e; };
        const pes = () => j.d.querySelector(".folha-pe .forte");
        const marcar = () => { grade.querySelectorAll(".classe").forEach((e) => { const sim = E.sem ? e.dataset.classe === "" : e.dataset.classe === E.b.classe; e.classList.toggle("ativa", sim); e.setAttribute("aria-pressed", String(sim)); }); if (pes()) pes().textContent = E.sem ? "Atributos" : "Montar visual"; };
        const encher = () => {
          const ids = daMesa.map((c) => c.id), mais = Object.keys(Boneco.CLASSES).filter((id) => !ids.includes(id)); if (mais.includes(E.b.classe)) E.todas = true;
          const grupos = E.todas ? Object.entries(Boneco.GRUPOS).map(([g, t]) => [t, mais.filter((id) => Boneco.CLASSES[id].grupo === g).map((id) => ({ id, nome: Boneco.CLASSES[id].nome }))]) : [];
          grade.replaceChildren(...[h("div", { class: "grade-classes" }, daMesa.map(cartao), op.mestre ? bt([h("i", { class: "sem-mini" }), h("span", {}, "Sem miniatura")], () => { E.sem = true; marcar(); }, { class: "classe" + (E.sem ? " ativa" : ""), dados: { classe: "" } }) : null),
            mais.length && !E.todas ? bt("Ver todas as classes", () => { E.todas = true; encher(); }, { class: "mais-pecas", i: "mais" }) : null, grupos.filter(([, l]) => l.length).map(([t, l]) => [h("h3", {}, t), h("div", { class: "grade-classes" }, l.map(cartao))])].flat(2).filter(Boolean));
        };
        encher();
        j.por(op.mestre ? "Nova ficha" : "Seu personagem", [campo("Nome", nome), h("h3", {}, "Classe"), grade], [{ t: "Criar já", f: criar }, { t: E.sem ? "Atributos" : "Montar visual", c: "forte", f: () => (E.sem ? passoAtributos() : passoVisual()) }]);
      }
      function passoVisual() { encherAtr = null; j.por("Visual", montador(E.b, op.cor, (b) => { E.b = b; E.montou = true; }), [{ t: "Voltar", f: passoClasse }, { t: "Continuar", c: "forte", f: passoAtributos }], true); }
      function passoAtributos() {
        const passo = (regra && regra.passo) || 1, lista = h("div", { class: "atr-lista" });
        const encher = () => lista.replaceChildren(...atributos.map((a) => {
          const conv = Sistemas.modificador(s.id, 14, a.id) !== 14, min = a.min == null ? -9999 : a.min, max = a.max == null ? 9999 : a.max, mod = h("em", {}), v = numero(E.atr[a.id], { "aria-label": a.nome });
          const por = (n, escreve) => { E.atr[a.id] = Math.max(min, Math.min(max, n)); E.mexeu = true; if (escreve) v.value = E.atr[a.id]; vermod(); }, vermod = () => { if (conv) { const m = Sistemas.modificador(s.id, E.atr[a.id], a.id); mod.textContent = m >= 0 ? `+${m}` : m; } };
          v.addEventListener("input", () => { const n = Number(u.limpaNum({ target: v })); if (v.value.trim() && Number.isFinite(n)) por(n); }); v.addEventListener("change", () => { v.value = E.atr[a.id]; }); vermod();
          const troca = regra && regra.livre ? btIco("trocar", E.troca && E.troca !== a.id ? `Trocar com ${a.nome}` : `Trocar o valor de ${a.nome}`, () => { if (!E.troca) { E.troca = a.id; } else { const o = E.troca, g = E.atr[o]; E.troca = null; if (o !== a.id) { E.atr[o] = E.atr[a.id]; E.atr[a.id] = g; E.mexeu = true; } } encher(); }, { class: "troca" }) : null;
          return h("div", { class: "atr" + (E.troca === a.id ? " escolhida" : E.troca ? " alvo" : "") }, troca, h("span", {}, a.nome), mod, btIco("menos", `Diminuir ${a.nome}`, () => por(E.atr[a.id] - passo, true)), v, btIco("mais", `Aumentar ${a.nome}`, () => por(E.atr[a.id] + passo, true)));
        })); encher(); encherAtr = encher;
        const marca = (k, t) => h("label", { class: "marca" }, h("input", { type: "checkbox", checked: E[k], onchange: (e) => { E[k] = e.target.checked; } }), t), mini = E.sem ? null : tela(96); if (mini) Boneco.pintar(mini, E.b, { base: op.cor });
        j.por(atributos.length ? "Atributos" : "Para terminar", [h("div", { class: "quem-e" }, mini, h("div", {}, h("b", {}, E.nome.trim() || (E.sem ? "Sem nome" : nomeClasse())), resumo() ? h("p", {}, resumo()) : null)),
          atributos.length ? h("p", { class: "nota" }, regra && regra.nota ? regra.nota : op.mestre ? "Comece pelo padrão e ajuste como quiser." : "Combine com o mestre quantos pontos cada um distribui.") : null,
          regra && regra.sorteio ? h("div", { class: "botoes" }, regra.padroes ? bt("Valores padrão", () => usar()) : null, bt(regra.rotulo, () => op.pedirSorteio(), { i: "d20" })) : null, lista,
          h("div", { class: "marcas" }, E.sem ? null : marca("itens", "Pôr arma e equipamento no inventário"), op.mestre ? null : marca("mapa", "Já colocar no tabuleiro"))],
        [{ t: "Voltar", f: () => (E.sem ? passoClasse() : passoVisual()) }, { t: op.mestre ? "Criar ficha" : "Criar personagem", c: "forte", f: criar }]);
      }
      passoClasse();
    }
    return { novo, visual };
  };
})(window);
