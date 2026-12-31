/* Telas do acervo: monstros e classes do mestre, ataques e Sanidade na ficha, e as regras do jogo resumidas. */
(function (raiz) {
  "use strict";
  const { Acervo, Boneco, Dados, Sistemas } = raiz, tem = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);

  raiz.Bestiario = function (u) {
    const { h, bt, btIco, campo, numero, folha, recado, pedir, confirmar, limpaNum, foto, V, sis, mestre, ui } = u;
    const cor = "#33291f", coc = (sid) => sid === "coc7e", sem = (t) => String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const corpoDe = (m) => (m.boneco && m.boneco.classe && m.boneco.jeito ? { ...Boneco.padrao(m.boneco.classe), ...m.boneco.jeito } : m.boneco || null);
    const nomePer = (sid, id) => (Sistemas.obter(sid).ficha.pericias.find((p) => p.id === id) || {}).nome;
    const marca = (c, t) => h("label", { class: "marca" }, c, t), caixa = (v) => h("input", { type: "checkbox", checked: v });
    const valorNum = (e) => limpaNum({ target: e });
    // O dano como a pessoa lê: 1d4+2+metade(1d4) vira 1D4+2+metade de 1D4.
    const lerDano = (t) => String(t).replace(/metade\(([^)]+)\)/g, "metade de $1").replace(/d(?=\d)/g, "D");
    const danoLido = (f, at) => lerDano(Acervo.danoDe(f, at));
    const chance = (sid, v) => (v == null ? "" : coc(sid) ? `${v}%` : v > 0 ? `+${v}` : String(v));
    const canal = () => (ui.dados.ver === "geral" ? "geral" : mestre() ? "mestre" : "privado");
    function mini(alt, b) { const q = Boneco.QUADROS.inteiro, p = Math.min(3, raiz.devicePixelRatio || 1), c = h("canvas", { "aria-hidden": "true", class: "mini-monstro", estilo: { height: alt + "px" } }); c.height = Math.round(alt * p); c.width = Math.round(c.height * q[2] / q[3]); if (b) Boneco.pintar(c, b, { base: cor }); return c; }
    const quemVe = () => { const s = h("div", { class: "segmento", role: "group", "aria-label": "Quem vê" }), pinta = () => s.replaceChildren(...[["geral", "Todos veem"], [mestre() ? "mestre" : "privado", mestre() ? "Só eu vejo" : "Só o mestre vê"]].map(([k, t]) => bt(t, () => { ui.dados.ver = k; pinta(); }, { class: ui.dados.ver === k ? "ativa" : "", "aria-pressed": String(ui.dados.ver === k) }))); if (!mestre() && ui.dados.ver === "mestre") ui.dados.ver = "privado"; pinta(); return s; };
    // O segundo toque de um toque duplo não pode cair na linha que subiu para o lugar da apagada.
    const refaz = (e, ...filhos) => { const vivo = e.isConnected; e.replaceChildren(...filhos.flat(2).filter(Boolean)); if (!vivo) return; const l = [...e.querySelectorAll("button")]; l.forEach((b) => { b.disabled = true; b.classList.add("chegando"); }); setTimeout(() => l.forEach((b) => { b.disabled = false; b.classList.remove("chegando"); }), 400); };
    const cifras = (l) => h("div", { class: "contas" }, l.map(([t, v]) => h("div", {}, h("b", { class: String(v).length > 5 ? "miudo" : "" }, v), h("span", {}, t))));

    // ---------- ataques ----------
    // Uma janela só para ataque de ficha e de monstro. aoSalvar devolve falso para manter a janela aberta.
    function editarAtaque(titulo, at, sid, comPericia, aoSalvar, aoTirar) {
      const s = Sistemas.obter(sid), a = at || {}, n = h("input", { maxlength: 60, value: a.nome || "", placeholder: "Ex.: Garras" }), v = numero(a.valor), d = h("input", { maxlength: 60, value: a.dano || "", placeholder: coc(sid) ? "Ex.: 1d6+DX" : "Ex.: 1d8+3", autocapitalize: "none", autocomplete: "off", autocorrect: "off", spellcheck: "false" }), t = h("textarea", { rows: 2, maxlength: 300, value: a.nota || "", placeholder: "Alcance, efeito, munição…" }), e = caixa(a.empala);
      const p = comPericia && s.ficha.pericias.length ? h("select", { onchange: () => { cv.hidden = !!p.value; } }, h("option", { value: "" }, "Número próprio"), s.ficha.pericias.map((x) => h("option", { value: x.id, selected: x.id === a.pericia }, x.nome))) : null, cv = campo(coc(sid) ? "Chance de acertar (%)" : "Bônus de ataque", v); cv.hidden = !!(p && p.value);
      const dl = folha(titulo, [campo("Nome", n), p ? campo("Usa a perícia", p) : null, cv, campo("Dano", d), coc(sid) ? h("p", { class: "nota" }, "DX é o dano extra da ficha, e DX/2 é a metade dele. Ex.: 1d4+2+DX.") : null, campo("Observação", t), coc(sid) ? marca(e, "Perfura: no sucesso extremo, o dano da arma é rolado de novo") : null, aoTirar ? h("div", { class: "botoes" }, bt("Apagar ataque", () => { dl.fechar(); aoTirar(); }, { class: "perigo", i: "lixo" })) : null],
        [{ t: "Salvar", c: "forte", f: () => {
          const novo = { ...a, nome: n.value.trim(), pericia: p && p.value ? p.value : null, valor: p && p.value ? null : valorNum(v), dano: d.value.trim(), nota: t.value.trim(), empala: e.checked };
          if (!novo.nome) { recado("Dê um nome para o ataque.", "ruim"); return false; }
          if (novo.dano) try { Dados.rolar(Acervo.danoDe({ outros: { dano_extra: "1d4" } }, novo), { especiais: s.especiais || undefined }); } catch (_) { recado("Não entendi o dano. Escreva como 1d6+2.", "ruim"); return false; }
          return aoSalvar(novo);
        } }]);
    }
    const porAtaque = (f, at) => pedir({ a: "ataque.por", fid: f.id, ataque: at });
    function novoAtaque(f) {
      const outro = () => editarAtaque("Novo ataque", null, f.sistemaId, !f.criatura, (a) => porAtaque(f, a)), armas = f.criatura ? [] : Acervo.armas(f.sistemaId);
      if (!armas.length) return outro();
      const d = folha("Escolha a arma", [bt("Escrever outro ataque", () => { d.fechar(); outro(); }, { i: "editar" }), armas.map(([g, l]) => [h("h3", {}, g), h("div", { class: "lista" }, l.map((x) => h("button", { type: "button", class: "item-ficha arma", onclick: async (e) => { const b = e.currentTarget; if (b.disabled) return; b.disabled = true; if (await porAtaque(f, x)) d.fechar(); else b.disabled = false; } }, h("span", {}, h("b", {}, x.nome), h("small", {}, [nomePer(f.sistemaId, x.pericia), danoLido(f, x), x.nota].filter(Boolean).join(" · "))))))])].flat(3), [], { class: "alta" });
    }
    function atacar(f, at) {
      if (f.sistemaId !== V().mesa.sistemaId) return recado(`Esta ficha é de ${sis(f.sistemaId).nome}, e a mesa agora usa outro sistema.`, "ruim");
      if (at.pericia && tem(f.pericias, at.pericia)) return u.rolarDaFicha(f, "pericia", at.pericia, at.nome);
      const r = Sistemas.rolagemDeAtaque(f.sistemaId, Acervo.chanceDe(f, at));
      u.abrirDados(r ? { aberta: r.id, vars: { [r.id]: r.vars }, rotulo: at.nome, fid: f.id } : { fid: f.id });
    }
    function dano(f, at) {
      const rolar = (formula, rotulo) => { u.ligarSom(); return pedir({ a: "rolar", canal: canal(), fid: f.id, formula, rotulo, dano: true }); }, normal = Acervo.danoDe(f, at);
      if (!coc(f.sistemaId)) return rolar(normal, `Dano: ${at.nome}`);
      const extremo = Acervo.danoExtremo(f, at), d = folha(`Dano: ${at.nome}`, [at.nota ? h("p", {}, at.nota) : null, h("div", { class: "escolhas" }, bt([h("b", {}, lerDano(normal)), h("small", {}, "Acerto comum")], () => { d.fechar(); rolar(normal, `Dano: ${at.nome}`); }), bt([h("b", {}, lerDano(extremo)), h("small", {}, at.empala ? "Sucesso extremo: tudo no máximo, e a arma rola de novo" : "Sucesso extremo: tudo no máximo")], () => { d.fechar(); rolar(extremo, `Dano extremo: ${at.nome}`); })), quemVe()]);
    }
    const agora = (f) => V().fichas[f.id] || f;
    function ataques(f) {
      const l = f.ataques || []; // mestre com a página antiga aberta ainda manda ficha sem ataques
      return [h("h3", {}, "Ataques"), l.length ? h("div", { class: "ataques" }, l.map((at) => { const v = Acervo.chanceDe(f, at); return h("div", { class: "ataque" }, h("button", { type: "button", class: "ataque-rola", "aria-label": `Atacar com ${at.nome}`, onclick: () => atacar(agora(f), at) }, u.ico("d20"), h("span", {}, h("b", {}, at.nome), h("small", {}, [chance(f.sistemaId, v), at.dano ? danoLido(f, at) : null, at.nota].filter(Boolean).join(" · ")))), at.dano ? bt("Dano", async (e) => { const b = e.currentTarget; if (b.disabled) return; b.disabled = true; try { await dano(agora(f), at); } catch (x) { recado("Não entendi o dano deste ataque. Toque no lápis para corrigir.", "ruim"); } finally { b.disabled = false; } }, { "aria-label": `Rolar o dano de ${at.nome}` }) : null, btIco("editar", `Mudar ${at.nome}`, () => editarAtaque(at.nome, at, f.sistemaId, true, (a) => porAtaque(f, a), () => pedir({ a: "ataque.tirar", fid: f.id, id: at.id })))); })) : null,
        bt("Acrescentar ataque", () => novoAtaque(agora(f)), { i: "mais" })];
    }

    // ---------- Sanidade ----------
    const PERDAS = ["0/1", "0/1d4", "0/1d6", "1/1d6", "1/1d8", "1d3/1d10", "1d6/1d20", "1d10/1d100"];
    const usaSan = (f) => coc(f.sistemaId) && f.sistemaId === V().mesa.sistemaId;
    function campoPerda(v) { const e = h("input", { maxlength: 24, value: v || "", placeholder: "Ex.: 0/1D6", autocapitalize: "none", autocomplete: "off", "aria-label": "Perda ao passar e ao falhar" }); return { e, chips: h("div", { class: "chips" }, PERDAS.map((p) => bt(p.toUpperCase(), () => { e.value = p.toUpperCase(); }, { class: "chip" }))) }; }
    function testarSanidade(f) {
      const p = campoPerda(ui.perda); folha(`Sanidade de ${f.nome}`, [h("p", { class: "nota" }, "O primeiro número é a perda ao passar no teste; o segundo, ao falhar. O mestre diz quais usar. A perda já sai da ficha."), p.chips, campo("Perda", p.e), quemVe()], [{ t: "Testar", c: "forte", f: () => { ui.perda = p.e.value; u.ligarSom(); return pedir({ a: "sanidade", fid: f.id, perda: p.e.value, canal: canal() }); } }]);
    }
    function quemViu(m) {
      const l = Object.values(V().fichas).filter((f) => !f.publica && !f.criatura && f.recursos.san && usaSan(f)), marcas = l.map((f) => [f, caixa(f.dono !== "mestre")]), p = campoPerda(m.sanidade.toUpperCase());
      if (!l.length) return recado("Ainda não há investigadores nesta mesa.", "ruim");
      folha(`Quem viu ${m.criatura || m.nome}?`, [h("div", { class: "marcas" }, marcas.map(([f, c]) => marca(c, `${f.nome}, Sanidade ${f.recursos.san.v}`))), campo("Perda ao passar / ao falhar", p.e)], [{ t: "Testar a Sanidade", c: "forte", f: async () => { const quem = marcas.filter(([, c]) => c.checked); if (!quem.length) { recado("Marque quem viu.", "ruim"); return false; } u.ligarSom(); for (const [f] of quem) if (!(await pedir({ a: "sanidade", fid: f.id, perda: p.e.value, canal: "geral" }))) return false; } }]);
    }
    function sanidade(f) {
      if (!usaSan(f)) return null;
      if (f.criatura) return f.sanidade && mestre() ? h("div", { class: "faixa-san" }, h("span", {}, "Perda de Sanidade ao ver: ", h("b", {}, f.sanidade.toUpperCase())), bt("Testar quem viu", () => quemViu(f), { i: "d20" })) : null;
      return f.recursos.san ? [h("div", { class: "botoes" }, bt("Testar Sanidade", () => testarSanidade(agora(f)), { i: "d20" })), f.sanDia && f.sanDia.foi ? h("p", { class: "nota" }, `Perdeu ${f.sanDia.foi} hoje. ${f.sanDia.avisou ? "Está com insanidade indefinida." : `Com ${Math.ceil(f.sanDia.de / 5)} no mesmo dia vem a insanidade indefinida.`}`) : null] : null;
    }

    // ---------- monstros ----------
    const deFora = (s) => s.ficha.outros.filter((o) => (coc(s.id) ? ["mov", "dano_extra", "corpo"].includes(o.id) : (o.tipo === "numero" && !["nivel", "recarga", "patamar", "pontos", "prata"].includes(o.id)) || o.id === "deslocamento"));
    const vidaDe = (s, m) => { const r = s.ficha.recursos.find((x) => x.tipo === "barra"); return r && tem(m.recursos, r.id) ? m.recursos[r.id] : null; };
    function monstros() {
      const s = sis(), prontos = Acervo.monstros(s.id), busca = h("input", { type: "search", placeholder: "Procurar monstro", "aria-label": "Procurar monstro", autocomplete: "off", oninput: () => encher() }), lista = h("div", { class: "bestiario" });
      const linha = (m, meu) => h("button", { type: "button", class: "item-ficha", dados: { monstro: m.id }, onclick: () => umMonstro(m, meu, { d, encher }) }, foto(m.nome, cor, { boneco: corpoDe(m) }), h("span", {}, h("b", {}, m.nome), h("small", {}, m.ataques.length ? m.ataques.map((a) => `${a.nome}${a.valor == null ? "" : " " + chance(s.id, a.valor)}`).slice(0, 2).join(", ") : m.desc || "Sem ataques")), vidaDe(s, m) == null ? null : h("em", { title: "Vida" }, vidaDe(s, m)));
      function encher() {
        const q = sem(busca.value.trim()), passa = (m) => !q || sem(`${m.nome} ${m.grupo || ""}`).includes(q), grupos = [["Criados por você", (V().monstros || []).filter(passa), true]];
        for (const m of prontos) { let g = grupos.find((x) => x[0] === m.grupo); if (!g) grupos.push(g = [m.grupo, [], false]); if (passa(m)) g[1].push(m); }
        const cheios = grupos.filter(([, l]) => l.length); lista.replaceChildren(...(cheios.length ? cheios.flatMap(([t, l, meu]) => [h("h3", {}, t), h("div", { class: "lista" }, l.map((m) => linha(m, meu)))]) : [h("p", { class: "nota" }, q ? "Nenhum monstro com esse nome." : `${s.nome} ainda não tem monstros prontos aqui. Crie os seus: eles ficam guardados nesta mesa.`)]));
      }
      const d = folha("Monstros", [h("div", { class: "botoes" }, bt("Criar monstro", () => criarMonstro(null, null, { encher }), { class: "forte", i: "mais" })), prontos.length ? busca : null, lista], [], { class: "alta" }); encher();
    }
    function umMonstro(m, meu, pai) {
      const s = sis(), f = { outros: m.outros }, q = numero(1, { "aria-label": "Quantidade" }), nQ = () => Math.max(1, Math.min(12, Math.round(Number(valorNum(q))) || 1)), mais = (n) => { q.value = Math.max(1, Math.min(12, nQ() + n)); };
      const atr = s.ficha.atributos.filter((a) => tem(m.atributos, a.id)).map((a) => [a.nome.length > 9 ? a.id.toUpperCase() : a.nome, m.atributos[a.id]]), rec = [...s.ficha.recursos.filter((r) => tem(m.recursos, r.id)).map((r) => [r.nome, m.recursos[r.id]]), ...s.ficha.outros.filter((o) => tem(m.outros, o.id)).map((o) => [o.nome, o.id === "dano_extra" ? String(m.outros[o.id]).toUpperCase() : m.outros[o.id]])], per = s.ficha.pericias.filter((p) => tem(m.pericias, p.id)).map((p) => `${p.nome} ${m.pericias[p.id]}`);
      const por = async (mapa) => { const n = nQ(), c = mapa ? u.centro() : {}; if (!(await pedir({ a: "monstro.por", id: m.id, qtd: n, mapa, ...c, oculta: true }))) return false; pai.d.fechar(); recado(mapa ? (n > 1 ? `${n} no mapa, ainda escondidos dos jogadores.` : "No mapa, ainda escondido dos jogadores.") : n > 1 ? `${n} fichas criadas.` : "Ficha criada."); };
      const quantos = h("div", { class: "quantos" }, h("span", {}, "Quantos pôr na mesa"), h("div", { class: "contador" }, btIco("menos", "Menos um", () => mais(-1)), q, btIco("mais", "Mais um", () => mais(1))));
      const d = folha(m.nome, [h("div", { class: "monstro-topo" }, corpoDe(m) ? mini(132, corpoDe(m)) : null, h("p", {}, m.desc || "Sem descrição.")), quantos, rec.length ? cifras(rec) : null, atr.length ? cifras(atr) : null,
        m.ataques.length ? [h("h3", {}, "Ataques"), h("ul", { class: "textos" }, m.ataques.map((a) => h("li", {}, h("b", {}, [a.nome, chance(s.id, a.valor)].filter(Boolean).join(" ") + (a.dano ? ". " : "")), a.dano ? `Dano ${danoLido(f, a)}. ` : "", a.nota || "")))] : null,
        per.length ? [h("h3", {}, "Perícias"), h("p", {}, per.join(", ") + ".")] : null, m.extras.length ? [h("h3", {}, "Mais detalhes"), h("ul", { class: "textos" }, m.extras.map((x) => h("li", {}, h("b", {}, x.nome + ". "), x.valor)))] : null,
        h("div", { class: "botoes" }, bt(meu ? "Editar" : "Copiar e mudar", () => { d.fechar(); criarMonstro(m, meu ? m.id : null, pai); }, { i: "editar" }), meu ? bt("Apagar", () => confirmar("Apagar monstro", `Apagar ${m.nome} da sua lista? As fichas que já estão na mesa continuam.`, "Apagar", async () => { if (!(await pedir({ a: "monstro.tirar", id: m.id }))) return false; d.fechar(); pai.encher(); }), { class: "perigo", i: "lixo" }) : null)].flat(),
      [{ t: "Só a ficha", f: () => por(false) }, { t: "Pôr no mapa", c: "forte", f: () => por(true) }], { class: "alta" });
    }
    function criarMonstro(base, id, pai) {
      const s = sis(), M = JSON.parse(JSON.stringify(base || { nome: "", desc: "", tam: 1, atributos: {}, recursos: {}, outros: {}, pericias: {}, ataques: [], sanidade: "", extras: [] })); M.boneco = corpoDe(M) || { criatura: "fera", cor1: Boneco.FIGURAS.fera.cores[0], cor2: Boneco.FIGURAS.fera.cores[1] };
      if (base && !id) M.nome = M.nome.slice(0, 30);
      if (!base) { for (const a of s.ficha.atributos) M.atributos[a.id] = coc(s.id) ? 50 : a.padrao == null ? 0 : a.padrao; if (!coc(s.id)) for (const r of s.ficha.recursos) if (r.tipo === "barra") M.recursos[r.id] = r.max || r.padrao || 10; }
      const nome = h("input", { maxlength: 36, value: M.nome, placeholder: "Ex.: Cão da névoa" }), desc = h("textarea", { rows: 3, maxlength: 1000, value: M.desc, placeholder: "Aparência, hábitos, fraquezas…" }), quadro = h("div", { class: "monstro-topo" }), tams = h("div", { class: "tamanhos" }), campos = {}, san = coc(s.id) ? h("input", { maxlength: 24, value: (M.sanidade || "").toUpperCase(), placeholder: "Ex.: 1/1D8. Vazio: não perde", autocapitalize: "none", autocomplete: "off" }) : null;
      const pintaMini = () => quadro.replaceChildren(mini(118, M.boneco), bt("Mudar miniatura", () => u.criador().visual({ titulo: "Miniatura", sid: s.id, boneco: M.boneco, cor, criaturas: true, semTirar: true, aoSalvar: async (b) => { M.boneco = b; pintaMini(); return true; } }), { i: "editar" }));
      const pintaTam = () => tams.replaceChildren(h("span", {}, "Casas"), ...[1, 2, 3, 4, 5].map((t) => bt(`${t}×${t}`, () => { M.tam = t; pintaTam(); }, { class: M.tam === t ? "ativa" : "", "aria-pressed": String(M.tam === t) })));
      const nums = (parte, lista) => h("div", { class: "vars" }, lista.map((x) => campo(x.nome, campos[`${parte}.${x.id}`] = parte === "outros" && x.tipo !== "numero" ? h("input", { maxlength: 60, value: M.outros[x.id] == null ? "" : M.outros[x.id] }) : numero(M[parte][x.id]))));
      const recursos = s.ficha.recursos.filter((r) => (coc(s.id) ? ["pv", "pm"].includes(r.id) : r.tipo === "barra" || r.tipo === "caixas" || tem(M.recursos, r.id))), outros = deFora(s);
      const ler = (parte) => { const o = {}; for (const [k, e] of Object.entries(campos)) { const [p, c] = k.split("."); if (p === parte && e.value.trim() !== "") o[c] = parte === "outros" ? e.value.trim() : valorNum(e); } return o; };
      const contas = () => { const a = ler("atributos"), d = Acervo.derivados(s.id, Object.fromEntries(s.ficha.atributos.map((x) => [x.id, Number(a[x.id]) || 0])), 30); campos["recursos.pv"].value = d.recursos.pv; campos["recursos.pm"].value = d.recursos.pm; campos["outros.dano_extra"].value = d.outros.dano_extra; campos["outros.corpo"].value = d.outros.corpo; if (!campos["outros.mov"].value.trim()) campos["outros.mov"].value = d.outros.mov; recado("Vida, magia, dano extra e corpo preenchidos."); };
      const ats = h("div", {}), pers = h("div", {}), exs = h("div", {});
      const pintaAts = () => refaz(ats, ...M.ataques.map((a, i) => h("div", { class: "ataque" }, h("button", { type: "button", class: "ataque-rola", onclick: () => editarAtaque(a.nome, a, s.id, false, (n) => { M.ataques[i] = n; pintaAts(); }, () => { M.ataques.splice(i, 1); pintaAts(); }) }, h("span", {}, h("b", {}, a.nome), h("small", {}, [chance(s.id, a.valor === "" ? null : a.valor), lerDano(a.dano || ""), a.nota].filter(Boolean).join(" · ")))), btIco("lixo", `Tirar ${a.nome}`, () => { M.ataques.splice(i, 1); pintaAts(); }))), M.ataques.length < 12 ? bt("Acrescentar ataque", () => editarAtaque("Novo ataque", null, s.id, false, (n) => { M.ataques.push(n); pintaAts(); }), { i: "mais" }) : "");
      const pintaPers = () => { const livres = s.ficha.pericias.filter((p) => !tem(M.pericias, p.id)); refaz(pers, ...s.ficha.pericias.filter((p) => tem(M.pericias, p.id)).map((p) => h("div", { class: "pericia" }, h("span", {}, p.nome), numero(M.pericias[p.id], { "aria-label": p.nome, oninput: (e) => { M.pericias[p.id] = limpaNum(e); } }), btIco("fechar", `Tirar ${p.nome}`, () => { delete M.pericias[p.id]; pintaPers(); }))), livres.length ? h("select", { "aria-label": "Acrescentar perícia", onchange: (e) => { if (e.target.value) { M.pericias[e.target.value] = coc(s.id) ? 40 : 1; pintaPers(); } } }, h("option", { value: "" }, "Acrescentar perícia…"), livres.map((p) => h("option", { value: p.id }, p.nome))) : ""); };
      const pintaExs = () => refaz(exs, ...M.extras.map((x, i) => h("div", { class: "poder" }, h("div", { class: "poder-topo" }, h("input", { maxlength: 60, value: x.nome, placeholder: "Ex.: Armadura, Poder", "aria-label": "Nome", oninput: (e) => { x.nome = e.target.value; } }), btIco("lixo", `Tirar ${x.nome || "detalhe"}`, () => { M.extras.splice(i, 1); pintaExs(); })), h("textarea", { rows: 2, maxlength: 500, value: x.valor, placeholder: "O que faz", "aria-label": "Texto", oninput: (e) => { x.valor = e.target.value; } }))), M.extras.length < 20 ? bt("Acrescentar poder ou detalhe", () => { M.extras.push({ nome: "", valor: "" }); pintaExs(); }, { i: "mais" }) : "");
      pintaMini(); pintaTam(); pintaAts(); pintaPers(); pintaExs();
      const agoraM = () => JSON.stringify([M, nome.value, desc.value, san && san.value, Object.values(campos).map((e) => e.value)]), inicio = agoraM();
      folha(id ? "Editar monstro" : "Criar monstro", [campo("Nome", nome), quadro, tams, campo("Descrição", desc),
        s.ficha.atributos.length ? [h("h3", {}, "Atributos"), h("p", { class: "nota" }, "Deixe vazio o que este monstro não tem."), nums("atributos", s.ficha.atributos)] : null, coc(s.id) ? h("div", { class: "botoes" }, bt("Calcular vida, magia e dano extra", contas)) : null,
        recursos.length || outros.length ? [h("h3", {}, "Vida e defesa"), nums("recursos", recursos), outros.length ? nums("outros", outros) : null, san ? campo("Perda de Sanidade ao ver", san) : null] : null,
        h("h3", {}, "Ataques"), ats, s.ficha.pericias.length ? [h("h3", {}, "Perícias"), pers] : null, h("h3", {}, "Poderes e detalhes"), exs].flat(2),
      [{ t: "Cancelar", sai: true }, { t: "Salvar monstro", c: "forte", f: async () => {
        if (!nome.value.trim()) { recado("Dê um nome para o monstro.", "ruim"); nome.focus(); return false; }
        // O que o formulário não mostra (ex.: o nível) vem junto da cópia.
        const soltos = (parte, l) => Object.fromEntries(Object.entries(M[parte]).filter(([k]) => !l.some((x) => x.id === k)));
        if (!(await pedir({ a: "monstro.salvar", id, monstro: { ...M, nome: nome.value, desc: desc.value, atributos: ler("atributos"), recursos: { ...soltos("recursos", recursos), ...ler("recursos") }, outros: { ...soltos("outros", outros), ...ler("outros") }, sanidade: san ? san.value : "" } }))) return false;
        if (san && san.value.trim() && !(V().monstros || []).some((m) => m.nome === nome.value.trim() && m.sanidade)) recado("Monstro salvo sem perda de Sanidade: escreva assim, 0/1D6.", "ruim"); else recado("Monstro salvo na sua lista.");
        pai.encher();
      } }], { class: "alta", mudou: () => agoraM() !== inicio });
    }

    // ---------- classes da mesa ----------
    function classes() {
      const s = sis(), prontas = Acervo.classes(s.id), oc = !!prontas.length, nome1 = oc ? "ocupação" : "classe", lista = h("div", {});
      const sobre = (c) => [c.desc, c.pericias.length ? c.pericias.map((p) => nomePer(s.id, p)).join(", ") + "." : ""].filter(Boolean).join(" ");
      const linha = (c, f) => h("button", { type: "button", class: "item-ficha", dados: { classe: c.id }, onclick: f }, foto(c.nome, cor, { boneco: { ...Boneco.padrao(c.visual), ...(c.jeito || {}) } }), h("span", {}, h("b", {}, c.nome), h("small", {}, sobre(c) || "Sem descrição")));
      const encher = () => { const minhas = V().mesa.classes || []; lista.replaceChildren(...[h("h3", {}, "Criadas por você"), minhas.length ? h("div", { class: "lista" }, minhas.map((c) => linha(c, () => umaClasse(c, c.id, encher)))) : h("p", { class: "nota" }, `Nenhuma ainda. As que você criar aparecem para todos na hora de montar o personagem.`), oc ? h("h3", {}, `Prontas (${prontas.length})`) : null, oc ? h("p", { class: "nota" }, "Toque em uma para copiar e mudar.") : null, oc ? h("div", { class: "lista" }, prontas.map((c) => linha(c, () => umaClasse({ ...c, formula: Object.keys(Acervo.FORMULAS).find((k) => JSON.stringify(Acervo.FORMULAS[k]) === JSON.stringify(c.soma)) || "edu4" }, null, encher)))) : null].filter(Boolean)); };
      folha(oc ? "Ocupações" : "Classes", [h("div", { class: "botoes" }, bt(`Criar ${nome1}`, () => umaClasse(null, null, encher), { class: "forte", i: "mais" })), lista], [], { class: "alta" }); encher();
    }
    function umaClasse(base, id, encher) {
      const s = sis(), oc = !!Acervo.classes(s.id).length, max = oc ? 8 : 12, c = base || { nome: "", visual: "aventureiro", desc: "", pericias: [], credito: [9, 50], formula: "edu4" }; let per = [...c.pericias];
      const nome = h("input", { maxlength: 40, value: c.nome, placeholder: oc ? "Ex.: Coveiro" : "Ex.: Caçador de relíquias" }), desc = h("textarea", { rows: 3, maxlength: 600, value: c.desc || "", placeholder: "O que faz e o que tem de especial" }), foto1 = h("div", { class: "monstro-topo" }), pers = h("div", { class: "chips" }), min = numero(oc ? c.credito[0] : 0), mx = numero(oc ? c.credito[1] : 0), form = h("select", {}, Object.entries(Acervo.NOME_FORMULA).map(([k, t]) => h("option", { value: k, selected: k === c.formula }, t)));
      const visual = h("select", { onchange: () => pinta() }, Object.entries(Boneco.GRUPOS).map(([g, t]) => h("optgroup", { label: t }, Object.entries(Boneco.CLASSES).filter(([, x]) => x.grupo === g).map(([k, x]) => h("option", { value: k, selected: k === c.visual }, x.nome))))), pinta = () => foto1.replaceChildren(mini(118, Boneco.padrao(visual.value)), campo("Roupa e equipamento de", visual));
      const pintaPer = () => { const livres = s.ficha.pericias.filter((p) => !per.includes(p.id) && p.id !== "credito" && p.id !== "mythos"); refaz(pers, ...per.map((p) => h("button", { type: "button", class: "chip tem", "aria-label": `Tirar ${nomePer(s.id, p)}`, onclick: () => { per = per.filter((x) => x !== p); pintaPer(); } }, nomePer(s.id, p), u.ico("fechar"))), per.length < max && livres.length ? h("select", { "aria-label": "Acrescentar perícia", onchange: (e) => { if (e.target.value) { per.push(e.target.value); pintaPer(); } } }, h("option", { value: "" }, "Acrescentar perícia…"), livres.map((p) => h("option", { value: p.id }, p.nome))) : ""); };
      pinta(); pintaPer(); const agoraC = () => JSON.stringify([nome.value, desc.value, visual.value, per, min.value, mx.value, form.value]), inicio = agoraC();
      const d = folha(id ? c.nome : oc ? "Criar ocupação" : "Criar classe", [campo("Nome", nome), foto1, campo("Descrição", desc), s.ficha.pericias.length ? [h("h3", {}, "Perícias"), h("p", { class: "nota" }, oc ? "Até 8. Se deixar menos, o jogador escolhe o resto." : "Até 12. Aparecem na ficha de quem escolher esta classe."), pers] : null, oc ? [h("div", { class: "dupla" }, campo("Crédito mínimo", min), campo("Crédito máximo", mx)), campo("Pontos de perícia", form)] : null,
        id ? h("div", { class: "botoes" }, bt("Apagar", () => confirmar(`Apagar ${c.nome}`, "Ela sai da lista de quem monta personagem. Quem já a usa não perde nada.", "Apagar", async () => { if (!(await pedir({ a: "classe.tirar", id }))) return false; d.fechar(); encher(); }), { class: "perigo", i: "lixo" })) : null].flat(),
      [{ t: "Cancelar", sai: true }, { t: "Salvar", c: "forte", f: async () => { if (!nome.value.trim()) { recado("Dê um nome.", "ruim"); nome.focus(); return false; } if (!(await pedir({ a: "classe.salvar", id, classe: { nome: nome.value, visual: visual.value, desc: desc.value, pericias: per, credito: [valorNum(min), valorNum(mx)], formula: form.value } }))) return false; recado("Pronto. Já aparece para quem montar personagem."); encher(); } }], { class: "alta", mudou: () => agoraC() !== inicio });
    }

    // ---------- regras ----------
    function regras() {
      const s = sis(), bloco = (t, l, aberto) => h("details", { open: !!aberto }, h("summary", {}, t), h("ul", {}, l.map((x) => h("li", {}, x)))), textos = Acervo.regras(s.id);
      folha("Regras do jogo", [h("p", {}, `${s.nome}. Resumo para consultar durante a partida; o livro do jogo continua valendo.`), s.turnos ? bloco("Turnos", [s.turnos], !textos.length) : null, textos.map(([t, l]) => bloco(t, l)), bloco("Rolagens prontas na mesa", s.rolagens.map((r) => `${r.nome}: ${r.leitura || r.formula}`)), s.observacoes ? h("p", { class: "nota" }, s.observacoes) : null].flat(), [], { class: "alta regras" });
    }
    return { monstros, classes, ataques, sanidade, regras };
  };
})(window);
