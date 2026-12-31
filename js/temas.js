/* Visual da mesa: cada sistema senta numa mesa da sua época. As peças ficam em arte/ e o resto das cores em css/temas.css. */
(function (raiz) {
  "use strict";
  const DO_SISTEMA = {
    coc7e: "anos20", blades: "anos20",
    ordem_paranormal: "sombrio", vtm5: "sombrio", wod_classico: "sombrio", shadowrun6: "sombrio", cyberpunk_red: "sombrio", genesys_swffg: "sombrio",
  };
  // Cores que o mapa e os dados 3D pintam no canvas, onde o CSS não chega.
  const TEMAS = {
    fantasia: {
      nome: "Fantasia", pasta: "arte/", topo: "#4a2413", fundo: "pergaminho", papel: "#fbf3e0",
      texto: '"Grenze", Georgia, serif', letreiro: '"Grenze Gotisch", "Grenze", Georgia, serif', visor: '"Grenze Gotisch", "Grenze", Georgia, serif',
      metal: ["#fff0bd", "#d9a54c", "#8a5716", "#c8913b", "#5e390c"], grosso: "#4f2f0a", letra: "#fff2cf",
      placa: "rgba(43,18,8,.92)", filete: "#c8913b", escrita: "#ffeec8", canto: 4,
      traco: "#ffd98a", breu: "rgba(43,18,8,.85)", ponta: "#2b1208", vida: ["#e6bb68", "#6d4212", "#210b03"], conta: ["#e6bb68", "#5fb8a6", "#1c6a5c", "#0a3a32", "#fff6e0"],
      vez: "255,206,84", mesa: "#2b1409", veu: "rgba(40,24,12,.34)",
      dado: { numero: "#ffe3a0", numeroEscuro: "#4a1f0b", fundo: 1, veio: 1 },
    },
    anos20: {
      nome: "Anos 1920", pasta: "arte/anos20/", topo: "#24130c", fundo: "ladrilho", papel: "#f8f0dc",
      texto: '"Tavola Jornal", Georgia, serif', letreiro: '"Tavola Letreiro", Georgia, serif', visor: '"Tavola Letreiro", Georgia, serif',
      metal: ["#fff6da", "#dfc083", "#7d6536", "#cdb074", "#544220"], grosso: "#3b2e16", letra: "#f7ecd0",
      placa: "rgba(22,18,15,.94)", filete: "#cdb074", escrita: "#f6ecd2", canto: 0,
      traco: "#e9cd8c", breu: "rgba(20,16,13,.88)", ponta: "#14100d", vida: ["#dfc083", "#5a4825", "#14100d"], conta: ["#dfc083", "#c4524c", "#8a1a1c", "#430a0c", "#f7ecd0"],
      vez: "214,226,140", mesa: "#170d08", veu: "rgba(20,14,10,.4)",
      dado: { numero: "#f6e2ae", numeroEscuro: "#2a1a12", fundo: 0.92, veio: 0.8 },
    },
    sombrio: {
      nome: "Sombrio", pasta: "arte/sombrio/", topo: "#141518", fundo: "concreto", papel: "#212327",
      texto: '"Tavola Etiqueta", "Arial Narrow", Arial, sans-serif', letreiro: '"Tavola Estencil", "Arial Narrow", Arial, sans-serif', visor: '"Tavola Visor", monospace',
      metal: ["#d5d8dd", "#7d828a", "#33363b", "#666b73", "#1c1e21"], grosso: "#0c0d0f", letra: "#f4f0e6",
      placa: "rgba(16,17,19,.92)", filete: "#6c7179", escrita: "#ece8df", canto: 0,
      traco: "#ff4a3a", breu: "rgba(10,10,12,.88)", ponta: "#0c0c0e", vida: ["#6c7179", "#2b2e33", "#08080a"], conta: ["#6c7179", "#ffd45c", "#f4bd0e", "#a67c00", "#141518"],
      vez: "255,66,52", mesa: "#0b0c0e", veu: "rgba(6,7,9,.5)",
      dado: { numero: "#fff4ea", numeroEscuro: "#16171a", fundo: 0.72, veio: 0.45 },
    },
  };
  const partes = (cor) => [1, 3, 5].map((i) => parseInt(cor.slice(i, i + 2), 16));
  const brilho = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const contraste = (a, b) => { const x = brilho(a), y = brilho(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  // A cor de cada pessoa, clareada ou escurecida só o bastante para o nome se ler no papel desta mesa.
  function legivel(cor, papel) {
    if (!/^#[0-9a-f]{6}$/i.test(cor)) return cor;
    const p = partes(papel), para = brilho(p) > 0.2 ? 0 : 255, c = partes(cor);
    for (let k = 0; k <= 1; k += 0.05) { const m = c.map((v) => Math.round(v + (para - v) * k)); if (contraste(m, p) >= 4) return "#" + m.map((v) => v.toString(16).padStart(2, "0")).join(""); }
    return para ? "#ffffff" : "#000000";
  }
  const existe = (id) => typeof id === "string" && Object.prototype.hasOwnProperty.call(TEMAS, id);
  const de = (sistemaId, escolhido) => (existe(escolhido) ? escolhido : Object.prototype.hasOwnProperty.call(DO_SISTEMA, sistemaId) ? DO_SISTEMA[sistemaId] : "fantasia");
  // O que aparece primeiro na tela: pede tudo de uma vez, para a mesa não montar aos pedaços.
  const PRIMEIRAS = ["mesa", "papel", "couro", "moldura", "corda", "selo", "bt-claro", "bt-forte", "bt-escuro", "bt-ouro", "pino", "pino-forte", "pino-escuro", "anel", "ic-mesa", "ic-chat", "ic-ficha", "ic-escudo", "ic-som"], pedidas = new Map();
  function buscar(id) {
    if (pedidas.has(id)) return;
    pedidas.set(id, PRIMEIRAS.map((n) => { const i = new raiz.Image(); i.src = `${TEMAS[id].pasta}${n}.webp`; return i; }));
  }
  const Temas = {
    TEMAS, de, id: "fantasia", cores: TEMAS.fantasia,
    lista: Object.keys(TEMAS), arte: (nome) => `${Temas.cores.pasta}${nome}.webp`, fundoDe: (sistemaId, escolhido) => TEMAS[de(sistemaId, escolhido)].fundo, legivel: (cor) => legivel(cor, Temas.cores.papel),
    // Veste a página. Devolve se mudou; `pronto` avisa quando as letras chegaram, porque o canvas não se redesenha sozinho.
    vestir(id, pronto) {
      if (!existe(id) || id === Temas.id) return false;
      Temas.id = id; Temas.cores = TEMAS[id]; const d = raiz.document;
      buscar(id); d.documentElement.dataset.tema = id;
      for (const i of d.querySelectorAll("img[data-arte]")) i.src = Temas.arte(i.dataset.arte);
      const m = d.querySelector("meta[name=theme-color]"); if (m) m.content = Temas.cores.topo;
      if (d.fonts && d.fonts.load) Promise.allSettled([Temas.cores.letreiro, Temas.cores.texto, Temas.cores.visor].map((f) => d.fonts.load(`600 20px ${f}`))).then(() => { if (Temas.id === id && pronto) pronto(); });
      return true;
    },
    // Mostra o visual só numa janela, antes de a mesa existir.
    provar(el, id) { buscar(id); el.dataset.tema = id; },
  };
  if (typeof module === "object" && module.exports) module.exports = Temas; else raiz.Temas = Temas;
})(typeof window === "undefined" ? globalThis : window);
