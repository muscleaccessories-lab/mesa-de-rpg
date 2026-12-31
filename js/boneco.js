/* Miniaturas dos personagens: catálogo de peças por classe, limpeza do que chega pela rede e desenho em canvas. */
(function (raiz) {
  "use strict";
  const { FIGURAS } = raiz.Criaturas || require("./criaturas.js");
  const lista = (t) => Object.fromEntries(t.split(";").map((x) => x.split("|")));
  // ---------- catálogo ----------
  const PECAS = {
    especie: lista("humano|Humano;elfo|Elfo;anao|Anão;pequenino|Pequenino;orc|Orc;infernal|Infernal;felino|Felino;draconico|Dracônico;automato|Autômato;esqueleto|Esqueleto"),
    corpo: lista("medio|Médio;esguio|Esguio;curvo|Acinturado;forte|Forte;largo|Largo"),
    cabelo: lista("curto|Curto;espetado|Espetado;medio|Médio;longo|Longo;rabo|Rabo de cavalo;trancas|Tranças;coque|Coque;cacheado|Cacheado;moicano|Moicano;careca|Sem cabelo"),
    barba: lista("nenhuma|Sem barba;curta|Curta;cheia|Cheia;longa|Longa;bigode|Bigode;cavanhaque|Cavanhaque"),
    rosto: lista("sereno|Sereno;bravo|Bravo;alegre|Alegre;cicatriz|Cicatriz;tapaolho|Tapa-olho;oculos|Óculos;pintura|Pintura de guerra"),
    roupa: lista("placas|Armadura de placas;malha|Cota de malha;couro|Couro batido;tunica|Túnica;manto|Manto;peles|Peles;gibao|Gibão;quimono|Quimono;nobre|Casaca;sobretudo|Sobretudo;jaqueta|Jaqueta;colete|Colete tático;jaleco|Jaleco;traje|Traje espacial;blindagem|Blindagem"),
    cabeca: lista("nada|Nada;elmo|Elmo aberto;elmo_fechado|Elmo fechado;elmo_chifres|Elmo com chifres;capuz|Capuz;pontudo|Chapéu pontudo;aba|Chapéu de pluma;tiara|Tiara;coroa|Coroa;folhas|Coroa de folhas;bandana|Bandana;mascara|Máscara;fedora|Chapéu de feltro;cartola|Cartola;protecao|Óculos de proteção;tatico|Capacete tático;visor|Visor;bolha|Capacete espacial"),
    arma: lista("nada|Mãos livres;espada|Espada longa;espadao|Espadão;rapieira|Rapieira;katana|Katana;adaga|Adaga;machado|Machado;machadao|Machado de batalha;martelo|Martelo de guerra;maca|Maça;lanca|Lança;foice|Foice curta;arco|Arco;besta|Besta;cajado|Cajado;cristal|Cajado de cristal;varinha|Varinha;bordao|Bordão;alaude|Alaúde;pistola|Pistola;espingarda|Espingarda;rifle|Rifle;laser|Pistola de energia;taco|Taco;chave|Chave inglesa"),
    outra: lista("nada|Nada;escudo_redondo|Escudo redondo;escudo|Escudo de cavaleiro;grimorio|Grimório;orbe|Orbe;simbolo|Símbolo sagrado;adaga|Adaga;tocha|Tocha;lanterna|Lanterna;pocao|Poção;lupa|Lupa;tela|Terminal portátil;maleta|Maleta;pistola|Pistola"),
    costas: lista("nada|Nada;capa|Capa;capa_rasgada|Capa rasgada;aljava|Aljava com flechas;mochila|Mochila;asas|Asas"),
    efeito: lista("nada|Nenhum;arcano|Faíscas arcanas;chamas|Chamas;gelo|Gelo;sagrado|Luz sagrada;folhas|Folhas;sombras|Sombras;notas|Notas musicais;circuito|Circuitos"),
  };
  const CORES = {
    pele: ["#f6d7bd", "#eabf98", "#d9a06f", "#b97a4b", "#8f5735", "#5f3a26", "#8fae5e", "#5f8f7a", "#7f9fc9", "#c65a4a", "#a58bc4", "#b9b4aa"],
    corCabelo: ["#1f1713", "#4a2e1d", "#7a4a26", "#b5752f", "#e0b65a", "#c2452d", "#8c8a88", "#f0ece4", "#2f6f8f", "#3f8a55", "#7b4bb0", "#d4588f"],
    cor1: ["#a93226", "#c9622a", "#d9a02b", "#4e8a3e", "#2f6d5a", "#2a7f9e", "#2f56a5", "#5a3d9a", "#9c3f7d", "#6e4a2f", "#4a4f57", "#25222b", "#e6dfd0"],
  };
  CORES.cor2 = ["#e8c04a", "#f1ece0", ...CORES.cor1.slice(0, 12)];

  // nome | grupo | roupas | cabeças | armas | outra mão | costas | efeito | cor1 | cor2 | cabelo | rosto | ordem dos atributos em d20 (for des con int sab car)
  const C = (nome, grupo, roupa, cabeca, arma, outra, costas, efeito, cor1, cor2, cabelo, rosto, ordem) => ({ nome, grupo, roupa: roupa.split(" "), cabeca: cabeca.split(" "), arma: arma.split(" "), outra: outra.split(" "), costas: costas.split(" "), efeito: efeito.split(" "), cor1, cor2, cabelo, rosto, ordem: ordem.split(" ") });
  const CLASSES = {
    guerreiro: C("Guerreiro", "fantasia", "malha placas couro", "elmo elmo_fechado nada", "espada machado espadao lanca", "escudo_redondo escudo nada", "nada capa", "nada", "#a93226", "#e8c04a", "curto", "bravo", "for con des sab car int"),
    barbaro: C("Bárbaro", "fantasia", "peles couro", "elmo_chifres nada bandana", "machadao espadao martelo machado", "nada escudo_redondo", "nada capa_rasgada", "nada chamas", "#6e4a2f", "#a93226", "trancas", "pintura", "for con des sab car int"),
    paladino: C("Paladino", "fantasia", "placas malha", "nada elmo_fechado tiara", "martelo espada maca", "escudo simbolo", "capa nada asas", "sagrado nada", "#e6dfd0", "#e8c04a", "medio", "sereno", "for car con sab des int"),
    cavaleiro: C("Cavaleiro", "fantasia", "placas malha nobre", "elmo_fechado elmo nada", "lanca espada espadao", "escudo escudo_redondo", "capa nada", "nada", "#2f56a5", "#f1ece0", "curto", "sereno", "for con car sab des int"),
    ladino: C("Ladino", "fantasia", "couro tunica", "capuz mascara bandana nada", "adaga rapieira besta arco", "adaga nada pocao", "capa_rasgada capa nada", "nada sombras", "#4a4f57", "#a93226", "curto", "sereno", "des con int car sab for"),
    bucaneiro: C("Bucaneiro", "fantasia", "nobre couro gibao", "aba bandana nada", "rapieira pistola espada", "pistola nada lanterna", "nada capa", "nada", "#a93226", "#e8c04a", "rabo", "tapaolho", "des car con int sab for"),
    patrulheiro: C("Patrulheiro", "fantasia", "couro tunica malha", "capuz nada bandana", "arco espada besta lanca", "nada adaga lanterna", "aljava capa mochila", "nada folhas", "#4e8a3e", "#6e4a2f", "medio", "sereno", "des sab con for int car"),
    mago: C("Mago", "fantasia", "manto tunica", "pontudo nada capuz", "cajado cristal varinha", "grimorio orbe nada", "nada capa", "arcano gelo chamas nada", "#2f56a5", "#e8c04a", "longo", "oculos", "int con des sab car for"),
    feiticeiro: C("Feiticeiro", "fantasia", "manto gibao nobre", "nada tiara coroa", "varinha cristal nada", "orbe nada", "capa asas nada", "chamas gelo arcano", "#9c3f7d", "#c9622a", "espetado", "bravo", "car con des sab int for"),
    bruxo: C("Bruxo", "fantasia", "manto sobretudo couro", "capuz coroa nada", "foice cajado varinha", "grimorio orbe", "capa_rasgada nada", "sombras chamas arcano", "#25222b", "#5a3d9a", "longo", "sereno", "car con des sab int for"),
    clerigo: C("Clérigo", "fantasia", "malha manto placas", "nada capuz tiara", "maca martelo cajado", "simbolo escudo escudo_redondo", "capa nada", "sagrado nada", "#e6dfd0", "#a93226", "curto", "sereno", "sab con for car des int"),
    druida: C("Druida", "fantasia", "peles tunica manto", "folhas capuz nada", "cajado foice bordao", "nada tocha pocao", "nada capa_rasgada mochila", "folhas nada", "#4e8a3e", "#6e4a2f", "trancas", "sereno", "sab con des int car for"),
    bardo: C("Bardo", "fantasia", "gibao nobre couro", "aba nada tiara", "alaude rapieira", "nada adaga", "capa nada", "notas nada", "#5a3d9a", "#e8c04a", "medio", "alegre", "car des con sab int for"),
    monge: C("Monge", "fantasia", "quimono tunica", "nada bandana", "nada bordao lanca", "nada", "nada", "nada arcano", "#c9622a", "#a93226", "careca", "sereno", "des sab con for int car"),
    inventor: C("Inventor", "fantasia", "couro jaleco tunica", "protecao nada", "martelo besta chave pistola", "pocao lanterna", "mochila nada", "nada circuito chamas", "#6e4a2f", "#d9a02b", "espetado", "alegre", "int con des sab car for"),
    nobre: C("Nobre", "fantasia", "nobre gibao", "coroa cartola aba nada", "rapieira espada nada", "nada pocao grimorio", "capa nada", "nada", "#2f6d5a", "#e8c04a", "coque", "sereno", "car int sab con des for"),
    investigador: C("Investigador", "moderno", "sobretudo jaqueta nobre", "fedora nada", "pistola nada", "lupa lanterna maleta", "nada", "nada", "#6e4a2f", "#a93226", "curto", "sereno", "int sab car des con for"),
    ocultista: C("Ocultista", "moderno", "manto sobretudo jaqueta", "capuz nada", "adaga foice nada", "grimorio orbe simbolo", "nada capa_rasgada", "sombras arcano nada", "#25222b", "#a93226", "longo", "sereno", "int sab car con des for"),
    medico: C("Médico", "moderno", "jaleco colete", "nada tatico", "nada pistola", "maleta pocao", "nada mochila", "nada", "#2a7f9e", "#a93226", "coque", "oculos", "int sab des con car for"),
    soldado: C("Soldado", "moderno", "colete blindagem jaqueta", "tatico bandana nada", "rifle espingarda pistola", "nada pistola lanterna", "mochila nada", "nada", "#4e8a3e", "#25222b", "curto", "bravo", "for des con sab int car"),
    aventureiro: C("Aventureiro", "moderno", "jaqueta couro colete", "fedora nada bandana", "espingarda pistola taco", "lanterna tocha nada", "mochila nada", "nada", "#6e4a2f", "#f1ece0", "medio", "alegre", "des con int sab for car"),
    rebelde: C("Rebelde", "moderno", "jaqueta colete", "nada bandana mascara", "taco adaga nada", "nada pistola", "nada", "nada chamas", "#25222b", "#a93226", "moicano", "bravo", "car des con for sab int"),
    noturno: C("Criatura da noite", "moderno", "nobre sobretudo jaqueta", "nada cartola", "nada rapieira", "nada orbe", "capa asas nada", "sombras nada", "#25222b", "#a93226", "longo", "sereno", "car des for int sab con"),
    mercenario: C("Mercenário", "futuro", "blindagem colete jaqueta", "visor tatico nada", "katana rifle laser espingarda", "nada pistola", "nada capa_rasgada", "nada circuito", "#25222b", "#a93226", "moicano", "cicatriz", "for des con sab int car"),
    hacker: C("Hacker", "futuro", "jaqueta sobretudo traje", "visor capuz nada", "nada laser", "tela", "mochila nada", "circuito nada", "#25222b", "#2a7f9e", "espetado", "sereno", "int des sab con car for"),
    tecnico: C("Técnico", "futuro", "colete traje jaqueta", "protecao visor nada", "chave laser", "tela maleta", "mochila nada", "circuito nada", "#c9622a", "#4a4f57", "curto", "alegre", "int des con sab for car"),
    piloto: C("Piloto", "futuro", "traje jaqueta", "nada bolha protecao", "laser pistola", "nada tela", "nada mochila", "nada", "#c9622a", "#f1ece0", "rabo", "alegre", "des int con car sab for"),
    mistico: C("Místico", "futuro", "quimono manto traje", "capuz nada tiara", "bordao cristal nada", "orbe nada", "nada capa", "arcano sagrado nada", "#e6dfd0", "#2a7f9e", "medio", "sereno", "sab car des con int for"),
  };
  const GRUPOS = { fantasia: "Fantasia", moderno: "Mundo moderno", futuro: "Futuro" };
  // Nomes das classes em cada jogo. Quem não está aqui mostra todas.
  const FANTASIA = "guerreiro;barbaro;paladino;cavaleiro;ladino;bucaneiro;patrulheiro;mago;feiticeiro;bruxo;clerigo;druida;bardo;monge;inventor;nobre";
  const POR_SISTEMA = {
    dnd5e: "barbaro;bardo;bruxo;clerigo;druida;feiticeiro;guerreiro;ladino;mago;monge;paladino;patrulheiro",
    pf2e: "inventor|Alquimista;barbaro;bardo;bruxo;paladino|Campeão;clerigo;druida;bucaneiro|Espadachim;feiticeiro;guerreiro;ladino;mago;monge;patrulheiro",
    tormenta20: "mago|Arcanista;barbaro;bardo;bucaneiro;patrulheiro|Caçador;cavaleiro;clerigo;druida;guerreiro;inventor;ladino;monge|Lutador;nobre;paladino",
    olddragon2: "guerreiro;clerigo;ladino|Ladrão;mago;barbaro;paladino;druida;patrulheiro|Ranger;bardo;bruxo|Necromante",
    mork_borg: FANTASIA, ironsworn: FANTASIA,
    coc7e: "investigador|Detetive;ocultista;medico;soldado|Militar;aventureiro|Explorador;nobre|Diletante;rebelde|Marginal",
    ordem_paranormal: "soldado|Combatente;investigador|Especialista;ocultista",
    vtm5: "noturno;rebelde;nobre|Aristocrata;ocultista;investigador;mercenario|Caçador", wod_classico: "noturno;rebelde;nobre|Aristocrata;ocultista;investigador;barbaro|Fera",
    blades: "rebelde|Brutamontes;aventureiro|Atirador;inventor|Sabotador;ladino|Gatuno;nobre|Trapaceiro;investigador|Estrategista;ocultista|Médium",
    shadowrun6: "mercenario|Samurai urbano;hacker;mistico|Mago;monge|Adepto;tecnico|Piloto de drones;nobre|Negociador",
    cyberpunk_red: "mercenario;hacker;tecnico;medico;rebelde|Roqueiro;piloto|Nômade;investigador|Policial;nobre|Executivo",
    genesys_swffg: "piloto;mercenario|Caçador de recompensas;mistico;tecnico;nobre|Diplomata;soldado;aventureiro|Contrabandista",
  };
  function classesDe(sid) { return (POR_SISTEMA[sid] || Object.keys(CLASSES).join(";")).split(";").map((x) => { const [id, nome] = x.split("|"); return { id, nome: nome || CLASSES[id].nome, grupo: CLASSES[id].grupo }; }); }
  function nomeDaClasse(sid, id) { const c = classesDe(sid).find((x) => x.id === id); return c ? c.nome : (CLASSES[id] || CLASSES.guerreiro).nome; }

  function padrao(classe, extra = {}) {
    const id = Object.prototype.hasOwnProperty.call(CLASSES, classe) ? classe : "guerreiro", c = CLASSES[id];
    return { classe: id, especie: "humano", corpo: id === "barbaro" ? "forte" : "medio", pele: CORES.pele[2], cabelo: c.cabelo, corCabelo: CORES.corCabelo[1], barba: "nenhuma", rosto: c.rosto, roupa: c.roupa[0], cabeca: c.cabeca[0], arma: c.arma[0], outra: c.outra[0], costas: c.costas[0], efeito: c.efeito[0], cor1: c.cor1, cor2: c.cor2, ...extra };
  }
  // Troca de classe sem perder o rosto de quem já montou: muda só roupa, equipamento e cores.
  function vestir(b, classe) { const n = padrao(classe); for (const k of ["especie", "corpo", "pele", "cabelo", "corCabelo", "barba", "rosto"]) n[k] = b[k]; return n; }
  // Cada espécie traz um tom de pele que combina, se a pessoa ainda não escolheu outro.
  const TOM = { orc: 6, infernal: 9, draconico: 7 };
  function mudarEspecie(b, especie) {
    const era = TOM[b.especie], vai = TOM[especie], comum = CORES.pele.indexOf(b.pele) < 6 || b.pele === CORES.pele[era];
    return { ...b, especie, pele: !comum ? b.pele : vai != null ? CORES.pele[vai] : era != null ? CORES.pele[2] : b.pele };
  }
  // Só entra na mesa o que existe no catálogo. Qualquer outra coisa vira o padrão da classe.
  function limpar(b) {
    if (!b || typeof b !== "object") return null;
    if (typeof b.criatura === "string" && Object.prototype.hasOwnProperty.call(FIGURAS, b.criatura)) { const f = { criatura: b.criatura }; ["cor1", "cor2"].forEach((k, i) => { f[k] = typeof b[k] === "string" && /^#[0-9a-f]{6}$/i.test(b[k]) ? b[k].toLowerCase() : FIGURAS[b.criatura].cores[i]; }); return f; }
    const p = padrao(typeof b.classe === "string" ? b.classe : "guerreiro"), r = { classe: p.classe };
    for (const k of Object.keys(PECAS)) r[k] = typeof b[k] === "string" && Object.prototype.hasOwnProperty.call(PECAS[k], b[k]) ? b[k] : p[k];
    for (const k of ["pele", "corCabelo", "cor1", "cor2"]) r[k] = typeof b[k] === "string" && /^#[0-9a-f]{6}$/i.test(b[k]) ? b[k].toLowerCase() : p[k];
    return r;
  }
  function sortear(classe, rnd = Math.random) {
    const c = CLASSES[classe] || CLASSES.guerreiro, um = (l) => l[Math.floor(rnd() * l.length)], ks = (k) => Object.keys(PECAS[k]);
    const especie = um(["humano", "humano", "humano", "elfo", "anao", "pequenino", "orc", "infernal", "felino"]);
    const pele = especie === "orc" ? CORES.pele[6] : especie === "infernal" ? um([CORES.pele[9], CORES.pele[10], CORES.pele[8]]) : um(CORES.pele.slice(0, 6));
    return padrao(classe, { especie, pele, corpo: um(ks("corpo")), cabelo: um(ks("cabelo")), corCabelo: um(CORES.corCabelo), barba: um(["nenhuma", "nenhuma", ...ks("barba")]), rosto: um(ks("rosto")), roupa: um(c.roupa), cabeca: um(c.cabeca), arma: um(c.arma), outra: um(c.outra), costas: um(c.costas), efeito: um(c.efeito), cor1: um(CORES.cor1), cor2: um(CORES.cor2) });
  }
  // Itens que a pessoa vê na miniatura e que podem ir para o inventário.
  function itens(b) { return [["arma", b.arma], ["outra", b.outra], ["costas", b.costas], ["roupa", b.roupa]].filter(([k, v]) => v !== "nada" && v !== "asas").map(([k, v]) => PECAS[k][v]); }

  // ---------- desenho: figura de 120 por 170, pés em y = 150 ----------
  const LINHA = "#241912", METAL = "#b4bdc6", METAL2 = "#828c97", CLARO = "#e3e8ec", COURO = "#7b5233", COURO2 = "#573822", OURO = "#e2b33c", MADEIRA = "#8a5a34", OSSO = "#efe6d2";
  function mistura(a, b, k) { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), A = p(a), B = p(b); return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, "0")).join(""); }
  const escuro = (c, k = 0.35) => mistura(c, "#150c08", k), claro = (c, k = 0.35) => mistura(c, "#ffffff", k);

  function desenhar(x, b, op = {}) {
    let esp = 1;
    const FORA = [-120, -120, 420, 420];
    // Peça pintada: cor, sombra do lado direito, luz do lado esquerdo e contorno.
    const p = (d, cor, o = {}) => {
      const c = d instanceof Path2D ? d : new Path2D(d);
      x.fillStyle = cor; x.fill(c);
      if (o.s !== 0) {
        x.save(); x.clip(c);
        const som = new Path2D(); som.rect(...FORA); som.addPath(c, new DOMMatrix([1, 0, 0, 1, -4.5 * esp, -2.5])); x.fillStyle = "rgba(38,14,4,.24)"; x.fill(som, "evenodd");
        const luz = new Path2D(); luz.rect(...FORA); luz.addPath(c, new DOMMatrix([1, 0, 0, 1, 2.2 * esp, 2])); x.fillStyle = "rgba(255,255,255,.26)"; x.fill(luz, "evenodd");
        x.restore();
      }
      if (o.l !== 0) { x.strokeStyle = LINHA; x.lineWidth = o.l || 2.4; x.lineJoin = "round"; x.lineCap = "round"; x.stroke(c); }
    };
    const l = (d, cor = LINHA, w = 1.7) => { x.strokeStyle = cor; x.lineWidth = w; x.lineJoin = "round"; x.lineCap = "round"; x.stroke(new Path2D(d)); };
    const tubo = (d, cor, w) => { l(d, LINHA, w + 4.6); l(d, cor, w); x.save(); x.translate(-w * 0.17 * esp, 0); l(d, "rgba(255,255,255,.2)", w * 0.35); x.restore(); };
    const bola = (cx, cy, r, cor, o) => { const c = new Path2D(); c.arc(cx, cy, r, 0, 7); p(c, cor, o); };
    const oval = (cx, cy, a, c2, cor, o) => { const c = new Path2D(); c.ellipse(cx, cy, a, c2, 0, 0, 7); p(c, cor, o); };
    const dois = (f) => { f(); x.save(); x.translate(120, 0); x.scale(-1, 1); esp = -1; f(); esp = 1; x.restore(); };
    const brilho = (cx, cy, r, cor, k = 0.75) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, cor + Math.round(k * 255).toString(16).padStart(2, "0")); g.addColorStop(1, cor + "00"); x.fillStyle = g; x.fillRect(cx - r, cy - r, 2 * r, 2 * r); };
    const { cor1, cor2, pele } = b, D1 = escuro(cor1, 0.3), esq = b.especie === "esqueleto", aut = b.especie === "automato", tom = esq ? OSSO : aut ? "#a9b3bc" : pele;
    const larg = ({ medio: 1, esguio: 0.88, curvo: 0.96, forte: 1.16, largo: 1.24 }[b.corpo] || 1) * (b.especie === "anao" ? 1.12 : 1), cint = { medio: 14.5, esguio: 13.5, curvo: 11, forte: 14, largo: 18 }[b.corpo];
    const alt = { anao: 0.86, pequenino: 0.78, orc: 1.05, elfo: 1.02, draconico: 1.04 }[b.especie] || 1;
    const robe = b.roupa === "manto";

    // base da miniatura
    if (op.base) {
      x.save(); x.fillStyle = "rgba(0,0,0,.3)"; x.beginPath(); x.ellipse(64, 158, 45, 13, 0, 0, 7); x.fill();
      const lado = new Path2D("M18 148 L18 154 A42 13 0 0 0 102 154 L102 148Z"); p(lado, "#2a2320", { s: 0 }); oval(60, 148, 42, 13, op.base, { s: 0 }); x.save(); x.globalAlpha = 0.32; x.fillStyle = "#1a1210"; x.beginPath(); x.ellipse(60, 148.5, 34, 9.5, 0, 0, 7); x.fill(); x.restore(); x.restore();
    }
    if (b.criatura) {
      const olho = (cx, cy, raio, cor, fundo, pupila) => { bola(cx, cy, raio, cor, { s: 0, l: 1.8 }); if (pupila) { x.fillStyle = LINHA; x.beginPath(); x.arc(cx, cy, pupila, 0, 7); x.fill(); x.fillStyle = "#fff"; x.beginPath(); x.arc(cx - pupila * 0.4, cy - pupila * 0.45, pupila * 0.34, 0, 7); x.fill(); } };
      x.save(); FIGURAS[b.criatura].d({ x, p, l, tubo, bola, oval, dois, brilho, olho, c1: cor1, c2: cor2, E: (k) => escuro(cor1, k), C: (k) => claro(cor1, k), LINHA, OSSO }); x.restore(); return;
    }
    x.save(); x.translate(60, 150); x.scale(alt, alt); x.translate(-60, -150);

    // efeito de trás
    const ef = b.efeito, estrela = (cx, cy, r, cor) => { p(`M${cx} ${cy - r} Q${cx + r * 0.18} ${cy - r * 0.18} ${cx + r} ${cy} Q${cx + r * 0.18} ${cy + r * 0.18} ${cx} ${cy + r} Q${cx - r * 0.18} ${cy + r * 0.18} ${cx - r} ${cy} Q${cx - r * 0.18} ${cy - r * 0.18} ${cx} ${cy - r}Z`, cor, { s: 0, l: 1.1 }); };
    if (ef === "sagrado") { brilho(60, 50, 66, "#ffe9a0", 0.85); x.save(); x.translate(60, 48); for (let i = 0; i < 12; i++) { x.rotate(Math.PI / 6); p("M-2.5 -36 L0 -52 L2.5 -36Z", "#ffd75e", { s: 0, l: 0 }); } x.restore(); l("M60 14 m-33 34 a33 33 0 1 1 66 0 a33 33 0 1 1 -66 0", "#ffd75e", 3); }
    if (ef === "chamas") { brilho(60, 130, 60, "#ff9a2e", 0.7); dois(() => { p("M34 150 Q14 138 22 116 Q26 124 30 122 Q24 106 34 92 Q34 108 42 116 Q46 134 44 150Z", "#f2691d", { s: 0, l: 1.6 }); p("M36 150 Q24 138 29 126 Q33 132 36 124 Q42 136 41 150Z", "#ffcf4a", { s: 0, l: 0 }); }); }
    if (ef === "sombras") { brilho(60, 120, 66, "#2b1440", 0.8); dois(() => p("M40 150 Q10 150 14 122 Q18 132 24 128 Q12 104 28 88 Q24 108 36 116 Q44 132 40 150Z", "#3a2252", { s: 0, l: 1.4 })); }
    if (ef === "circuito") { brilho(60, 90, 66, cor2, 0.5); dois(() => { l("M34 60 H18 V40 M30 92 H12 V112 M36 124 H20 V138", claro(cor2, 0.25), 2.2); for (const [a, c] of [[18, 38], [12, 114], [20, 140]]) { x.fillStyle = claro(cor2, 0.5); x.beginPath(); x.arc(a, c, 3.2, 0, 7); x.fill(); } }); }

    // costas
    if (b.costas === "asas") dois(() => { const c = b.especie === "infernal" || b.classe === "noturno" || b.efeito === "sombras" ? "#4a2a3a" : "#f3eee2"; p("M52 84 Q22 44 2 48 Q-8 78 10 106 Q14 98 20 104 Q24 96 32 106 Q38 98 50 104Z", c); l("M50 88 Q26 62 6 54 M48 94 Q30 82 12 88", escuro(c, 0.3), 1.6); });
    if (b.costas === "capa" || b.costas === "capa_rasgada") { const cc = escuro(cor2 === "#e8c04a" || cor2 === "#f1ece0" ? cor1 : cor2, 0.12); p(b.costas === "capa" ? "M42 78 C32 100 24 126 24 143 C44 151 76 151 96 143 C96 126 88 100 78 78Z" : "M42 78 C32 100 24 122 22 136 L31 131 L35 145 L45 134 L54 148 L62 136 L72 147 L78 133 L88 143 L90 130 L98 136 C96 122 88 100 78 78Z", cc); l("M40 104 Q36 126 38 140 M80 104 Q84 126 82 140", escuro(cc, 0.35), 1.6); }
    if (b.costas === "aljava") { x.save(); x.translate(82, 84); x.rotate(0.42); for (const i of [-5, 0, 5]) { l(`M${i} -20 V-36`, LINHA, 3.4); l(`M${i} -20 V-36`, "#d8c39a", 1.6); p(`M${i} -40 L${i + 4} -34 L${i + 3} -27 L${i - 3} -27 L${i - 4} -34Z`, i ? cor2 : "#f1ece0", { s: 0, l: 1.2 }); } p("M-9 -22 H9 L7 24 H-7Z", COURO); l("M-8 -14 H8", OURO, 2.4); x.restore(); }
    if (b.costas === "mochila") { p("M36 82 Q34 72 46 72 H74 Q86 72 84 82 L88 116 Q60 124 32 116Z", COURO); p("M34 70 Q34 62 42 62 H78 Q86 62 86 70 Q86 78 78 78 H42 Q34 78 34 70Z", cor2); l("M44 63 V77 M76 63 V77", COURO2, 2.6); }

    // cabelo de trás
    const elmo = ["elmo", "elmo_fechado", "elmo_chifres", "capuz", "tatico", "pontudo", "aba", "fedora", "cartola", "bandana"].includes(b.cabeca), pelos = esq || aut ? "careca" : b.cabelo, cc = b.corCabelo;
    const atras = () => {
      if (pelos === "medio") p("M37 44 Q31 76 42 82 Q60 88 78 82 Q89 76 83 44Z", cc);
      if (pelos === "longo") p("M37 44 Q27 84 34 110 Q46 116 50 104 H70 Q74 116 86 110 Q93 84 83 44Z", cc);
      if (pelos === "rabo") p("M74 34 Q102 34 97 72 Q95 92 86 96 Q90 78 82 62 Q78 48 70 42Z", cc);
      if (pelos === "cacheado" && !elmo) { for (const [a, c, r] of [[40, 40, 12], [38, 54, 11], [42, 67, 9], [80, 40, 12], [82, 54, 11], [78, 67, 9], [50, 30, 12], [70, 30, 12], [60, 26, 13]]) bola(a, c, r, cc); }
      else if (pelos === "cacheado") dois(() => { bola(39, 58, 9, cc); bola(41, 69, 8, cc); });
      if (pelos === "coque" && !elmo) bola(60, 22, 10, cc);
    };
    if (b.cabeca !== "elmo_fechado") atras();
    if (b.cabeca === "capuz") p("M35 50 Q30 74 40 82 H80 Q90 74 85 50Z", escuro(cor1, 0.55), { s: 0 });

    // pernas, tronco e braços: um conjunto para cada roupa
    x.save(); x.translate(60, 0); x.scale(larg, 1); x.translate(-60, 0);
    const T = `M42 80 Q60 73 78 80 Q80 92 ${60 + cint} 101 L77 114 Q60 119 43 114 L${60 - cint} 101 Q40 92 42 80Z`;
    const pernas = (cor, bota = COURO2, cano = 132) => dois(() => { p("M45 110 L44.5 142 L57 142 L59.5 112Z", cor); p(`M43.5 ${cano} L58 ${cano} L58 150 L37 150 Q37 143 43.5 140Z`, bota); });
    const braco = "M46 85 Q35 91 31 104", bracos = (cor, punho) => dois(() => { tubo(braco, cor, 10); if (punho) l("M35 95.5 L30.500 103", punho, 10); });
    const cinto = (y = 100, c = COURO) => { p(`M${60 - cint - 1.5} ${y} H${60 + cint + 1.5} L${60 + cint + 2.5} ${y + 7} H${60 - cint - 2.5}Z`, c, { l: 1.8 }); p(`M55 ${y - 0.5} h10 v8 h-10z`, OURO, { s: 0, l: 1.6 }); };
    const ombreiras = (cor, borda) => dois(() => { p("M33 90 Q30 76 45 74 Q53 77 51 89 Q42 94 33 90Z", cor); l("M34.500 88.500 Q42 92 50 87.500", borda, 2); });
    let luva = null;
    const R = {
      placas() { pernas(METAL, METAL2, 128); dois(() => oval(51, 126, 6.5, 6, CLARO)); p(T, METAL); l("M60 79 V100 M47 92 Q60 99 73 92", METAL2, 1.8); p("M51 104 H69 L71 128 L60 135 L49 128Z", cor1); bola(60, 116, 4.5, cor2, { s: 0, l: 1.5 }); cinto(); bracos(METAL2); ombreiras(METAL, cor2); luva = METAL2; },
      malha() { pernas("#5b5f66"); bracos("#8d959d"); dois(() => l("M41 88 l3 4 M37 92 l3 4 M34 97 l3 3", "#636b73", 1.4)); p(`M43 80 Q60 74 77 80 Q79 92 ${60 + cint} 101 L82 128 Q60 135 38 128 L${60 - cint} 101 Q41 92 43 80Z`, cor1); l("M60 108 V131", D1, 1.8); p("M60 82 L67 89 L60 97 L53 89Z", cor2, { s: 0, l: 1.6 }); l("M39.500 125 Q60 131.500 80.500 125", cor2, 2.4); cinto(); },
      couro() { pernas("#4d4238"); bracos(escuro(cor1, 0.15), COURO); p("M44 108 L39 125 L56 127 L60 112 L64 127 L81 125 L76 108Z", D1); p(T, cor1); l("M60 78 V114 M55 84 l10 5 M65 84 l-10 5 M55 92 l10 5 M65 92 l-10 5", LINHA, 1.4); l("M46 80 L73 112", COURO2, 4.5); cinto(101); p("M70 106 h10 v11 h-10z", COURO, { l: 1.8 }); ombreiras(COURO, cor2); luva = COURO2; },
      tunica() { pernas("#6b5a48"); bracos(cor1, cor2); p(`M43 80 Q60 73 77 80 Q79 92 ${60 + cint} 101 L82 127 Q60 134 38 127 L${60 - cint} 101 Q41 92 43 80Z`, cor1); l("M39 123.500 Q60 130.500 81 123.500", cor2, 3); l("M53 78 L60 91 L67 78", cor2, 3); cinto(); },
      manto() { p("M46 144 q-6 6 -8 6 h18 v-6z M74 144 q6 6 8 6 h-18 v-6z", COURO2); p(`M43 80 Q60 73 77 80 Q79 92 ${60 + cint} 101 L92 144 Q60 153 28 144 L${60 - cint} 101 Q41 92 43 80Z`, cor1); p("M54 77 H66 L72 146 Q60 149 48 146Z", mistura(cor1, "#ffffff", 0.18), { l: 1.6 }); l("M54 77 L48 146 M66 77 L72 146 M29.500 140 Q60 149 90.500 140", cor2, 2.6); dois(() => { p("M46 80 Q32 86 22 107 Q30 115 39 112 Q46 100 49 92Z", cor1); l("M23 106 Q31 113.500 38.500 110.500", cor2, 2.8); }); p(`M${60 - cint - 2} 99 Q60 105 ${60 + cint + 2} 99 V105 Q60 111 ${60 - cint - 2} 105Z`, cor2, { l: 1.8 }); },
      peles() { pernas(tom, "#8b6a48", 126); dois(() => l("M43 127 l4 4 l4 -4 l4 4", OSSO, 2)); bracos(tom, COURO); p(T, tom); l("M50 92 Q55 96 60 92 Q65 96 70 92 M60 97 V106", escuro(tom, 0.35), 1.6); p("M43 106 H77 L83 128 L74 124 L68 131 L60 125 L52 131 L46 124 L37 128Z", cor1); cinto(103); l("M45 84 L73 104", COURO2, 4.5); p("M33 90 L36 78 L44 72 L60 76 L76 72 L84 78 L87 90 L79 86 L75 94 L69 85 L60 91 L51 85 L45 94 L41 86Z", "#9a7a56"); },
      gibao() { pernas(cor2, COURO2, 134); p(T, cor1); l("M51 78 V113 M69 78 V113", cor2, 3); l("M60 80 V112", LINHA, 1.3); p("M43 107 L38 122 L52 125 L60 114 L68 125 L82 122 L77 107Z", cor1); cinto(101); bracos(mistura(cor1, "#ffffff", 0.5)); dois(() => { bola(42, 86, 9.5, cor1); l("M37 80 L39 93 M43 78 L45 94", cor2, 2.2); }); p("M47 79 Q50 71 54 76 Q57 71 60 76 Q63 71 66 76 Q70 71 73 79 Q60 86 47 79Z", "#f7f2e6", { l: 1.8 }); },
      quimono() { dois(() => { p("M44 108 L40 141 L58 141 L60 112Z", mistura(cor1, "#ffffff", 0.55)); p("M43 140 h14 v10 h-19 q0 -7 5 -10z", COURO2); }); dois(() => { tubo(braco, tom, 9); p("M46 79 Q35 84 33 93 L45 99 L50 90Z", cor1); }); p(T, cor1); p("M50 76 L70 104 M70 76 L50 104", cor1, { s: 0, l: 0 }); l("M69 77 L49 103", cor2, 4.5); l("M51 77 L60 89", cor2, 4.5); p("M44 101 H76 V109 H44Z", cor2, { l: 1.8 }); p("M54 106 L50 128 L57 126 L60 108Z", cor2, { l: 1.8 }); },
      nobre() { pernas("#efe7d6", "#2c2320", 126); p("M43 108 L34 134 Q44 140 51 132 L58 112 H62 L69 132 Q76 140 86 134 L77 108Z", D1); bracos(cor1, cor2); p(T, cor1); l("M53 84 V112 M67 84 V112", cor2, 2.2); for (const y of [90, 98, 106]) { bola(56.5, y, 1.7, OURO, { s: 0, l: 1 }); bola(63.5, y, 1.7, OURO, { s: 0, l: 1 }); } p("M52 77 Q60 74 68 77 L66 86 L60 94 L54 86Z", "#fbf7ee", { l: 1.6 }); dois(() => { p("M34 86 Q34 76 46 76 L50 84Z", cor2, { l: 1.8 }); l("M35 87 v5 M39 86.500 v5 M43 86 v5", OURO, 1.8); }); luva = "#fbf7ee"; },
      sobretudo() { pernas("#3a3a42", "#2c2320", 138); p(T, "#f3ede0"); p("M57 79 h6 l-1.500 5 l3 18 l-4.500 5 l-4.500 -5 l3 -18z", cor2, { l: 1.5 }); bracos(cor1); dois(() => { p(`M44 78 L54 76 L52 102 L53 138 L32 135 L${60 - cint - 2} 102Z`, cor1); p("M46 77 L55 75 L52 96 L45 89Z", mistura(cor1, "#ffffff", 0.16), { l: 1.7 }); }); l(`M${60 - cint - 1} 104 H52 M68 104 H${60 + cint + 1}`, COURO2, 4); },
      jaqueta() { pernas("#3f5877", "#2c2320", 138); p(T, cor2); bracos(cor1); dois(() => { p(`M44 78 L54 76 L52 112 L42 114 L${60 - cint - 1.5} 101Z`, cor1); p("M47 77 L55 75 L52 91 L46 86Z", mistura(cor1, "#ffffff", 0.2), { l: 1.6 }); l("M44 108.500 L51 108", CLARO, 2); }); l("M53 112 V80", METAL, 1.2); l("M46 113 H74", COURO2, 4); },
      colete() { const cal = mistura(cor1, "#4b4a3a", 0.45); pernas(cal, "#2c2320", 134); dois(() => p("M42 118 h9 v10 h-9z", escuro(cal, 0.2), { l: 1.6 })); bracos(cor1); p(T, cor1); p(`M46 80 Q60 85 74 80 L75 96 L${60 + cint} 111 H${60 - cint} L45 96Z`, "#33343a"); for (const a of [48, 56.5, 65]) p(`M${a} 97 h7 v9 h-7z`, "#4a4c54", { l: 1.5 }); p("M63 85 h8 v6 h-8z", cor2, { s: 0, l: 1.4 }); cinto(110, "#2c2320"); luva = "#33343a"; },
      jaleco() { pernas("#4a4f5a", "#2c2320", 140); p(T, cor1); l("M53 77 L60 88 L67 77", claro(cor1, 0.4), 2.4); bracos("#f6f4ee"); dois(() => { p(`M44 78 L54 76 L53 102 L54 134 L34 132 L${60 - cint - 2} 102Z`, "#f6f4ee"); l("M42 116 h8", "#a9adb3", 2); }); p("M66 88 h9 v7 h-9z", "#ffffff", { s: 0, l: 1.3 }); l("M70.500 89.500 v4 M68.500 91.500 h4", "#2f8f5b", 1.8); l("M50 78 Q50 98 57 98", "#3a3a42", 2.2); bola(58, 98.500, 2.6, METAL, { s: 0, l: 1.3 }); },
      traje() { dois(() => { p("M44 110 L42 142 L58 142 L60 112Z", cor1); p("M42 122 h16 v8 h-16z", cor2, { l: 1.7 }); p("M41 138 h17 v12 h-21 q0 -8 4 -12z", "#e9e9ea"); tubo(braco, cor1, 12); l("M38 90 L43 98", cor2, 5); }); p(T, cor1); p("M49 88 h22 v15 h-22z", "#33363f", { l: 1.8 }); x.fillStyle = "#58d3b0"; x.fillRect(52, 91, 7, 4); x.fillStyle = "#f2b03d"; x.fillRect(61, 91, 3.5, 4); x.fillStyle = "#e2553f"; x.fillRect(66, 91, 3, 4); l("M52 99 H68", "#8a93a0", 1.8); p("M45 78 Q60 86 75 78 L74 72 Q60 78 46 72Z", "#e9e9ea", { l: 1.9 }); cinto(106, "#5b626e"); luva = "#e9e9ea"; },
      blindagem() { pernas("#3a3c44", D1, 126); dois(() => p("M44 114 h13 l-1 9 h-11z", cor1, { l: 1.7 })); bracos("#3a3c44", cor1); p(T, cor1); p("M50 82 H70 L66 96 H54Z", D1, { l: 1.7 }); l("M54 86 H66 M56 91 H64", cor2, 2.4); l(`M${60 - cint} 103 H${60 + cint}`, cor2, 2.4); dois(() => { p("M31 90 L34 75 L48 73 L52 85 L42 93Z", cor1); l("M36 80 L47 78", cor2, 2.4); }); luva = "#3a3c44"; },
    };
    R[b.roupa]();
    x.restore();

    // cabeça
    const ore = b.especie;
    if (b.cabeca !== "elmo_fechado") {
      if (ore === "elfo" || ore === "infernal") dois(() => { p("M42 49 L22 41 Q26 56 41 62Z", tom); l("M38 53 L29 47", escuro(tom, 0.3), 1.5); });
      else if (ore === "orc") dois(() => p("M42 50 L28 46 Q30 58 41 62Z", tom));
      else if (!["felino", "automato", "esqueleto", "draconico"].includes(ore)) dois(() => oval(39.500, 56, 5, 6, tom));
      if (aut) dois(() => { p("M34 48 h7 v16 h-7z", METAL2); });
      p(ore === "orc" ? "M39 50 Q38 30 60 30 Q82 30 81 50 L83 64 Q78 77 60 77 Q42 77 37 64Z" : esq ? "M38 50 Q36 28 60 28 Q84 28 82 50 Q82 62 74 65 L73 76 H47 L46 65 Q38 62 38 50Z" : aut ? "M40 34 H80 L82 64 L74 76 H46 L38 64Z" : ore === "draconico" ? "M39 48 Q38 30 60 30 Q82 30 81 48 L76 64 Q72 80 60 80 Q48 80 44 64Z" : "M39 51 Q38 30 60 30 Q82 30 81 51 Q80 76 60 76 Q40 76 39 51Z", tom);
      if (ore === "felino" && !elmo) dois(() => { p("M42 38 L36 14 L56 30Z", tom); p("M43 33 L40 21 L50 30Z", "#e8a5a0", { s: 0, l: 0 }); });
      if (ore === "draconico") { dois(() => { p("M44 36 Q34 28 30 14 Q42 18 52 31Z", OSSO); l("M46 60 l3 3 M43 54 l3 3", escuro(tom, 0.3), 1.6); }); l("M52 32 Q60 24 68 32", escuro(tom, 0.25), 3); }
      // rosto
      const bravo = b.rosto === "bravo" || b.rosto === "pintura" || b.rosto === "cicatriz";
      if (esq) { for (const a of [50.500, 69.500]) { oval(a, 52, 6.5, 7.5, "#2a1c18", { s: 0, l: 0 }); x.fillStyle = cor2; x.beginPath(); x.arc(a, 53, 2.2, 0, 7); x.fill(); } p("M60 58 L63 64 H57Z", "#2a1c18", { s: 0, l: 0 }); l("M51 70 H69 M54 67 V74 M60 67 V74 M66 67 V74", "#2a1c18", 1.5); }
      else if (aut) { for (const a of [50.500, 69.500]) { brilho(a, 52, 10, cor2, 0.8); oval(a, 52, 5, 5, claro(cor2, 0.45), { s: 0, l: 2 }); } l("M50 66 H70 M54 63 V69 M60 63 V69 M66 63 V69", LINHA, 1.6); }
      else {
        if (b.rosto === "pintura") { x.save(); x.globalAlpha = 0.85; l("M43 60 L55 57 M43 65 L54 62 M77 60 L65 57 M77 65 L66 62", cor2 === pele ? cor1 : cor2, 3); x.restore(); }
        if (b.rosto === "alegre") { l("M47.500 55 Q51 50 54.500 55 M65.500 55 Q69 50 72.500 55", LINHA, 2.6); l("M53 64 Q60 72 67 64Z", LINHA, 1.6); p("M53 64 Q60 73 67 64Z", "#8f2f2a", { s: 0, l: 1.6 }); x.fillStyle = "rgba(220,80,60,.28)"; for (const a of [46, 74]) { x.beginPath(); x.ellipse(a, 61, 4, 2.6, 0, 0, 7); x.fill(); } }
        else { for (const a of [51, 69]) { x.fillStyle = LINHA; x.beginPath(); x.ellipse(a, 54, 3.4, 4.6, 0, 0, 7); x.fill(); x.fillStyle = "#fff"; x.beginPath(); x.arc(a - 1, 52.2, 1.4, 0, 7); x.fill(); } l(bravo ? "M55 67 Q60 64 65 67" : "M55.500 65.500 Q60 68.500 64.500 65.500", LINHA, 2); }
        l(bravo ? "M45 45.500 L55 49 M75 45.500 L65 49" : "M46 47 Q50 44.500 55 46.500 M74 47 Q70 44.500 65 46.500", escuro(cc, 0.2), 2.8);
        l("M60 57 l-1.500 4 h2.500", escuro(tom, 0.35), 1.5);
        if (b.rosto === "cicatriz") l("M73 43 L66 62 M67 50 l5 2 M66 56 l5 2", mistura(tom, "#a3362a", 0.6), 1.8);
        if (b.rosto === "tapaolho") { l("M40 43 L80 57", LINHA, 2.2); oval(69, 54, 6.5, 6.5, "#241912", { s: 0, l: 0 }); }
        if (b.rosto === "oculos") { x.fillStyle = "rgba(210,235,245,.35)"; for (const a of [51, 69]) { x.beginPath(); x.arc(a, 54, 7, 0, 7); x.fill(); } l("M44 54 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0 M62 54 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0 M58 53 Q60 51.500 62 53", "#3a2c22", 2); }
        if (ore === "orc") dois(() => p("M50 70 L52 61 L55 70Z", OSSO, { s: 0, l: 1.4 }));
        if (ore === "felino") l("M45 62 L32 59 M45 65 L33 67 M75 62 L88 59 M75 65 L87 67", LINHA, 1.2);
      }
      if (ore === "infernal" && !["elmo", "elmo_chifres", "capuz", "tatico"].includes(b.cabeca)) dois(() => p("M48 33 Q36 30 34 10 Q46 14 56 30Z", "#4a3a3a"));
      // barba
      if (!esq && !aut) {
        if (b.barba === "curta") p("M40 58 Q41 77 60 77 Q79 77 80 58 Q76 66 69 63 Q60 60 51 63 Q44 66 40 58Z", cc, { l: 1.9 });
        if (b.barba === "cheia") p("M39 54 Q38 86 60 90 Q82 86 81 54 Q77 65 69 62 Q60 58 51 62 Q43 65 39 54Z", cc);
        if (b.barba === "longa") { p("M39 54 Q36 88 50 104 L60 114 L70 104 Q84 88 81 54 Q77 65 69 62 Q60 58 51 62 Q43 65 39 54Z", cc); l("M52 78 Q53 94 59 104 M68 78 Q67 94 61 104", escuro(cc, 0.3), 1.5); }
        if (["curta", "cheia", "longa"].includes(b.barba)) l("M55.500 67.500 Q60 70 64.500 67.500", "#6d2c25", 2.4);
        if (b.barba === "bigode" || b.barba === "cavanhaque") p("M60 62 Q52 59 45 66 Q52 69 60 65 Q68 69 75 66 Q68 59 60 62Z", cc, { l: 1.6 });
        if (b.barba === "cavanhaque") p("M54 71 H66 L60 86Z", cc, { l: 1.7 });
      }
      // cabelo da frente
      const topo = "M37 54 Q32 24 60 23 Q88 24 83 54 Q81 43 73 39 Q62 45 50 38 Q40 43 37 54Z";
      if (pelos === "espetado" && !elmo) p("M36 54 L31 40 L39 40 L34 26 L45 30 L46 14 L56 25 L66 11 L69 26 L82 19 L79 33 L90 35 L82 42 L84 54 Q80 43 72 40 L66 45 L60 39 L52 45 L47 40 Q40 44 36 54Z", cc);
      else if (pelos === "moicano" && !elmo) { p("M39 46 Q40 31 60 30 Q80 31 81 46 Q60 36 39 46Z", mistura(tom, cc, 0.35), { l: 0, s: 0 }); p("M52 40 L48 22 L54 24 L55 9 L62 18 L70 8 L70 22 L76 21 L69 40 Q60 34 52 40Z", cc); }
      else if (pelos === "trancas") { p("M37 54 Q32 24 60 23 Q88 24 83 54 Q80 40 60 34 Q40 40 37 54Z", cc); l("M60 24 V34", escuro(cc, 0.35), 1.6); dois(() => { for (const [a, c] of [[36, 62], [34, 72], [33, 82], [33, 91]]) oval(a, c, 5.5, 6.2, cc, { l: 2 }); l("M29 98 h8", cor2, 4); }); }
      else if (pelos === "cacheado" && !elmo) for (const [a, c, r] of [[45, 37, 8], [55, 33, 8], [66, 33, 8], [75, 38, 8]]) bola(a, c, r, cc);
      else if (pelos === "longo") p("M37 60 Q30 24 60 23 Q90 24 83 60 Q82 46 60 33 Q38 46 37 60Z", cc);
      else if (pelos !== "careca") p(topo, cc);
    } else atras();

    // chapéus e elmos
    const elmoBase = () => { p("M36 52 Q33 22 60 21 Q87 22 84 52 L84 62 L76 60 L75 45 H45 L44 60 L36 62Z", METAL); l("M39 45.500 Q60 41 81 45.500", cor2, 3); };
    const H = {
      nada() {}, elmo() { elmoBase(); p("M57 42 H63 L62 60 H58Z", CLARO, { l: 1.8 }); l("M60 22 V40", METAL2, 2); },
      elmo_chifres() { dois(() => p("M41 34 Q20 34 16 8 Q30 24 48 25Z", OSSO)); elmoBase(); l("M60 22 V42", METAL2, 2); },
      elmo_fechado() { p("M60 24 Q56 4 74 0 Q92 4 90 26 Q84 14 74 18 Q66 20 66 26Z", cor2); p("M36 48 Q34 21 60 21 Q86 21 84 48 L82 72 Q60 85 38 72Z", METAL); p("M42 48 H78 V55 H63.500 L62 74 H58 L56.500 55 H42Z", "#1c1613", { s: 0, l: 1.4 }); l("M45 64 h6 M46 69 h6 M69 64 h6 M68 69 h6", METAL2, 2); l("M60 22 V46", CLARO, 2.4); },
      capuz() { p("M34 58 Q28 20 60 13 Q92 20 86 58 Q90 76 76 84 Q85 54 71 41 Q60 35 49 41 Q35 54 44 84 Q30 76 34 58Z", cor1); l("M45 80 Q38 55 50.500 43 Q60 38 69.500 43 Q82 55 75 80", cor2, 2); },
      pontudo() { p("M39 40 Q46 16 64 -2 Q72 -12 84 -4 Q72 4 81 40 Q60 32 39 40Z", cor1); p("M41 33 Q60 26 79.500 33 L81 40 Q60 32 39 40Z", cor2, { l: 1.9 }); p("M20 43 Q36 34 60 33 Q84 34 100 43 Q92 53 60 46 Q28 53 20 43Z", cor1); estrela(63, 16, 5, cor2); },
      aba() { p("M76 32 Q100 30 104 2 Q82 4 74 30Z", cor2); l("M77 30 Q90 20 101 6", escuro(cor2, 0.3), 1.4); p("M41 39 Q40 18 60 18 Q80 18 79 39 Q60 31 41 39Z", cor1); p("M20 41 Q36 33 60 32 Q84 33 100 38 Q92 52 60 45 Q28 53 20 41Z", cor1); l("M42 35.500 Q60 28 78 35.500", cor2, 3.4); },
      fedora() { p("M42 38 Q42 18 52 17 Q60 22 68 17 Q78 18 78 38 Q60 31 42 38Z", cor1); p("M42 32 Q60 25 78 32 V38 Q60 31 42 38Z", "#241912", { l: 1.4 }); p("M24 42 Q38 34 60 33 Q82 34 96 42 Q88 51 60 45 Q32 51 24 42Z", cor1); },
      cartola() { p("M43 38 L40 4 Q60 -2 80 4 L77 38 Q60 32 43 38Z", mistura(cor1, "#1c1613", 0.6)); p("M42 27 Q60 21 78 27 L77 36 Q60 30 43 36Z", cor2, { l: 1.7 }); p("M28 41 Q42 34 60 33 Q78 34 92 41 Q84 49 60 44 Q36 49 28 41Z", mistura(cor1, "#1c1613", 0.6)); },
      tiara() { p("M38 45 Q60 33 82 45 L81 50 Q60 38 39 50Z", OURO, { l: 1.8 }); p("M60 32 L65 39 L60 47 L55 39Z", cor2, { s: 0, l: 1.7 }); },
      coroa() { p("M39 42 L35 20 L47 30 L52 15 L60 28 L68 15 L73 30 L85 20 L81 42 Q60 34 39 42Z", OURO); for (const [a, c] of [[60, 33], [48, 35], [72, 35]]) bola(a, c, 2.6, cor2, { s: 0, l: 1.2 }); },
      folhas() { for (const [a, c, g] of [[38, 46, -0.9], [42, 37, -0.6], [50, 31, -0.3], [60, 29, 0], [70, 31, 0.3], [78, 37, 0.6], [82, 46, 0.9]]) { x.save(); x.translate(a, c); x.rotate(g); p("M0 6 Q-8 -2 0 -13 Q8 -2 0 6Z", a % 4 ? "#5f9a43" : "#83b857", { l: 1.8 }); l("M0 4 V-8", "#3f6f2c", 1.2); x.restore(); } dois(() => bola(46, 34, 2.6, "#c8321f", { s: 0, l: 1.2 })); },
      bandana() { p("M80 44 L96 40 L93 50 L98 58 L82 52Z", cor2); p("M37 50 Q34 23 60 23 Q86 23 83 50 Q60 38 37 50Z", cor2); l("M44 40 Q60 32 76 40", claro(cor2, 0.35), 2); },
      mascara() { p("M39 58 Q60 52 81 58 Q80 78 60 79 Q40 78 39 58Z", mistura(cor2, "#1c1613", 0.35)); l("M48 66 Q60 62 72 66 M50 71.500 Q60 68 70 71.500", "rgba(0,0,0,.35)", 1.6); },
      protecao() { l("M38 44 Q60 32 82 44", COURO2, 5.5); for (const a of [50, 70]) { bola(a, 38, 8.5, OURO); bola(a, 38, 5.2, "#8fd0dc", { s: 0, l: 1.6 }); l(`M${a - 2.5} 37 l3 -3`, "#fff", 1.6); } },
      tatico() { const v = mistura(cor1, "#3a3d36", 0.45); p("M34 54 Q30 20 60 20 Q90 20 86 54 L78 56 L77 44 H43 L42 56Z", v); p("M52 21 h16 v9 h-16z", escuro(v, 0.25), { l: 1.7 }); l("M41 56 Q44 74 56 77 M79 56 Q76 74 64 77", "#33343a", 2.6); },
      visor() { brilho(60, 53, 34, cor2, 0.55); p("M36 47 H84 L81 60 Q60 65 39 60Z", mistura(cor2, "#101014", 0.35)); l("M41 52 H79", claro(cor2, 0.55), 3); l("M44 57 H60", claro(cor2, 0.3), 1.6); },
      bolha() { x.fillStyle = "rgba(190,225,240,.26)"; x.beginPath(); x.arc(60, 50, 34, 0, 7); x.fill(); l("M60 16 a34 34 0 1 1 -0.100 0", LINHA, 2.6); l("M36 42 Q40 26 54 21", "rgba(255,255,255,.9)", 4); p("M38 76 Q60 88 82 76 L80 84 Q60 94 40 84Z", "#e9e9ea"); },
    };
    H[b.cabeca]();

    // mãos e objetos
    const mx = 29.500 * larg, mao = (lado) => { esp = lado; bola(60 - lado * mx, 106, 5.8, luva || (esq ? OSSO : aut ? METAL2 : pele), { l: 2.2 }); esp = 1; };
    const cabo = (a, c, w = 4.5, cor = MADEIRA) => p(`M${-w / 2} ${a} H${w / 2} V${c} H${-w / 2}Z`, cor, { l: 2 });
    const fogo = (y) => { brilho(0, y - 8, 26, "#ffb03a", 0.85); p(`M0 ${y - 26} Q12 ${y - 12} 8 ${y - 2} Q0 ${y + 4} -8 ${y - 2} Q-12 ${y - 12} -4 ${y - 16} Q-4 ${y - 20} 0 ${y - 26}Z`, "#f2691d", { s: 0, l: 1.8 }); p(`M0 ${y - 15} Q6 ${y - 7} 3 ${y - 1} Q0 ${y + 1} -3 ${y - 1} Q-6 ${y - 7} 0 ${y - 15}Z`, "#ffd75e", { s: 0, l: 0 }); };
    const lamina = (w, c, cor = CLARO) => { p(`M${-w} -8 V${-c + 8} L0 ${-c} L${w} ${-c + 8} V-8Z`, cor); l(`M0 -10 V${-c + 11}`, METAL2, 1.4); };
    const guarda = (w = 11) => { p(`M${-w} -10 H${w} V-5 H${-w}Z`, OURO, { l: 1.9 }); cabo(-5, 10, 5, COURO); bola(0, 12, 3.4, OURO, { l: 1.8 }); };
    const arma = {
      nada() {}, espada() { lamina(4, 68); guarda(); }, espadao() { lamina(5.8, 88); p("M-15 -11 H15 V-5 H-15Z", METAL2, { l: 1.9 }); cabo(-5, 18, 5, COURO); bola(0, 20, 4, OURO, { l: 1.8 }); },
      rapieira() { lamina(2, 74); p("M-9 -4 Q-9 -14 0 -14 Q9 -14 9 -4Z", OURO, { l: 1.9 }); cabo(-4, 10, 4, COURO); bola(0, 11, 3, OURO, { l: 1.6 }); },
      katana() { p("M-3 -8 Q-4 -46 6 -76 Q7 -40 3 -8Z", CLARO); l("M0 -10 Q0 -44 5 -68", METAL2, 1.3); oval(0, -7, 8, 3.4, cor2, { l: 1.8 }); cabo(-4, 16, 5, "#2b2430"); l("M-2 0 l4 4 M-2 6 l4 4", cor2, 1.4); },
      adaga() { lamina(3.6, 34); guarda(8); }, machado() { cabo(-52, 24); p("M-2 -52 Q-18 -60 -24 -46 Q-22 -34 -2 -34Z", CLARO); p("M2 -50 h6 v12 h-6z", METAL2, { l: 1.9 }); },
      machadao() { cabo(-72, 34, 5); p("M-2 -72 Q-20 -82 -26 -60 Q-20 -40 -2 -48Z", CLARO); p("M2 -72 Q20 -82 26 -60 Q20 -40 2 -48Z", CLARO); p("M-4 -76 H4 V-44 H-4Z", METAL2, { l: 1.9 }); },
      martelo() { cabo(-54, 26, 5); p("M-17 -64 H17 V-44 H-17Z", METAL); l("M-10 -63 V-45 M10 -63 V-45", cor2, 3); }, maca() { cabo(-38, 18); for (const g of [-0.9, 0, 0.9]) { x.save(); x.translate(0, -44); x.rotate(g); p("M-4 -13 H4 L5 9 H-5Z", METAL, { l: 1.9 }); x.restore(); } bola(0, -44, 6, METAL2, { l: 1.8 }); },
      lanca() { cabo(-78, 42, 4); p("M0 -104 L7 -84 L0 -74 L-7 -84Z", CLARO); p("M-5 -74 H5 V-68 H-5Z", cor2, { l: 1.7 }); l("M3 -70 q10 4 7 14", cor2, 3); }, foice() { cabo(-14, 14); p("M-2 -14 Q-8 -46 -34 -40 Q-14 -34 4 -12Z", CLARO); },
      arco() { l("M6 -52 Q12 -50 9 -44 Q-10 -22 0 0 Q-10 22 9 44 Q12 50 6 52", LINHA, 8.4); l("M6 -52 Q12 -50 9 -44 Q-10 -22 0 0 Q-10 22 9 44 Q12 50 6 52", MADEIRA, 4.4); l("M9 -48 L9 48", "#f1ece0", 1.5); l("M-2 -5 V5", COURO2, 5); }, besta() { cabo(-40, 16, 7); l("M-22 -20 Q-10 -36 0 -34 Q10 -36 22 -20", LINHA, 8); l("M-22 -20 Q-10 -36 0 -34 Q10 -36 22 -20", METAL2, 4); l("M-22 -20 L0 -12 L22 -20", "#f1ece0", 1.5); l("M0 -12 V-48", OSSO, 2.4); },
      cajado() { cabo(-62, 43, 5); l("M0 -62 Q2 -82 -12 -82 Q-22 -80 -18 -70 Q-14 -64 -9 -70", LINHA, 9); l("M0 -62 Q2 -82 -12 -82 Q-22 -80 -18 -70 Q-14 -64 -9 -70", MADEIRA, 4.8); brilho(-9, -72, 15, cor2, 0.7); bola(-9, -72, 4.2, claro(cor2, 0.3), { l: 1.7 }); },
      cristal() { cabo(-56, 43, 5); brilho(0, -74, 26, cor2, 0.8); dois2(() => l("M0 -56 Q-12 -62 -9 -74", OURO, 3.4)); p("M0 -94 L9 -78 L5 -60 H-5 L-9 -78Z", claro(cor2, 0.25)); l("M0 -92 V-61", claro(cor2, 0.7), 1.6); },
      varinha() { cabo(-30, 8, 3.6, "#4a2e1d"); brilho(0, -36, 18, cor2, 0.85); estrela(0, -36, 9, claro(cor2, 0.35)); }, bordao() { cabo(-72, 43, 5.4); for (const y of [-70, -40, 26]) p(`M-3.600 ${y} h7.200 v7 h-7.200z`, cor2, { l: 1.6 }); },
      alaude() {}, pistola() { p("M-4 -30 H4 V-6 L11 4 L6 9 L-4 0Z", "#5a5f69"); l("M-1 -28 V-8", CLARO, 1.6); }, laser() { p("M-5 -20 Q0 -26 5 -20 V-6 L12 5 L6 10 L-5 0Z", "#e9e9ea"); brilho(0, -28, 14, cor2, 0.8); p("M-2.500 -32 H2.500 V-20 H-2.500Z", claro(cor2, 0.3), { s: 0, l: 1.6 }); l("M-2 -14 H4", cor2, 2.6); },
      rifle() { p("M-2.500 -72 H2.500 V-40 H-2.500Z", "#4a4d55", { l: 2 }); p("M-5 -44 H5 V-4 L8 22 H-3 L-5 -4Z", "#5a5f69"); p("M5 -30 L14 -26 L13 -12 L5 -14Z", "#33343a", { l: 1.9 }); p("M-9 -38 h4 v14 h-4z", "#33343a", { l: 1.6 }); }, espingarda() { p("M-3.500 -66 H3.500 V-14 H-3.500Z", "#5a5f69"); l("M0 -64 V-16", "#33343a", 1.4); p("M-5 -34 H5 V-20 H-5Z", MADEIRA, { l: 1.9 }); p("M-4 -14 H4 L9 22 H-2Z", MADEIRA); },
      taco() { p("M-2.500 12 L-6 -46 Q0 -56 6 -46 L2.500 12Z", "#c79a5e"); l("M-9 -44 l5 2 M9 -38 l-5 2 M-8 -30 l4 1", METAL, 2.4); l("M-3 2 H3 M-3 7 H3", cor2, 2.6); }, chave() { p("M-4 14 L-3.500 -30 Q-14 -36 -11 -50 L-4 -42 H4 L11 -50 Q14 -36 3.500 -30 L4 14 Q0 18 -4 14Z", METAL); },
    };
    function dois2(f) { f(); x.save(); x.scale(-1, 1); f(); x.restore(); }
    const outra = {
      nada() {}, escudo_redondo() { bola(2, -4, 21, METAL2); bola(2, -4, 17, cor1); l("M2 -21 V13 M-15 -4 H19", cor2, 4.5); bola(2, -4, 6, CLARO); }, escudo() { p("M-18 -30 Q0 -36 20 -30 V-6 Q17 18 1 27 Q-15 18 -18 -6Z", METAL); p("M-14 -26 Q1 -31 16 -26 V-6 Q13 13 1 21 Q-11 13 -14 -6Z", cor1, { l: 1.6 }); p("M-2 -29 H4 V-10 H16 V-4 H4 V19 L1 21 L-2 19 V-4 H-14 V-10 H-2Z", cor2, { s: 0, l: 0 }); },
      grimorio() { x.save(); x.rotate(0.12); p("M-11 -20 H13 V8 H-11Z", mistura(cor2, "#3a1f14", 0.35)); p("M-8 5 H13 V9 H-9Z", OSSO, { s: 0, l: 1.4 }); bola(2, -7, 5.5, OURO, { l: 1.6 }); l("M-7 -19 V6", OURO, 2); x.restore(); }, orbe() { brilho(0, -20, 28, cor2, 0.85); bola(0, -20, 11, claro(cor2, 0.2)); l("M-5 -24 Q-2 -29 3 -28", "#ffffff", 2.4); },
      simbolo() { brilho(0, -20, 26, "#ffe08a", 0.8); l("M0 -6 V-12", OURO, 3); for (let i = 0; i < 8; i++) { x.save(); x.translate(0, -22); x.rotate(i * Math.PI / 4); p("M-2.600 -8 L0 -15 L2.600 -8Z", OURO, { s: 0, l: 1.3 }); x.restore(); } bola(0, -22, 7.5, "#ffe08a", { l: 1.9 }); }, adaga() { x.save(); x.rotate(0.35); lamina(3.6, 34); guarda(8); x.restore(); },
      tocha() { cabo(-24, 14); p("M-5 -28 H5 V-20 H-5Z", COURO2, { l: 1.8 }); fogo(-28); }, lanterna() { l("M0 0 V5 M-7 8 Q0 -2 7 8", LINHA, 2.4); brilho(0, 18, 26, "#ffd75e", 0.8); p("M-8 9 H8 V28 H-8Z", "#ffe9a0", { l: 2.2 }); l("M0 9 V28 M-8 9 H8 M-8 28 H8", "#5a5f69", 2.6); }, pocao() { p("M-3.500 -22 H3.500 V-12 Q12 -7 11 3 Q9 11 0 11 Q-9 11 -11 3 Q-12 -7 -3.500 -12Z", "#dff0f0"); p("M-10 -1 H10 Q9 9 0 9.500 Q-9 9 -10 -1Z", cor2, { s: 0, l: 0 }); p("M-4.500 -27 H4.500 V-21 H-4.500Z", MADEIRA, { l: 1.7 }); },
      lupa() { cabo(-10, 8, 4.4, COURO2); x.fillStyle = "rgba(190,230,240,.45)"; x.beginPath(); x.arc(0, -21, 10, 0, 7); x.fill(); l("M-11 -21 a11 11 0 1 0 22 0 a11 11 0 1 0 -22 0", LINHA, 6.4); l("M-11 -21 a11 11 0 1 0 22 0 a11 11 0 1 0 -22 0", OURO, 3); l("M-5 -25 q2 -3 5 -3", "#fff", 1.8); }, tela() { brilho(0, -12, 28, cor2, 0.6); p("M-14 -24 H15 V4 H-14Z", "#2b2d35"); x.fillStyle = mistura(cor2, "#0e1014", 0.45); x.fillRect(-10.500, -20.500, 22, 17); l("M-7 -16 H4 M-7 -12 H7 M-7 -8 H1", claro(cor2, 0.5), 2); },
      maleta() { l("M-5 8 Q0 1 5 8", LINHA, 3); p("M-15 8 H15 V28 H-15Z", b.classe === "medico" ? "#f6f4ee" : COURO); if (b.classe === "medico") l("M0 12.500 V23.500 M-5.500 18 H5.500", "#2f8f5b", 3.6); else l("M-15 16 H15", OURO, 2); }, pistola() { arma.pistola(); },
    };
    x.save(); x.translate(60 + mx, 106); if (["escudo", "escudo_redondo"].includes(b.outra)) { x.restore(); mao(-1); x.save(); x.translate(60 + mx, 106); outra[b.outra](); x.restore(); } else { outra[b.outra](); x.restore(); mao(-1); }
    if (b.arma === "alaude") { x.save(); x.translate(56, 108); x.rotate(-0.95); p("M-3.500 -52 H3.500 V-14 H-3.500Z", COURO2); p("M-5 -62 H5 L4 -50 H-4Z", MADEIRA, { l: 2 }); p("M0 -20 Q15 -14 16 2 Q15 17 0 18 Q-15 17 -16 2 Q-15 -14 0 -20Z", "#d39a53"); bola(0, -2, 5, "#3a2317", { s: 0, l: 1.4 }); l("M-1.500 -52 V10 M1.500 -52 V10", "#f7f2e6", 0.9); l("M-6 11 H6", COURO2, 3); x.restore(); esp = 1; bola(60 - mx + 1, 97, 5.8, luva || tom, { l: 2.2 }); }
    else { x.save(); x.translate(60 - mx, 106); x.rotate(["arco", "lanca", "cajado", "cristal", "bordao", "alaude"].includes(b.arma) ? -0.03 : -0.14); arma[b.arma](); x.restore(); mao(1); }

    // efeito da frente
    if (ef === "arcano") for (const [a, c, r] of [[14, 62, 7], [104, 40, 8], [22, 24, 5], [100, 132, 6], [10, 128, 5], [96, 12, 5]]) { brilho(a, c, r * 2.2, cor2, 0.6); estrela(a, c, r, claro(cor2, 0.45)); }
    if (ef === "gelo") { brilho(60, 136, 54, "#a9e2f5", 0.6); for (const [a, c, r] of [[14, 60, 7], [104, 44, 8], [20, 130, 6], [102, 128, 7], [24, 20, 5]]) { x.save(); x.translate(a, c); for (let i = 0; i < 3; i++) { x.rotate(Math.PI / 3); l(`M0 ${-r} V${r}`, LINHA, 4); } for (let i = 0; i < 3; i++) { x.rotate(Math.PI / 3); l(`M0 ${-r} V${r}`, "#dff6ff", 2.2); } x.restore(); } }
    if (ef === "folhas") for (const [a, c, g] of [[12, 58, 0.6], [106, 40, -0.7], [18, 126, 1.3], [104, 126, -1.2], [24, 22, 2.2], [96, 14, 0.4]]) { x.save(); x.translate(a, c); x.rotate(g); p("M0 7 Q-7 -1 0 -10 Q7 -1 0 7Z", "#7fb04f", { l: 1.6 }); l("M0 6 V-6", "#3f6f2c", 1.1); x.restore(); }
    if (ef === "notas") for (const [a, c, k] of [[12, 58, 1], [104, 36, 1.15], [100, 118, 0.9], [24, 18, 0.9]]) { x.save(); x.translate(a, c); x.scale(k, k); l("M-4 5 V-9 L6 -12 V2", LINHA, 5); l("M-4 5 V-9 L6 -12 V2", cor2, 2.2); for (const [i, j] of [[-6.500, 5.500], [3.500, 2.500]]) oval(i, j, 3.8, 3, cor2, { s: 0, l: 1.5 }); x.restore(); }
    x.restore();
  }

  // ---------- imagens prontas ----------
  const QUADROS = { inteiro: [-14, -16, 148, 184], rosto: [24, 12, 72, 72], cabeca: [10, -14, 100, 100], corpo: [8, 62, 104, 92] };
  // Criatura não tem a cabeça no lugar da cabeça do boneco: cada figura diz onde fica o rosto dela.
  const quadroDe = (b, quadro) => (b && b.criatura && quadro && quadro !== "inteiro" && Object.prototype.hasOwnProperty.call(FIGURAS, b.criatura) ? [...FIGURAS[b.criatura].rosto, FIGURAS[b.criatura].rosto[2]] : QUADROS[quadro || "inteiro"]);
  const guardadas = new Map();
  /* Figura em um canvas, guardada para não redesenhar a cada quadro. `lado` é a altura em pixels. */
  // Pinta a miniatura num canvas que já existe, enquadrada pela altura dele.
  function pintar(c, b, op = {}) {
    const q = quadroDe(b, op.quadro), x = c.getContext("2d"), e = c.height / q[3];
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); x.setTransform(e, 0, 0, e, -q[0] * e, -q[1] * e); desenhar(x, limpar(b) || padrao("guerreiro"), { base: op.base });
  }
  function imagem(b, lado, op = {}) {
    const q = quadroDe(b, op.quadro), h = [64, 128, 256, 512].find((n) => n >= lado) || 512, k = JSON.stringify([b, h, op.quadro, op.base]);
    let c = guardadas.get(k);
    if (c) { guardadas.delete(k); guardadas.set(k, c); return c; }
    c = document.createElement("canvas"); c.height = h; c.width = Math.round(h * q[2] / q[3]); pintar(c, b, op);
    guardadas.set(k, c); let area = 0; for (const g of guardadas.values()) area += g.width * g.height;
    for (const [v, g] of guardadas) { if (area <= 12e6 || g === c) break; area -= g.width * g.height; g.width = g.height = 0; guardadas.delete(v); } // o iPhone tem pouca memória para canvas
    return c;
  }
  const Modulo = { FIGURAS, PECAS, CORES, CLASSES, GRUPOS, QUADROS, classesDe, nomeDaClasse, padrao, vestir, mudarEspecie, limpar, sortear, itens, desenhar, pintar, imagem };
  if (typeof module !== "undefined" && module.exports) module.exports = Modulo; else raiz.Boneco = Modulo;
})(typeof window !== "undefined" ? window : globalThis);
