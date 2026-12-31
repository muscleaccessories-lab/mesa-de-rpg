/*
 * Catálogo de sistemas de RPG da mesa. Script clássico: window.Sistemas no navegador, module.exports no Node.
 * Dados de docs/pesquisa/sistemas.json. As fórmulas usam a notação descrita em js/dados.js.
 *
 * lista            sistemas em JSON puro (podem ir pela rede)
 * obter(id)        um sistema, ou null
 * ler(sistema, rolagem, resultado, vars)   { rotulo, nivel, detalhe }
 * modificador(sistema, valor, atributo)    valor do atributo convertido em modificador, conforme o jogo
 *
 * Variáveis com foraDaFormula: true não entram na conta, só na leitura (CD, alvo, limiar).
 */
(function (raiz) {
  'use strict';

  const tem = function (obj, chave) { return Object.prototype.hasOwnProperty.call(obj, chave); };
  const LEITORES = {};
  const lista = [];

  // ---------- Montagem compacta dos dados ----------

  function linhas(texto, montar) {
    return texto ? texto.split(';').map(function (l) { return montar(l.trim().split('|')); }) : [];
  }
  const num = function (t, padrao) { return t === undefined || t === '' ? padrao : Number(t); };

  // atributos "id|nome|min|max|padrao", pericias "id|nome|atributo|padrao",
  // recursos "id|nome|tipo|max|padrao|min", outros "id|nome|tipo"
  function ficha(atributos, pericias, recursos, outros, mod) {
    return {
      atributos: linhas(atributos, function (c) { return { id: c[0], nome: c[1], min: num(c[2], 0), max: num(c[3], 99), padrao: num(c[4], 0) }; }),
      pericias: linhas(pericias, function (c) { return { id: c[0], nome: c[1], atributo: c[2] || null, padrao: num(c[3], 0) }; }),
      recursos: linhas(recursos, function (c) {
        const r = { id: c[0], nome: c[1], tipo: c[2], max: num(c[3], 10), padrao: num(c[4], 0) };
        if (c[5] !== undefined) r.min = Number(c[5]);
        return r;
      }),
      outros: linhas(outros, function (c) { return { id: c[0], nome: c[1], tipo: c[2] || 'texto' }; }),
      modDeAtributo: mod || null
    };
  }

  // Variável: [id, nome, padrao, min, max, origem, opcoes]
  function rolagem(id, nome, formula, leitura, vars, leitor) {
    return {
      leitor: leitor,
      dado: {
        id: id, nome: nome, formula: formula,
        vars: (vars || []).map(function (v) {
          const x = { id: v[0], nome: v[1], padrao: v[2], min: v[3], max: v[4], origem: v[5] || null };
          if (v[6]) x.opcoes = v[6];
          if (formula.indexOf('{' + v[0] + '}') < 0) x.foraDaFormula = true;
          return x;
        }),
        leitura: leitura
      }
    };
  }

  function sistema(def) {
    const leitores = {};
    def.rolagens = def.rolagens.map(function (r) { leitores[r.dado.id] = r.leitor; return r.dado; });
    LEITORES[def.id] = leitores;
    lista.push({
      id: def.id, nome: def.nome, familia: def.familia, licenca: def.licenca, credito: def.credito || null, fonte: def.fonte,
      dados: def.dados.split(' '), especiais: def.especiais || null, rolagens: def.rolagens, ficha: def.ficha,
      iniciativa: def.iniciativa, somaPericia: !!def.somaPericia, condicoes: def.condicoes ? def.condicoes.split(';') : [],
      turnos: def.turnos, observacoes: def.observacoes
    });
  }

  const mod = function (min, max, origem, nome) { return ['mod', nome || 'Modificador', 0, min, max, origem === undefined ? 'atributo' : origem]; };
  const cd = function (nome, max, padrao, min) { return ['cd', nome, padrao === undefined ? null : padrao, min === undefined ? 0 : min, max, null]; };
  const alvo = function (nome, max, origem) { return ['alvo', nome, null, 0, max, origem]; };
  const qtd = function (padrao, max) { return ['n', 'Quantidade de dados', padrao, 1, max || 20, null]; };
  const faces = function (padrao, opcoes) {
    const o = opcoes || [4, 6, 8, 10, 12];
    return ['lados', 'Tipo de dado', padrao, o[0], o[o.length - 1], null, o];
  };

  // ---------- Peças de leitura ----------

  const L = function (rotulo, nivel, detalhe) { return { rotulo: rotulo, nivel: nivel, detalhe: detalhe || '' }; };
  const plural = function (n, um, varios) { return n + ' ' + (Math.abs(n) === 1 ? um : varios); };
  const sinal = function (n) { return (n >= 0 ? '+' : '') + n; };

  const grupo = function (res, papel) { return res.grupos.find(function (g) { return g.papel === papel; }); };
  const facesDe = function (g) { return g ? g.dados.filter(function (f) { return !f.extra; }).map(function (f) { return Number(f.v); }) : []; };
  const todasFaces = function (res) { return [].concat.apply([], res.grupos.map(facesDe)); };
  const quantos = function (vs, teste) { return vs.filter(teste).length; };
  const igual = function (n) { return function (v) { return v === n; }; };

  // Face natural do dado que valeu.
  function natural(res, lados) {
    const g = res.grupos.find(function (x) { return x.lados === lados && !x.descartado; });
    const f = g && g.dados.find(function (x) { return x.mantido && !x.extra; });
    return f ? Number(f.v) : null;
  }
  const avisoNatural = function (n) { return n === 20 ? '20 natural. ' : n === 1 ? '1 natural. ' : ''; };

  const neutro = function (nome) { return function (res) { return L(nome + ': ' + res.total, 'neutro'); }; };
  const dano = function (res) { return L(Math.max(0, res.total) + ' de dano', 'neutro'); };

  function porMargem(total, meta, nome) {
    const m = total - meta;
    return total >= meta
      ? L('Sucesso', 'sucesso', 'Passou da ' + nome + ' ' + meta + ' por ' + m + '.')
      : L('Falha', 'falha', 'Faltaram ' + -m + ' para a ' + nome + ' ' + meta + '.');
  }

  function d20Simples(nome) {
    return function (res, v) {
      const aviso = avisoNatural(natural(res, 20));
      if (v.cd === null) return L('Total ' + res.total, 'neutro', aviso + 'Informe a ' + nome + ' para saber se passou.');
      const r = porMargem(res.total, v.cd, nome);
      r.detalhe = aviso + r.detalhe;
      return r;
    };
  }

  // Ataque com d20: 20 natural acerta com crítico, 1 natural erra.
  function d20Ataque(nome, textoCritico, textoErro) {
    return function (res, v) {
      const n = natural(res, 20);
      if (n === 20) return L('Acerto crítico', 'critico', '20 natural. ' + textoCritico);
      if (n === 1) return L('Erro automático', 'desastre', '1 natural. ' + textoErro);
      if (v.cd === null) return L('Total ' + res.total, 'neutro', 'Informe a ' + nome + ' do alvo.');
      return res.total >= v.cd ? L('Acertou', 'sucesso', 'Alcançou a ' + nome + ' ' + v.cd + '.') : L('Errou', 'falha', 'Não alcançou a ' + nome + ' ' + v.cd + '.');
    };
  }

  // ---------- 1. D&D 5e ----------

  const seisAtributos = function (min, max, padrao) {
    return ['for|Força', 'des|Destreza', 'con|Constituição', 'int|Inteligência', 'sab|Sabedoria', 'car|Carisma']
      .map(function (a) { return a + '|' + min + '|' + max + '|' + padrao; }).join(';');
  };

  const mod5e = mod(-10, 20);
  const testeDnd = d20Simples('CD');
  const ataqueDnd = d20Ataque('CA', 'Role os dados de dano duas vezes.', 'O ataque erra.');
  sistema({
    id: 'dnd5e', nome: 'Dungeons & Dragons 5ª edição (SRD 5.2.1)', familia: 'd20', licenca: 'CC-BY-4.0',
    credito: 'This work includes material from the System Reference Document 5.2.1 ("SRD 5.2.1") by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.',
    fonte: 'https://dndbeyond.com/srd', dados: 'd4 d6 d8 d10 d12 d20 d100',
    rolagens: [
      rolagem('teste', 'Teste ou salvaguarda', '1d20+{mod}', 'Igual ou maior que a CD passa.', [mod5e, cd('CD', 40)], testeDnd),
      rolagem('vantagem', 'Teste com vantagem', '2d20kh1+{mod}', 'Vale o maior d20.', [mod5e, cd('CD', 40)], testeDnd),
      rolagem('desvantagem', 'Teste com desvantagem', '2d20kl1+{mod}', 'Vale o menor d20.', [mod5e, cd('CD', 40)], testeDnd),
      rolagem('ataque', 'Ataque', '1d20+{mod}', '20 natural é crítico, 1 natural erra.', [mod5e, cd('CA', 40)], ataqueDnd),
      rolagem('ataque_vantagem', 'Ataque com vantagem', '2d20kh1+{mod}', 'Vale o maior d20.', [mod5e, cd('CA', 40)], ataqueDnd),
      rolagem('ataque_desvantagem', 'Ataque com desvantagem', '2d20kl1+{mod}', 'Vale o menor d20.', [mod5e, cd('CA', 40)], ataqueDnd),
      rolagem('dano', 'Dano', '{n}d{lados}+{mod}', 'O dado varia pela arma ou magia.', [qtd(1), faces(8), mod5e], dano),
      rolagem('dano_critico', 'Dano crítico', '({n}*2)d{lados}+{mod}', 'Os dados de dano rolam em dobro.', [qtd(1), faces(8), mod5e], dano),
      rolagem('iniciativa', 'Iniciativa', '1d20+{mod}', 'Teste de Destreza, o maior age primeiro.', [mod5e], neutro('Iniciativa')),
      rolagem('morte', 'Salvaguarda contra morte', '1d20', '10 ou mais é sucesso; três de um lado decidem.', [], function (res) {
        const n = natural(res, 20);
        if (n === 20) return L('De volta à luta', 'critico', '20 natural. Recupera 1 ponto de vida.');
        if (n === 1) return L('Duas falhas', 'desastre', '1 natural. Marque duas falhas.');
        return n >= 10 ? L('Sucesso', 'sucesso', 'Marque um sucesso. Três estabilizam.') : L('Falha', 'falha', 'Marque uma falha. Três matam.');
      }),
      rolagem('atributo', 'Gerar atributo', '4d6kh3', 'Soma dos três maiores.', [], neutro('Atributo'))
    ],
    ficha: ficha(seisAtributos(1, 30, 10),
      'atletismo|Atletismo|for;acrobacia|Acrobacia|des;prestidigitacao|Prestidigitação|des;furtividade|Furtividade|des;arcanismo|Arcanismo|int;historia|História|int;investigacao|Investigação|int;natureza|Natureza|int;religiao|Religião|int;lidar_animais|Lidar com Animais|sab;intuicao|Intuição|sab;medicina|Medicina|sab;percepcao|Percepção|sab;sobrevivencia|Sobrevivência|sab;enganacao|Enganação|car;intimidacao|Intimidação|car;atuacao|Atuação|car;persuasao|Persuasão|car',
      'pv|Pontos de vida|barra|10|10;pv_temp|Pontos de vida temporários|contador|100|0;dados_vida|Dados de vida|contador|20|1;espacos_magia|Espaços de magia|caixas|9|0;inspiracao|Inspiração heroica|caixas|1|0;morte_sucessos|Morte: sucessos|caixas|3|0;morte_falhas|Morte: falhas|caixas|3|0;exaustao|Exaustão|contador|6|0',
      'ca|Classe de armadura|numero;proficiencia|Bônus de proficiência|numero;deslocamento|Deslocamento;classe|Classe e nível;especie|Espécie e antecedente;talentos|Talentos', 'd20'),
    iniciativa: { tipo: 'rolagem', rolagem: 'iniciativa', formula: '1d20+{mod}', ordem: 'maior' },
    condicoes: 'Cego;Enfeitiçado;Surdo;Exaustão;Amedrontado;Agarrado;Incapacitado;Invisível;Paralisado;Petrificado;Envenenado;Caído;Contido;Atordoado;Inconsciente',
    turnos: 'Ordem decrescente de iniciativa. No turno: movimento, uma ação, uma ação bônus se algo conceder e uma reação até o próximo turno.',
    observacoes: 'CD de referência: 5 muito fácil, 10 fácil, 15 média, 20 difícil, 25 muito difícil, 30 quase impossível. Vantagem e desvantagem juntas se anulam. Os 20 e 1 naturais só decidem sozinhos em ataques e na salvaguarda contra morte.'
  });

  // ---------- 2. Pathfinder 2e ----------

  const GRAUS = [['Falha crítica', 'desastre'], ['Falha', 'falha'], ['Sucesso', 'sucesso'], ['Sucesso crítico', 'critico']];
  function quatroGraus(res, v) {
    const n = natural(res, 20);
    if (v.cd === null) return L('Total ' + res.total, 'neutro', avisoNatural(n) + 'Informe a CD para saber o grau.');
    const m = res.total - v.cd;
    let g = m >= 10 ? 3 : m >= 0 ? 2 : m > -10 ? 1 : 0;
    if (n === 20) g = Math.min(3, g + 1);
    if (n === 1) g = Math.max(0, g - 1);
    const passo = n === 20 ? '20 natural sobe um grau. ' : n === 1 ? '1 natural desce um grau. ' : '';
    return L(GRAUS[g][0], GRAUS[g][1], passo + 'Diferença para a CD ' + v.cd + ': ' + sinal(m) + '.');
  }
  const modPf = mod(-10, 50);
  sistema({
    id: 'pf2e', nome: 'Pathfinder 2ª edição (Remaster)', familia: 'd20', licenca: 'ORC',
    credito: 'This product is licensed under the ORC License to be held in the Library of Congress and available online at various locations including paizo.com/orclicense, azoralaw.com/orclicense, and others. All warranties are disclaimed as set forth therein. Attribution: Pathfinder Player Core © 2023 Paizo Inc., Designed by Logan Bonner, Jason Bulmahn, Stephen Radney-MacFarland, and Mark Seifter. Authors: Alexander Augunas, Kate Baker, Logan Bonner, Jason Bulmahn, Carlos Cabrera, Calder CaDavid, James Case, Eleanor Ferron, Steven Hammond, Joan Hong, Vanessa Hoskins, James Jacobs, Jenny Jarzabski, Erik Keith, Dustin Knight, Lyz Liddell, Luis Loza, Patchen Mortimer, Dennis Muldoon, Stephen Radney-MacFarland, Mikhail Rekun, David N. Ross, Michael Sayre, Mark Seifter, Kendra Leigh Speedling, Mark Thompson, Clark Valentine, Andrew White, Landon Winkler, and Linda Zayas-Palmer.',
    fonte: 'https://2e.aonprd.com/Rules.aspx?ID=2263', dados: 'd4 d6 d8 d10 d12 d20',
    rolagens: [
      rolagem('teste', 'Teste, ataque ou salvaguarda', '1d20+{mod}', 'Quatro graus: 10 acima da CD é crítico, 10 abaixo é falha crítica.', [modPf, cd('CD', 60)], quatroGraus),
      rolagem('teste_simples', 'Teste simples', '1d20', 'Sem modificadores, contra uma CD fixa.', [cd('CD', 30)], quatroGraus),
      rolagem('dano', 'Dano', '{n}d{lados}+{mod}', 'O dado varia pela arma ou magia.', [qtd(1), faces(8), modPf], dano),
      rolagem('dano_critico', 'Dano crítico', '({n}d{lados}+{mod})*2', 'O crítico dobra o dano inteiro.', [qtd(1), faces(8), modPf], dano),
      rolagem('iniciativa', 'Iniciativa', '1d20+{mod}', 'Em geral Percepção, o maior age primeiro.', [modPf], neutro('Iniciativa'))
    ],
    ficha: ficha(seisAtributos(-5, 7, 0),
      'acrobacia|Acrobacia|des;arcanismo|Arcanismo|int;atletismo|Atletismo|for;furtividade|Furtividade|des;medicina|Medicina|sab;diplomacia|Diplomacia|car;percepcao|Percepção|sab',
      'pv|Pontos de vida|barra|15|15;pontos_heroi|Pontos de herói|contador|3|1;morrendo|Morrendo|contador|4|0;ferido|Ferido|contador|4|0;espacos_magia|Espaços de magia|caixas|10|0',
      'ca|Classe de armadura|numero;nivel|Nível|numero;ancestralidade|Ancestralidade, herança e antecedente;classe|Classe;talentos|Talentos'),
    iniciativa: { tipo: 'rolagem', rolagem: 'iniciativa', formula: '1d20+{mod}', ordem: 'maior' },
    condicoes: 'Morrendo;Ferido;Inconsciente;Desprevenido;Amedrontado (valor);Enjoado (valor);Atordoado (valor);Lento (valor);Caído;Agarrado;Contido;Cego;Oculto;Escondido;Paralisado;Fatigado',
    turnos: 'Cada turno tem 3 ações e 1 reação. Atividades custam 1, 2 ou 3 ações. Ataques seguidos no turno sofrem -5 e depois -10 (armas ágeis: -4 e -8).',
    observacoes: 'Proficiência: destreinado 0, treinado nível+2, especialista nível+4, mestre nível+6, lendário nível+8. Não confirmado: a lista de condições e a lista de perícias são parciais.'
  });

  // ---------- 3. Tormenta20 ----------

  function testeT20(res, v) {
    const n = natural(res, 20);
    if (n === 20) return L('Sucesso automático', 'sucesso', '20 natural sempre passa.');
    if (n === 1) return L('Falha automática', 'falha', '1 natural sempre falha.');
    if (v.cd === null) return L('Total ' + res.total, 'neutro', 'Informe a CD para saber se passou.');
    return porMargem(res.total, v.cd, 'CD');
  }
  function ataqueT20(res, v) {
    const n = natural(res, 20);
    const ameaca = n >= v.margem;
    if (n === 1) return L('Erro automático', 'desastre', '1 natural. O ataque erra.');
    if (v.cd === null && n !== 20) return L('Total ' + res.total, 'neutro', (ameaca ? 'O d20 caiu na margem de ameaça: se acertar, é crítico. ' : '') + 'Informe a Defesa do alvo.');
    if (n !== 20 && res.total < v.cd) return L('Errou', 'falha', 'Não alcançou a Defesa ' + v.cd + '.');
    return ameaca ? L('Acerto crítico', 'critico', n + ' natural na margem de ameaça. Multiplique os dados de dano da arma.') : L('Acertou', 'sucesso', 'Alcançou a Defesa ' + v.cd + '.');
  }
  const modT20 = mod(-10, 50);
  sistema({
    id: 'tormenta20', nome: 'Tormenta20', familia: 'd20', licenca: 'fechada (Jambô Editora; resumo gratuito autorizado)',
    fonte: 'https://jamboeditora.com.br/wp-content/uploads/2023/06/Tormenta20-Resumo-de-Regras.pdf', dados: 'd4 d6 d8 d10 d12 d20',
    rolagens: [
      rolagem('atributo', 'Teste de atributo', '1d20+{mod}', 'Soma o valor do atributo contra a CD.', [modT20, cd('CD', 60)], testeT20),
      rolagem('pericia', 'Teste de perícia', '1d20+{mod}', 'Modificador = metade do nível + atributo + treinamento + outros.', [mod(-10, 50, 'pericia'), cd('CD', 60)], testeT20),
      rolagem('ataque', 'Ataque', '1d20+{mod}', 'Contra a Defesa. Crítico se o d20 cair na margem de ameaça e acertar.', [mod(-10, 50, 'pericia'), cd('Defesa', 60), ['margem', 'Margem de ameaça (menor número)', 20, 10, 20, null]], ataqueT20),
      rolagem('dano', 'Dano', '{n}d{lados}+{mod}', 'O dado varia pela arma ou magia.', [qtd(1), faces(8), modT20], dano),
      rolagem('dano_critico', 'Dano crítico', '({n}*{mult})d{lados}+{mod}', 'Só os dados são multiplicados.', [qtd(1, 15), ['mult', 'Multiplicador de crítico', 2, 2, 6, null], faces(8), modT20], dano),
      rolagem('iniciativa', 'Iniciativa', '1d20+{mod}', 'Perícia Iniciativa, ordem decrescente.', [mod(-10, 50, 'pericia')], neutro('Iniciativa'))
    ],
    ficha: ficha(seisAtributos(-5, 10, 0),
      'acrobacia|Acrobacia|des;adestramento|Adestramento|car;atletismo|Atletismo|for;atuacao|Atuação|car;cavalgar|Cavalgar|des;conhecimento|Conhecimento|int;cura|Cura|sab;diplomacia|Diplomacia|car;enganacao|Enganação|car;fortitude|Fortitude|con;furtividade|Furtividade|des;guerra|Guerra|int;iniciativa|Iniciativa|des;intimidacao|Intimidação|car;intuicao|Intuição|sab;investigacao|Investigação|int;jogatina|Jogatina|car;ladinagem|Ladinagem|des;luta|Luta|for;misticismo|Misticismo|int;nobreza|Nobreza|int;oficio|Ofício|int;percepcao|Percepção|sab;pilotagem|Pilotagem|des;pontaria|Pontaria|des;reflexos|Reflexos|des;religiao|Religião|sab;sobrevivencia|Sobrevivência|sab;vontade|Vontade|sab',
      'pv|Pontos de vida|barra|20|20;pm|Pontos de mana|barra|5|5',
      'defesa|Defesa|numero;nivel|Nível|numero;raca|Raça;origem|Origem;classe|Classe;poderes|Poderes'),
    iniciativa: { tipo: 'rolagem', rolagem: 'iniciativa', formula: '1d20+{mod}', ordem: 'maior' },
    condicoes: 'Abalado;Agarrado;Alquebrado;Apavorado;Atordoado;Caído;Cego;Confuso;Debilitado;Desprevenido;Doente;Em chamas;Enfeitiçado;Enjoado;Enredado;Envenenado;Esmorecido;Exausto;Fascinado;Fatigado;Fraco;Frustrado;Imóvel;Inconsciente;Indefeso;Lento;Ofuscado;Paralisado;Pasmo;Petrificado;Sangrando;Surdo;Surpreendido;Vulnerável',
    turnos: 'Ordem decrescente de iniciativa. No turno: uma ação padrão e uma de movimento, ou uma completa, mais ações livres e reações.',
    observacoes: 'Defesa = 10 + Destreza + armadura + escudo. Na perícia, anote só treino e outros bônus: ao tocar nela, a mesa soma o atributo e metade do nível. Com 0 PV ou menos: inconsciente e sangrando, teste de Constituição CD 15 por turno. Não confirmado: bônus de treinamento em níveis altos e condições depois de Fatigado.'
  });

  // ---------- 4. Old Dragon 2 ----------

  const ajuste = ['ajuste', 'Ajuste de dificuldade', 0, -5, 5, null, [-5, -2, 0, 2, 5]];
  function abaixoOd(res, v) {
    const n = natural(res, 20);
    if (n === 1) return L('Sucesso automático', 'sucesso', '1 natural sempre passa.');
    if (n === 20) return L('Falha automática', 'falha', '20 natural sempre falha.');
    if (v.alvo === null) return L('Tirou ' + n, 'neutro', 'Passa quem tem valor ' + n + ' ou mais.');
    const meta = v.alvo + v.ajuste;
    return n <= meta ? L('Sucesso', 'sucesso', n + ' é igual ou menor que ' + meta + '.') : L('Falha', 'falha', n + ' passou de ' + meta + '.');
  }
  sistema({
    id: 'olddragon2', nome: 'Old Dragon 2ª edição', familia: 'd20 (OSR, rolar abaixo)', licenca: 'CC-BY-SA-4.0',
    credito: 'Old Dragon 2ª Edição © 2023 da Old Dragon Editora está licenciado sob CC BY-SA 4.0 e é uma criação de Antonio Sá Neto, Dan Ramos e Fabiano Neme baseado nos originais de Gary Gygax e Dave Arneson. Para ver uma cópia desta licença, visite http://creativecommons.org/licenses/by-sa/4.0/. SRD de Antonio Sá Neto e Rafael Beltrame (https://olddragon.com.br/livros/srd). As regras foram resumidas e adaptadas para esta mesa; o resumo segue a mesma licença.',
    fonte: 'https://olddragon.com.br/livros/srd/capitulos/atributos', dados: 'd4 d6 d8 d10 d12 d20',
    rolagens: [
      rolagem('atributo', 'Teste de atributo', '1d20', 'Igual ou abaixo do atributo ajustado passa.', [alvo('Valor do atributo', 20, 'atributo'), ajuste], abaixoOd),
      rolagem('protecao', 'Jogada de proteção', '1d20', 'Igual ou abaixo da JP passa. 1 sempre passa, 20 sempre falha.', [alvo('Valor da JPD, JPC ou JPS', 20, null), ajuste], abaixoOd),
      rolagem('ataque', 'Ataque', '1d20+{mod}', 'BA mais Força (perto) ou Destreza (longe) contra a CA.', [mod(-10, 30), cd('CA', 40)], d20Ataque('CA', 'O dano da arma dobra.', 'O mestre define uma consequência ruim.')),
      rolagem('dano', 'Dano', '{n}d{lados}+{mod}', 'O dado varia pela arma.', [qtd(1), faces(8), mod(-10, 30)], dano),
      rolagem('dano_critico', 'Dano crítico', '({n}d{lados})*2+{mod}', 'O dano da arma dobra e o modificador entra depois.', [qtd(1), faces(8), mod(-10, 30)], dano),
      rolagem('iniciativa', 'Iniciativa', '1d20', 'Igual ou abaixo do maior entre Destreza e Sabedoria age antes dos monstros.', [alvo('Maior entre Destreza e Sabedoria', 20, 'atributo')], function (res, v) {
        if (v.alvo === null) return L('Tirou ' + res.total, 'neutro', 'Compare com o maior entre Destreza e Sabedoria.');
        return res.total <= v.alvo ? L('Age antes dos monstros', 'sucesso', res.total + ' contra ' + v.alvo + '.') : L('Age depois dos monstros', 'falha', res.total + ' contra ' + v.alvo + '.');
      }),
      rolagem('gerar_classico', 'Gerar atributo (clássico)', '3d6', 'Role seis vezes.', [], neutro('Atributo')),
      rolagem('gerar_heroico', 'Gerar atributo (heroico)', '4d6kh3', 'Descarta o menor.', [], neutro('Atributo'))
    ],
    ficha: ficha(seisAtributos(2, 20, 10), '',
      'pv|Pontos de vida|barra|8|8;magias_dia|Magias por dia|caixas|9|0',
      'ca|Classe de armadura|numero;ba|Base de ataque|numero;jpd|JPD|numero;jpc|JPC|numero;jps|JPS|numero;raca|Raça;classe|Classe'),
    iniciativa: { tipo: 'rolagem', rolagem: 'iniciativa', formula: '1d20', ordem: 'maior', grupos: true, nota: 'Quem passa no teste age antes dos monstros; quem falha age depois.' },
    condicoes: 'Caído;Desacordado;Morrendo',
    turnos: 'Agem primeiro os jogadores que passaram na iniciativa, depois os monstros, depois quem falhou. Rodada de 10 segundos: movimento e ataque, ou dois movimentos.',
    observacoes: 'Ajustes: muito fácil +5, fácil +2, difícil -2, muito difícil -5. Com 0 PV: teste da maior entre JPC e JPS no fim da rodada; quem falha morre. O modificador de atributo segue tabela própria (use Sistemas.modificador). Não confirmado: lista completa de condições.'
  });

  // ---------- 5. Chamado de Cthulhu 7e ----------

  // As perícias de Chamado de Cthulhu com o valor de quem nunca treinou. Esquivar (DES / 2) e Língua nativa (EDU) saem dos atributos.
  const PERICIAS_COC = ('antropologia|Antropologia|1;arcos|Arcos e bestas|15;pistolas|Armas de fogo: pistolas|20;rifles|Armas de fogo: rifles e espingardas|25;submetralhadoras|Armas de fogo: submetralhadoras|15;metralhadoras|Armas de fogo: metralhadoras|10;pesadas|Armas de fogo: pesadas|10;lanca_chamas|Armas de fogo: lança-chamas|10;' +
    'arqueologia|Arqueologia|1;arremessar|Arremessar|20;arte|Arte e ofício|5;arte2|Arte e ofício (segunda)|5;artilharia|Artilharia|1;avaliacao|Avaliação|5;cavalgar|Cavalgar|5;charme|Charme|15;chaveiro|Chaveiro|1;ciencia|Ciência|1;ciencia2|Ciência (segunda)|1;' +
    'eletrica|Consertos elétricos|10;mecanica|Consertos mecânicos|10;conhecimento|Conhecimento (incomum)|1;contabilidade|Contabilidade|5;demolicoes|Demolições|1;direito|Direito|5;dirigir|Dirigir automóveis|20;disfarce|Disfarce|5;eletronica|Eletrônica (época atual)|1;encontrar|Encontrar|25;escalar|Escalar|20;escutar|Escutar|20;esquivar|Esquivar|25;' +
    'furtividade|Furtividade|20;hipnose|Hipnose|1;historia|História|5;intimidacao|Intimidação|15;labia|Lábia|5;leitura_labial|Leitura labial|1;lingua_nativa|Língua nativa|50;lingua|Outra língua|1;lingua2|Outra língua (segunda)|1;' +
    'briga|Lutar: briga|25;espadas|Lutar: espadas|20;machados|Lutar: machados|15;lancas|Lutar: lanças|20;chicotes|Lutar: chicotes|5;garrote|Lutar: garrote|15;manguais|Lutar: manguais|10;motosserra|Lutar: motosserra|10;medicina|Medicina|1;mergulho|Mergulho|1;mundo_natural|Mundo natural|10;mythos|Mythos de Cthulhu|0;' +
    'natacao|Natação|20;navegacao|Navegação|10;credito|Nível de crédito|0;ocultismo|Ocultismo|5;maquinario|Operar maquinário pesado|1;persuasao|Persuasão|10;pilotar|Pilotar|1;prestidigitacao|Prestidigitação|10;primeiros_socorros|Primeiros Socorros|30;psicanalise|Psicanálise|1;psicologia|Psicologia|10;' +
    'rastrear|Rastrear|10;saltar|Saltar|20;sobrevivencia|Sobrevivência|10;treinar_animais|Treinar animais|5;biblioteca|Usar Bibliotecas|20;computadores|Usar computadores (época atual)|5').replace(/\|(\d+)(;|$)/g, '||$1$2');

  function cthulhu(res, v) {
    const r = res.total;
    if (v.alvo === null) {
      if (r === 1) return L('Sucesso crítico', 'critico', '01 no dado.');
      if (r === 100) return L('Desastre', 'desastre', '100 no dado.');
      return L('Tirou ' + r, 'neutro', 'Informe o valor da perícia para saber o nível.');
    }
    const meio = Math.floor(v.alvo / 2);
    const quinto = Math.floor(v.alvo / 5);
    const faixas = 'Regular até ' + v.alvo + ', difícil até ' + meio + ', extremo até ' + quinto + '.';
    if (r === 1) return L('Sucesso crítico', 'critico', '01 no dado. ' + faixas);
    const preciso = [0, v.alvo, meio, quinto][v.dificuldade || 1]; // o desastre olha o número que o teste pede, já com a dificuldade
    if (r === 100 || (preciso < 50 && r >= 96)) return L('Desastre', 'desastre', faixas);
    if (r > v.alvo) return L('Falha', 'falha', faixas);
    const nivel = r <= quinto ? 3 : r <= meio ? 2 : 1;
    const nome = ['', 'regular', 'difícil', 'extremo'][nivel];
    const pedido = v.dificuldade || 1;
    if (nivel < pedido) return L('Falha', 'falha', 'Sucesso ' + nome + ' não basta para um teste ' + (pedido === 3 ? 'extremo' : 'difícil') + '. ' + faixas);
    return L('Sucesso ' + nome, 'sucesso', faixas);
  }
  // O que acontece no acesso de loucura, de 1 a 10.
  const LOUCURA = [
    ['Apagão', 'Não lembra nada do que aconteceu desde o último lugar seguro.'],
    ['O corpo desliga', 'Fica cego, surdo ou sem mover um braço ou uma perna, sem causa física.'],
    ['Fúria', 'Ataca o que estiver por perto, amigo ou inimigo.'],
    ['Paranoia', 'Todos estão contra ele. Ninguém é quem diz ser.'],
    ['Rosto trocado', 'Confunde alguém da cena com uma pessoa importante da vida dele.'],
    ['Desmaio', 'Cai e não reage.'],
    ['Fuga em pânico', 'Só pensa em sumir dali. Usa o que houver para escapar e deixa os outros para trás.'],
    ['Descontrole', 'Ri, chora ou grita sem conseguir parar.'],
    ['Fobia nova', 'Ganha um medo ligado à cena, como escuro, água, ratos ou espelhos. Anote na ficha.'],
    ['Mania nova', 'Ganha uma obsessão ligada à cena, como contar, lavar, guardar ou rezar. Anote na ficha.']
  ];
  function loucura(res) {
    const q = LOUCURA[res.partes[0].total - 1], n = res.partes[1].total;
    return L(q[0], 'falha', q[1] + ' Dura ' + plural(n, 'rodada', 'rodadas') + '.');
  }
  function melhoria(res, v) {
    const r = res.partes[0].total, n = res.partes[1].total;
    if (v.alvo === null) return L('Tirou ' + r, 'neutro', 'Se passou do valor atual, some ' + n + '.');
    return r > v.alvo || r > 95 ? L('Melhorou: some ' + n, 'sucesso', 'Tirou ' + r + (r > v.alvo ? ', acima de ' + v.alvo : ', e acima de 95 sempre melhora') + '. O novo valor é ' + (v.alvo + n) + '.') : L('Continua igual', 'falha', 'Tirou ' + r + ', que não passa de ' + v.alvo + '.');
  }
  // EDU e Sorte só melhoram se o dado passar do valor, e param em 99.
  function melhoriaTeto(res, v) {
    const r = res.partes[0].total, n = res.partes[1].total;
    if (v.alvo === null) return L('Tirou ' + r, 'neutro', 'Se passou do valor atual, some ' + n + ', até 99.');
    return r > v.alvo && v.alvo < 99 ? L('Melhorou: vai a ' + Math.min(99, v.alvo + n), 'sucesso', 'Tirou ' + r + ', acima de ' + v.alvo + '. Soma ' + n + ', até o máximo de 99.') : L('Continua igual', 'falha', 'Tirou ' + r + ', que não passa de ' + v.alvo + '.');
  }
  const alvoCoc = alvo('Valor da perícia ou característica', 999, 'pericia');
  const pedidoCoc = ['dificuldade', 'Dificuldade (1 regular, 2 difícil, 3 extremo)', 1, 1, 3, null];
  const dezenasCoc = ['dados', 'Dados extras de dezena', 1, 1, 2, null];
  sistema({
    id: 'coc7e', nome: 'Chamado de Cthulhu 7ª edição', familia: 'percentual (d100 rolar abaixo)', licenca: 'fechada (Chaosium): aqui só a mecânica, com texto próprio',
    credito: 'Chamado de Cthulhu é marca da Chaosium Inc. Esta mesa não é oficial: usa só a mecânica, resumida com palavras próprias, e criaturas de contos antigos, do folclore e da natureza. Para jogar com tudo, tenha o livro.',
    fonte: 'https://cocwiki.chaosium.com/rules/game-system.html', dados: 'd4 d6 d8 d10 d20 d100',
    rolagens: [
      rolagem('teste', 'Teste de perícia ou característica', '1d100', 'Igual ou abaixo passa; metade é difícil, um quinto é extremo.', [alvoCoc, pedidoCoc], cthulhu),
      rolagem('bonus', 'Teste com dado de bônus', '1d100b{dados}', 'Rola dezenas extras e fica com o menor resultado.', [dezenasCoc, alvoCoc, pedidoCoc], cthulhu),
      rolagem('penalidade', 'Teste com dado de penalidade', '1d100p{dados}', 'Rola dezenas extras e fica com o maior resultado.', [dezenasCoc, alvoCoc, pedidoCoc], cthulhu),
      rolagem('sanidade', 'Teste de Sanidade', '1d100', 'Igual ou abaixo da Sanidade atual, sem bônus nem penalidade.', [alvo('Sanidade atual', 99, 'recurso')], cthulhu),
      rolagem('sorte', 'Teste de Sorte', '1d100', 'Igual ou abaixo da Sorte atual.', [alvo('Sorte atual', 99, 'recurso')], cthulhu),
      rolagem('dano', 'Dano', '{n}d{lados}+{mod}', 'O dado varia pela arma.', [qtd(1), faces(6), mod(-10, 30, null)], dano),
      rolagem('loucura', 'Acesso de loucura', '1d10[efeito];1d10[duracao]', 'O primeiro dado diz o que acontece, o segundo quantas rodadas dura.', [], loucura),
      rolagem('melhoria', 'Melhorar perícia marcada', '1d100;1d10[ganho]', 'Se o d100 passar do valor atual, ou sair mais de 95, some o d10.', [alvo('Valor atual', 999, null)], melhoria),
      rolagem('melhoria_edu', 'Melhorar EDU ou Sorte', '1d100;1d10[ganho]', 'Se o d100 passar do valor atual, some o d10, até 99.', [alvo('Valor atual', 99, null)], melhoriaTeto),
      rolagem('gerar_maioria', 'Gerar FOR, CON, DES, APA, POD ou Sorte', '3d6*5', 'Três d6 vezes 5.', [], neutro('Característica')),
      rolagem('gerar_alta', 'Gerar TAM, INT ou EDU', '(2d6+6)*5', 'Dois d6 mais 6, vezes 5.', [], neutro('Característica')),
      rolagem('iniciativa', 'Ordem de combate', '{des}', 'Sem dados: vale a Destreza. Arma de fogo pronta soma 50.', [['des', 'Destreza (some 50 com arma de fogo pronta)', 50, 0, 999, 'atributo']], neutro('Ordem'))
    ],
    ficha: ficha('for|Força|0|99|50;con|Constituição|0|99|50;tam|Tamanho|0|99|50;des|Destreza|0|99|50;apa|Aparência|0|99|50;int|Inteligência|0|99|50;pod|Poder|0|99|50;edu|Educação|0|99|50',
      PERICIAS_COC,
      'pv|Pontos de vida|barra|10|10;san|Sanidade|barra|99|50;pm|Pontos de magia|barra|10|10;sorte|Sorte|contador|99|50',
      'ocupacao|Ocupação;idade|Idade|numero;mov|Movimento;dano_extra|Dano extra;corpo|Corpo;dinheiro|Dinheiro e bens;especialidades|Especialidades (arte, ciência, língua, pilotar);aparencia|Descrição pessoal;crencas|Crenças;pessoas|Pessoas importantes;lugares|Lugares importantes;pertences|Pertences queridos;tracos|Jeito de ser;cicatrizes|Ferimentos e cicatrizes;fobias|Fobias e manias;tomos|Livros, feitiços e artefatos;encontros|Encontros com o estranho;experiencia|Perícias marcadas para experiência'),
    iniciativa: { tipo: 'rolagem', rolagem: 'iniciativa', formula: '{des}', ordem: 'maior', nota: 'Ordem fixa pela Destreza, sem dados.' },
    condicoes: 'Insanidade temporária;Insanidade indefinida;Insanidade permanente;Acesso de loucura;Lesão grave;Inconsciente;Morrendo;Preso;Caído;Fora de vista;Mirando',
    turnos: 'Ordem pela Destreza, do maior para o menor; empate pela perícia de luta. É possível adiar o turno.',
    observacoes: 'Vida = (TAM + CON) / 10. Magia = POD / 5. A Sanidade começa igual ao POD e vai até 99 menos Mythos. Desastre: 100, ou de 96 a 100 quando o número pedido é menor que 50. Um teste falho pode ser forçado com justificativa (menos em combate); falhar de novo traz consequência grave. Sorte pode ser gasta ponto a ponto. O resumo completo está em Regras do jogo.'
  });

  // ---------- 6. Vampiro 5e ----------

  function vampiro(res, v) {
    const fome = facesDe(grupo(res, 'fome'));
    const dez = quantos(todasFaces(res), igual(10));
    const critico = dez >= 2;
    const confuso = critico && fome.indexOf(10) >= 0;
    const bestial = fome.indexOf(1) >= 0;
    const conta = plural(res.total, 'sucesso', 'sucessos') + '.';
    if (res.total === 0) {
      if (bestial) return L('Falha bestial', 'desastre', 'Nenhum sucesso e 1 em dado de Fome.');
      return L('Falha total', 'falha', 'Nenhum sucesso.');
    }
    if (v.cd === null) {
      const nota = confuso ? ' Se passar, é crítico confuso.' : critico ? ' Se passar, é crítico.' : bestial ? ' Se falhar, é falha bestial.' : '';
      return L(plural(res.total, 'sucesso', 'sucessos'), 'neutro', 'Informe a dificuldade.' + nota);
    }
    if (res.total < v.cd) return bestial ? L('Falha bestial', 'desastre', conta + ' Há 1 em dado de Fome.') : L('Falha', 'falha', conta + ' Precisava de ' + v.cd + '.');
    const margem = ' Margem ' + (res.total - v.cd) + '.';
    if (confuso) return L('Crítico confuso', 'critico', conta + margem + ' Um dos 10 veio da Fome: a Besta deixa sua marca.');
    if (critico) return L('Sucesso crítico', 'critico', conta + margem);
    return L('Sucesso', 'sucesso', conta + margem);
  }
  sistema({
    id: 'vtm5', somaPericia: true, nome: 'Vampiro: A Máscara 5ª edição', familia: 'parada de d10', licenca: 'fechada (World of Darkness / Paradox)',
    fonte: 'https://help.alchemyrpg.com/en/articles/10159717-vampire-the-masquerade', dados: 'd10',
    rolagens: [
      rolagem('teste', 'Teste', 'maior(0,{parada}-{fome})d10>=6par10+menor({parada},{fome})d10>=6par10[fome]', '6 ou mais é sucesso; cada par de 10 vale 4. Os dados de Fome entram no lugar dos normais.',
        [['parada', 'Parada total (Atributo + Perícia)', 5, 0, 20, 'atributo'], ['fome', 'Fome', 1, 0, 5, 'recurso'], cd('Dificuldade (sucessos)', 10)], vampiro),
      rolagem('despertar', 'Teste de Despertar', '1d10>=6[fome]', 'Falha aumenta a Fome em 1.', [], function (res) {
        return res.total > 0 ? L('Fome estável', 'sucesso', 'A Fome não sobe.') : L('A Fome cresce', 'falha', 'Aumente a Fome em 1.');
      }),
      rolagem('forca_vontade', 'Rerrolar com Força de Vontade', '{dados}d10>=6par10', 'Até 3 dados normais, nunca de Fome. Custa 1 dano superficial de Força de Vontade.', [['dados', 'Dados rerrolados', 3, 1, 3, null]], function (res) {
        return L(plural(res.total, 'sucesso', 'sucessos'), 'neutro', 'Troque pelos dados rerrolados. Um 10 aqui também forma par com os 10 que ficaram.');
      })
    ],
    ficha: ficha('forca|Força|1|5|1;destreza|Destreza|1|5|1;vigor|Vigor|1|5|1;carisma|Carisma|1|5|1;manipulacao|Manipulação|1|5|1;autocontrole|Autocontrole|1|5|1;inteligencia|Inteligência|1|5|1;raciocinio|Raciocínio|1|5|1;determinacao|Determinação|1|5|1',
      'briga|Briga;furtividade|Furtividade;persuasao|Persuasão;ocultismo|Ocultismo',
      'vitalidade_superficial|Vitalidade: dano superficial|caixas|4|0;vitalidade_agravado|Vitalidade: dano agravado|caixas|4|0;vontade_superficial|Força de Vontade: dano superficial|caixas|2|0;vontade_agravado|Força de Vontade: dano agravado|caixas|2|0;fome|Fome|contador|5|1;humanidade|Humanidade|caixas|10|7;maculas|Máculas|caixas|10|0;potencia_sangue|Potência do Sangue|contador|10|1',
      'cla|Clã;disciplinas|Disciplinas;ambicao|Ambição e desejo;predador|Predador'),
    iniciativa: { tipo: 'livre', formula: null, ordem: 'maior' },
    condicoes: 'Prejudicado (Vitalidade);Prejudicado (Força de Vontade);Frenesi;Torpor;Fome 5',
    turnos: 'Turnos narrativos; conflitos usam testes resistidos.',
    observacoes: 'Vitalidade = Vigor + 3. Força de Vontade = Autocontrole + Determinação. Não confirmado: ordem de ação, lista completa de perícias, nomes em português de atributos e perícias e valor inicial de Potência do Sangue.'
  });

  // ---------- 7. Mundo das Trevas clássico ----------

  const GRAUS_WOD = ['', 'marginal', 'moderado', 'completo', 'excepcional', 'fenomenal'];
  function mundoTrevas(res) {
    const uns = quantos(todasFaces(res), igual(1));
    const brutos = res.grupos.reduce(function (n, g) { return n + (g.brutos || 0); }, 0);
    if (res.total <= 0) {
      return brutos === 0 && uns > 0 ? L('Falha crítica', 'desastre', 'Nenhum sucesso e ' + plural(uns, 'dado', 'dados') + ' em 1.')
        : L('Falha', 'falha', brutos ? 'Os 1 cancelaram todos os sucessos.' : 'Nenhum sucesso.');
    }
    return L('Sucesso ' + GRAUS_WOD[Math.min(5, res.total)], res.total >= 5 ? 'critico' : 'sucesso',
      plural(res.total, 'sucesso', 'sucessos') + (uns ? ' depois de descontar ' + plural(uns, 'dado', 'dados') + ' em 1.' : '.'));
  }
  const difWod = ['dificuldade', 'Dificuldade', 6, 3, 10, null];
  const autoWod = ['auto', 'Sucesso por Força de Vontade', 0, 0, 1, 'recurso'];
  sistema({
    id: 'wod_classico', somaPericia: true, nome: 'Mundo das Trevas clássico (Lobisomem: O Apocalipse e afins)', familia: 'parada de d10 com dificuldade', licenca: 'fechada (World of Darkness / Paradox)',
    fonte: 'https://owod.acrowinspace.com.de/Mechanical-References/Actions', dados: 'd10',
    rolagens: [
      rolagem('teste', 'Teste', '{parada}d10>={dificuldade}f1+{auto}', 'Cada dado na dificuldade ou acima conta; cada 1 cancela um sucesso.', [['parada', 'Parada (Atributo + Habilidade)', 4, 1, 20, 'atributo'], difWod, autoWod], mundoTrevas),
      rolagem('traco', 'Fúria, Gnose ou Força de Vontade', '{parada}d10>={dificuldade}f1', 'Usa só o valor do traço.', [['parada', 'Valor do traço', 3, 1, 10, 'recurso'], difWod], mundoTrevas),
      rolagem('iniciativa', 'Iniciativa', '1d10+{mod}', 'd10 mais Destreza e Raciocínio (não confirmado).', [mod(0, 20, 'atributo', 'Destreza + Raciocínio')], neutro('Iniciativa'))
    ],
    ficha: ficha('forca|Força|1|5|1;destreza|Destreza|1|5|1;vigor|Vigor|1|5|1;carisma|Carisma|1|5|1;manipulacao|Manipulação|1|5|1;aparencia|Aparência|1|5|1;percepcao|Percepção|1|5|1;inteligencia|Inteligência|1|5|1;raciocinio|Raciocínio|1|5|1', '',
      'vitalidade|Níveis de vitalidade|caixas|7|0;furia|Fúria|caixas|10|1;gnose|Gnose|caixas|10|1;vontade_permanente|Força de Vontade permanente|caixas|10|3;vontade_temporaria|Força de Vontade temporária|caixas|10|3',
      'habilidades|Talentos, Perícias e Conhecimentos;antecedentes|Antecedentes;dons|Dons;renome|Renome'),
    iniciativa: { tipo: 'rolagem', rolagem: 'iniciativa', formula: '1d10+{mod}', ordem: 'maior' },
    condicoes: 'Escoriado;Machucado;Ferido;Ferido gravemente;Espancado;Aleijado;Incapacitado',
    turnos: 'Rodadas de combate com iniciativa.',
    observacoes: 'Fora de combate, parada igual ou maior que a dificuldade pode valer sucesso automático. Força de Vontade dá 1 sucesso automático por turno. Não confirmado: fórmula de iniciativa, nomes em português dos níveis de vitalidade e suas penalidades.'
  });

  // ---------- 8. Shadowrun 6e ----------

  function shadowrun(res, v) {
    const vs = todasFaces(res);
    const uns = quantos(vs, igual(1));
    const glitch = vs.length > 0 && uns > vs.length / 2;
    const conta = plural(res.total, 'acerto', 'acertos') + '. ';
    if (glitch && res.total === 0) return L('Falha técnica crítica', 'desastre', 'Nenhum acerto e ' + uns + ' de ' + vs.length + ' dados em 1.');
    const aviso = glitch ? 'Falha técnica: ' + uns + ' de ' + vs.length + ' dados em 1.' : '';
    if (v.cd === null) return L(plural(res.total, 'acerto', 'acertos'), 'neutro', aviso || 'Informe o limiar ou compare com o oponente.');
    if (res.total >= v.cd) return glitch ? L('Sucesso com falha técnica', 'parcial', conta + aviso) : L('Sucesso', 'sucesso', conta + 'Sobraram ' + (res.total - v.cd) + '.');
    return L(glitch ? 'Falha com falha técnica' : 'Falha', 'falha', conta + 'O limiar era ' + v.cd + '. ' + aviso);
  }
  const paradaSr = ['parada', 'Parada (Perícia + Atributo)', 6, 0, 40, 'atributo'];
  sistema({
    id: 'shadowrun6', somaPericia: true, nome: 'Shadowrun 6ª edição (Sixth World)', familia: 'parada de d6', licenca: 'fechada (Catalyst Game Labs)',
    fonte: 'https://www.worldanvil.com/w/shadowland/a/rules-primer', dados: 'd6',
    rolagens: [
      rolagem('teste', 'Teste', '{parada}d6>=5', '5 e 6 são acertos, contra o limiar.', [paradaSr, cd('Limiar (acertos)', 20)], shadowrun),
      rolagem('explosiva', 'Parada explosiva (Edge)', '({parada}+{edge})d6!>=5', 'Soma o atributo Edge à parada, e cada 6 rola mais um dado. Custa 4 pontos de Edge.', [paradaSr, ['edge', 'Edge (atributo)', 1, 0, 7, null], cd('Limiar (acertos)', 20)], shadowrun),
      rolagem('iniciativa', 'Iniciativa', '{dados}d6+{mod}', 'Reação + Intuição + dados de iniciativa.', [['dados', 'Dados de iniciativa', 1, 1, 5, null], mod(0, 40, 'atributo', 'Reação + Intuição')], neutro('Iniciativa'))
    ],
    ficha: ficha('cor|Corpo|1|6|1;agi|Agilidade|1|6|1;rea|Reação|1|6|1;for|Força|1|6|1;von|Vontade|1|6|1;log|Lógica|1|6|1;int|Intuição|1|6|1;car|Carisma|1|6|1;edge|Edge|1|7|1;mag|Magia|0|6|0;res|Ressonância|0|6|0', '',
      'monitor_fisico|Monitor de condição físico|caixas|9|0;monitor_atordoamento|Monitor de condição de atordoamento|caixas|9|0;edge_pontos|Pontos de Edge|contador|7|1',
      'essencia|Essência|numero;equipamento|Implantes e equipamento;contatos|Contatos'),
    iniciativa: { tipo: 'rolagem', rolagem: 'iniciativa', formula: '{dados}d6+{mod}', ordem: 'maior' },
    condicoes: 'Atordoado;Caído;Inconsciente;Morrendo',
    turnos: 'Ações maiores e menores por turno, conforme os dados de iniciativa.',
    observacoes: 'A cada 3 caixas marcadas, -1 na parada. Falha técnica: mais da metade dos dados em 1. Edge: +3 iniciativa (1), rerrolar dado do oponente (1), +1 num dado (1), rerrolar todos os erros (4), parada explosiva (4). Não confirmado: tamanho dos monitores (9 é sugestão), lista de condições e máximos por metatipo.'
  });

  // ---------- 9. Savage Worlds ----------

  function ampliacoes(total, meta) { return Math.floor((total - meta) / 4); }
  function tracoSavage(res, v) {
    const traco = facesDe(grupo(res, 'traco'))[0];
    const selvagem = facesDe(grupo(res, 'selvagem'))[0];
    if (selvagem === 1 && traco === 1) return L('Falha crítica', 'desastre', '1 no dado de traço e no dado selvagem.');
    if (selvagem === undefined && traco === 1) return L('Falha', 'falha', '1 natural no dado de traço.');
    if (res.total < v.cd) return L('Falha', 'falha', 'Faltaram ' + (v.cd - res.total) + ' para o alvo ' + v.cd + '.');
    const n = ampliacoes(res.total, v.cd);
    return n ? L('Sucesso com ' + plural(n, 'ampliação', 'ampliações'), 'critico', 'Passou do alvo ' + v.cd + ' por ' + (res.total - v.cd) + '.')
      : L('Sucesso', 'sucesso', 'Alcançou o alvo ' + v.cd + '.');
  }
  function danoSavage(res, v) {
    if (v.cd === null) return L(res.total + ' de dano', 'neutro', 'Compare com a Resistência do alvo.');
    if (res.total < v.cd) return L('Sem efeito', 'falha', 'Não alcançou a Resistência ' + v.cd + '.');
    const n = ampliacoes(res.total, v.cd);
    return n ? L('Dano com ' + plural(n, 'ampliação', 'ampliações'), 'critico', 'Passou da Resistência ' + v.cd + ' por ' + (res.total - v.cd) + '.') : L('Alvo abalado', 'sucesso', 'Alcançou a Resistência ' + v.cd + '.');
  }
  const passos = [4, 6, 8, 10, 12];
  const traco = ['traco', 'Dado do traço', 6, 4, 12, 'atributo', passos];
  const modSw = mod(-10, 10, null);
  sistema({
    id: 'savage_worlds', nome: 'Savage Worlds (Edição Aventura)', familia: 'passo de dado com explosão', licenca: 'fechada (Pinnacle Entertainment Group; Test Drive gratuito)',
    fonte: 'https://en.wikipedia.org/wiki/Savage_Worlds', dados: 'd4 d6 d8 d10 d12 d20',
    rolagens: [
      rolagem('traco', 'Traço com dado selvagem', 'maior(1d{traco}![traco],1d6![selvagem])+{mod}', 'Os dois dados explodem e vale o maior. Cada 4 acima do alvo é uma ampliação.', [traco, modSw, cd('Número-alvo', 30, 4)], tracoSavage),
      rolagem('extra', 'Traço de figurante', '1d{traco}![traco]+{mod}', 'Sem dado selvagem.', [traco, modSw, cd('Número-alvo', 30, 4)], tracoSavage),
      rolagem('dano_corpo', 'Dano corpo a corpo', '1d{forca}!+1d{lados}!+{mod}', 'Dado de Força mais o dado da arma, ambos explodem.', [['forca', 'Dado de Força', 6, 4, 12, 'atributo', passos], faces(6), modSw, cd('Resistência do alvo', 40)], danoSavage),
      rolagem('dano_distancia', 'Dano à distância', '{n}d{lados}!+{mod}', 'Todos os dados explodem.', [qtd(2, 10), faces(6), modSw, cd('Resistência do alvo', 40)], danoSavage)
    ],
    ficha: ficha('agi|Agilidade|4|12|4;ast|Astúcia|4|12|4;esp|Espírito|4|12|4;for|Força|4|12|4;vig|Vigor|4|12|4',
      'lutar|Lutar|agi|4;atirar|Atirar|agi|4;notar|Notar|ast|4;furtividade|Furtividade|agi|4',
      'bennies|Bennies|contador|10|3;ferimentos|Ferimentos|caixas|3|0;fadiga|Fadiga|caixas|2|0',
      'aparar|Aparar|numero;resistencia|Resistência|numero;movimentacao|Movimentação|numero;vantagens|Vantagens;complicacoes|Complicações'),
    iniciativa: { tipo: 'cartas', formula: null, ordem: 'maior', baralho: 'comum54', porRodada: true, nota: 'Baralho comum com 2 curingas. A mesa tira cartas novas a cada rodada. Empate pelo naipe.' },
    condicoes: 'Abalado;Distraído;Vulnerável;Atordoado;Agarrado;Incapacitado',
    turnos: 'A maior carta age primeiro. O curinga age quando quiser e dá +2 em traços e dano na rodada.',
    observacoes: 'Atributos e perícias são tipos de dado, de d4 a d12. Perícia sem treino: d4 com -2 no modificador. Não confirmado: condições, número de ferimentos e fadiga, efeito de abalado no dano e nomes de perícias. A pesquisa diz que 1 no dado de traço é falha; com dado selvagem, a mesa usa o maior dos dois e só trata 1 duplo como falha crítica.'
  });

  // ---------- 10. Três dados, rolar abaixo (genérico) ----------

  // Mecânica genérica, sem nome nem texto de nenhuma editora.

  function tresDados(res, v) {
    const r = res.total;
    if (v.alvo === null) {
      if (r <= 4) return L('Sucesso crítico', 'critico', r + ' é sempre crítico.');
      if (r === 18) return L('Falha crítica', 'desastre', '18 é sempre falha crítica.');
      return L('Tirou ' + r, 'neutro', 'Informe a habilidade efetiva para saber a margem.');
    }
    const m = v.alvo - r;
    if (r <= 4 || (r === 5 && v.alvo >= 15) || (r === 6 && v.alvo >= 16)) return L('Sucesso crítico', 'critico', 'Margem ' + m + '.');
    if (r === 18 || (r === 17 && v.alvo <= 15) || -m >= 10) return L('Falha crítica', 'desastre', 'Margem de falha ' + -m + '.');
    if (r === 17) return L('Falha', 'falha', '17 sempre falha.');
    return m >= 0 ? L('Sucesso', 'sucesso', 'Margem de sucesso ' + m + '.') : L('Falha', 'falha', 'Margem de falha ' + -m + '.');
  }
  sistema({
    id: 'tres_dados', nome: 'Três dados, rolar abaixo (genérico)', familia: '3d6 rolar abaixo', licenca: 'não se aplica (mecânica genérica)',
    fonte: null, dados: 'd6',
    rolagens: [
      rolagem('teste', 'Teste de sucesso', '3d6', 'Igual ou abaixo da habilidade efetiva passa.', [alvo('Habilidade efetiva', 40, 'atributo')], tresDados),
      rolagem('dano', 'Dano', '{n}d6+{mod}', 'Dados de d6 mais ajuste.', [qtd(1), mod(-10, 30)], dano)
    ],
    ficha: ficha('forca|Força|1|20|10;destreza|Destreza|1|20|10;inteligencia|Inteligência|1|20|10;vitalidade|Vitalidade|1|20|10', '',
      'pv|Pontos de vida|barra|10|10;pf|Pontos de fadiga|barra|10|10',
      'vontade|Vontade|numero;percepcao|Percepção|numero;velocidade|Velocidade|numero;deslocamento|Deslocamento|numero;tracos|Qualidades e defeitos;pericias|Perícias com nível;pontos|Total de pontos|numero'),
    iniciativa: { tipo: 'livre', formula: null, ordem: 'maior', nota: 'Sem rolagem: diga um número para a posição, como a Velocidade do personagem. O maior age primeiro.' },
    condicoes: 'Atordoado;Caído;Inconsciente',
    turnos: 'Uma ação principal por turno.',
    observacoes: 'Crítico: 3 ou 4 sempre, 5 com habilidade 15, 6 com 16 ou mais. Falha crítica: 18 sempre, 17 com habilidade até 15, ou 10 acima da habilidade.'
  });

  // ---------- 11 e 12. Fate ----------

  const ESCADA = ['Terrível', 'Ruim', 'Medíocre', 'Regular', 'Razoável', 'Bom', 'Ótimo', 'Excepcional', 'Fantástico', 'Épico', 'Lendário'];
  function degrau(n) {
    if (n < -2) return 'abaixo de Terrível';
    return n > 8 ? 'acima de Lendário' : ESCADA[n + 2];
  }
  function fate(res, v) {
    const nota = 'Resultado ' + sinal(res.total) + ' (' + degrau(res.total) + ')';
    if (v.cd === null) return L(sinal(res.total) + ' ' + degrau(res.total), 'neutro', 'Informe a oposição para saber as tensões.');
    const t = res.total - v.cd;
    const contra = nota + ' contra ' + sinal(v.cd) + '.';
    if (t < 0) return L('Falha', 'falha', contra + ' Dá para aceitar um sucesso a um custo.');
    if (t === 0) return L('Empate', 'parcial', contra + ' Efeito menor.');
    return t >= 3 ? L('Sucesso com estilo', 'critico', contra + ' ' + t + ' tensões.') : L('Sucesso', 'sucesso', contra + ' ' + plural(t, 'tensão', 'tensões') + '.');
  }
  const creditoFate = 'This work is based on Fate Core System and Fate Accelerated Edition (found at https://www.faterpg.com/), products of Evil Hat Productions, LLC, developed, authored, and edited by Leonard Balsera, Brian Engard, Jeremy Keller, Ryan Macklin, Mike Olson, Clark Valentine, Amanda Valentine, Fred Hicks, and Rob Donoghue, and licensed for our use under the Creative Commons Attribution 3.0 Unported license (https://creativecommons.org/licenses/by/3.0/).';
  const oposicao = cd('Oposição', 12, undefined, -4);
  const semIniciativa = { tipo: 'livre', formula: null, ordem: 'maior' };
  sistema({
    id: 'fate_core', nome: 'Fate Core', familia: 'Fate (4dF)', licenca: 'CC-BY-3.0', credito: creditoFate,
    fonte: 'https://fate-srd.com/fate-core/taking-action-dice-ladder', dados: 'dF',
    rolagens: [rolagem('pericia', 'Rolagem de perícia', '4dF+{mod}', 'Compare com a oposição em tensões.', [mod(-4, 10, 'pericia', 'Perícia e bônus'), oposicao], fate)],
    ficha: ficha('', 'atletismo|Atletismo;lutar|Lutar;notar|Notar;vontade|Vontade;vigor|Vigor',
      'pontos_destino|Pontos de destino|contador|10|3;estresse_fisico|Estresse físico|caixas|2|0;estresse_mental|Estresse mental|caixas|2|0',
      'conceito|Conceito;dificuldade|Dificuldade;aspectos|Outros aspectos;facanhas|Façanhas;recarga|Recarga|numero;consequencia_suave|Consequência suave;consequencia_moderada|Consequência moderada;consequencia_severa|Consequência severa'),
    iniciativa: Object.assign({}, semIniciativa), condicoes: '',
    turnos: 'Quatro ações: superar, criar vantagem, atacar e defender.',
    observacoes: 'Invocar um aspecto custa 1 ponto de destino: +2 ou rerrolar. Aceitar que forcem um aspecto rende 1 ponto. O estresse zera no fim do conflito. Não confirmado: caixas de estresse, valores das consequências, ordem em conflito e lista completa de perícias.'
  });
  sistema({
    id: 'fae', nome: 'Fate Acelerado', familia: 'Fate (4dF)', licenca: 'CC-BY-3.0', credito: creditoFate,
    fonte: 'https://fate-srd.com/fate-accelerated/who-do-you-want-be', dados: 'dF',
    rolagens: [rolagem('abordagem', 'Rolagem de abordagem', '4dF+{mod}', 'Abordagem mais façanha, contra a oposição.', [mod(-4, 10, 'atributo', 'Abordagem e bônus'), oposicao], fate)],
    ficha: ficha('cuidadoso|Cuidadoso|0|3|0;esperto|Esperto|0|3|0;estiloso|Estiloso|0|3|0;poderoso|Poderoso|0|3|0;rapido|Rápido|0|3|0;sorrateiro|Sorrateiro|0|3|0', '',
      'pontos_destino|Pontos de destino|contador|10|3;estresse|Estresse|caixas|3|0',
      'conceito|Conceito;dificuldade|Dificuldade;aspectos|Outros aspectos;facanhas|Façanhas;recarga|Recarga|numero;consequencias|Consequências'),
    iniciativa: Object.assign({}, semIniciativa), condicoes: '',
    turnos: 'Quatro ações: superar, criar vantagem, atacar e defender.',
    observacoes: 'Distribuição inicial das abordagens: +3, +2, +2, +1, +1, +0. Recarga 3, cai 1 por façanha além da terceira. Não confirmado: caixas de estresse, consequências e ordem em conflito.'
  });

  // ---------- 13. PbtA ----------

  function pbta(res) {
    if (res.total >= 10) return L('Sucesso total', 'sucesso', '10 ou mais.');
    if (res.total >= 7) return L('Sucesso parcial', 'parcial', '7 a 9: consegue com custo ou escolha difícil.');
    return L('Falha', 'falha', '6 ou menos: o mestre faz um movimento.');
  }
  sistema({
    id: 'pbta', nome: 'Powered by the Apocalypse (Apocalypse World, Dungeon World, Monster of the Week)', familia: '2d6 com faixas',
    licenca: 'Dungeon World: CC-BY-3.0; Apocalypse World e Monster of the Week: fechadas',
    credito: 'Usa regras de Dungeon World, Copyright 2012 Sage Kobold Productions, de Sage LaTorra e Adam Koebel, licença Creative Commons Attribution 3.0 Unported (http://creativecommons.org/licenses/by/3.0/). Resumidas e adaptadas para esta mesa.',
    fonte: 'https://acodispo.github.io/Dungeon-World-HTML-SRD/moves', dados: 'd4 d6 d8 d10 d12',
    rolagens: [
      rolagem('movimento', 'Movimento', '2d6+{mod}', '10+ total, 7 a 9 parcial, 6 ou menos falha.', [mod(-3, 5)], pbta),
      rolagem('dano', 'Dano (Dungeon World)', '{n}d{lados}+{mod}', 'O dado depende da classe.', [qtd(1, 10), faces(10), mod(-5, 10, null)], dano)
    ],
    ficha: ficha('cool|Frieza (AW, MotW)|-1|3|0;hard|Dureza (AW)|-1|3|0;hot|Charme (AW)|-1|3|0;sharp|Perspicácia (AW, MotW)|-1|3|0;weird|Estranheza (AW, MotW)|-1|3|0;charm|Charme (MotW)|-1|3|0;tough|Força bruta (MotW)|-1|3|0;str|FOR (DW)|3|18|10;dex|DES (DW)|3|18|10;con|CON (DW)|3|18|10;int|INT (DW)|3|18|10;wis|SAB (DW)|3|18|10;cha|CAR (DW)|3|18|10', '',
      'harm_aw|Dano em relógio (AW)|caixas|6|0;harm_motw|Dano (MotW)|caixas|7|0;sorte_motw|Sorte (MotW)|caixas|7|0;xp|Experiência|caixas|5|0;hold|Reserva|contador|10|0;pv_dw|Pontos de vida (DW)|barra|20|20',
      'cartilha|Cartilha;movimentos|Movimentos;vinculos|Hx ou vínculos'),
    iniciativa: Object.assign({}, semIniciativa),
    condicoes: 'Estabilizado (AW);Despedaçado: -1 Frieza (AW);Aleijado: -1 Dureza (AW);Desfigurado: -1 Charme (AW);Quebrado: -1 Perspicácia (AW)',
    turnos: 'Sem iniciativa: a conversa segue a ficção e o mestre passa a vez.',
    observacoes: 'Use só os atributos do seu jogo. Em Dungeon World o valor vira modificador de -3 a +3 (Sistemas.modificador faz a conta). Falha rende experiência em Dungeon World e Monster of the Week. Não confirmado: número de caixas de Sorte, dado de dano por classe e a tabela de modificadores de Dungeon World, que veio de conhecimento geral.'
  });

  // ---------- 14. Blades in the Dark ----------

  function paradaBlades(res) {
    const g = res.grupos[0];
    const vs = facesDe(g);
    const maior = res.total;
    const critico = g && !g.semDados && quantos(vs, igual(6)) >= 2;
    return { maior: maior, critico: critico, nota: g && g.semDados ? 'Sem dados: vale o menor de dois. ' : '' };
  }
  function blades(res) {
    const p = paradaBlades(res);
    if (p.critico) return L('Crítico', 'critico', 'Dois ou mais 6: efeito extra.');
    if (p.maior === 6) return L('Sucesso total', 'sucesso', p.nota + 'Maior dado 6.');
    if (p.maior >= 4) return L('Sucesso parcial', 'parcial', p.nota + 'Dado ' + p.maior + ': consegue, com consequência.');
    return L('Resultado ruim', 'falha', p.nota + 'Dado ' + p.maior + ': as coisas dão errado.');
  }
  const zeroBlades = ' Com 0 dados, rola 2 e vale o menor.';
  sistema({
    id: 'blades', nome: 'Blades in the Dark (Forged in the Dark)', familia: 'parada de d6, maior dado', licenca: 'CC-BY-3.0',
    credito: 'This work is based on Blades in the Dark (found at http://www.bladesinthedark.com/), product of One Seven Design, developed and authored by John Harper, and licensed for our use under the Creative Commons Attribution 3.0 Unported license (http://creativecommons.org/licenses/by/3.0/).',
    fonte: 'https://raw.githubusercontent.com/amazingrando/blades-in-the-dark-srd-content/master/Blades-in-the-Dark-SRD.md', dados: 'd6',
    rolagens: [
      rolagem('acao', 'Ação', '{acao}d6kh1z2', '6 total, 4 ou 5 parcial, 1 a 3 ruim, dois 6 crítico.' + zeroBlades, [['acao', 'Dados da ação', 1, 0, 10, 'pericia']], blades),
      rolagem('resistencia', 'Resistência', '{atributo}d6kh1z2', 'Sofre 6 menos o maior dado em estresse.' + zeroBlades, [['atributo', 'Valor do atributo', 1, 0, 10, 'atributo']], function (res) {
        const p = paradaBlades(res);
        if (p.critico) return L('Resistiu com crítico', 'critico', 'Limpe 1 de estresse.');
        const custo = 6 - p.maior;
        return L('Resistiu', custo ? 'parcial' : 'sucesso', p.nota + 'Marque ' + custo + ' de estresse.');
      }),
      rolagem('sorte', 'Sorte', '{nivel}d6kh1z2', 'O mestre rola para resultados incertos.' + zeroBlades, [['nivel', 'Nível', 1, 0, 10, null]], blades)
    ],
    ficha: ficha('insight|Perspicácia|0|4|0;prowess|Destreza física|0|4|0;resolve|Determinação|0|4|0',
      'hunt|Caçar|insight;study|Estudar|insight;survey|Observar|insight;tinker|Consertar|insight;finesse|Delicadeza|prowess;prowl|Espreitar|prowess;skirmish|Lutar|prowess;wreck|Destruir|prowess;attune|Sintonizar|resolve;command|Comandar|resolve;consort|Socializar|resolve;sway|Persuadir|resolve',
      'estresse|Estresse|caixas|9|0;trauma|Trauma|caixas|4|0;relogio|Relógio de progresso|contador|8|0;carga|Carga|caixas|6|0',
      'dano_1|Dano nível 1;dano_2|Dano nível 2;dano_3|Dano nível 3;bando|Ficha do bando;traumas|Traumas'),
    iniciativa: Object.assign({}, semIniciativa), condicoes: 'Trauma',
    turnos: 'Sem iniciativa. Antes de cada ação o mestre define posição (controlada, arriscada, desesperada) e efeito (limitado, padrão, grande).',
    observacoes: 'Forçar-se custa 2 de estresse e dá +1 dado ou +1 efeito. Barganha do Diabo dá +1 dado com um custo. O quarto trauma aposenta o personagem. Não confirmado: trilho de 9 caixas de estresse, caixas de carga e exemplos de traumas. Nomes em português são traduções livres.'
  });

  // ---------- 15. Ironsworn ----------

  function ironsworn(res) {
    const desafio = facesDe(grupo(res, 'desafio'));
    if (desafio.length < 2) return L('Total ' + res.total, 'neutro');
    const vencidos = quantos(desafio, function (d) { return res.total > d; });
    const par = desafio[0] === desafio[1];
    const nota = res.total + ' contra ' + desafio[0] + ' e ' + desafio[1] + '.';
    if (vencidos === 2) return par ? L('Acerto forte com oportunidade', 'critico', nota + ' Dados iguais: reviravolta a favor.') : L('Acerto forte', 'sucesso', nota);
    if (vencidos === 1) return L('Acerto fraco', 'parcial', nota);
    return par ? L('Erro com complicação', 'desastre', nota + ' Dados iguais: reviravolta contra.') : L('Erro', 'falha', nota);
  }
  sistema({
    id: 'ironsworn', nome: 'Ironsworn e Ironsworn: Starforged', familia: 'd6 contra 2d10', licenca: 'CC-BY-4.0 (SRD e Reference Guide)',
    credito: 'This work is based on Ironsworn and Ironsworn: Starforged, created by Shawn Tomkin, and licensed for our use under the Creative Commons Attribution 4.0 International License (https://creativecommons.org/licenses/by/4.0/).',
    fonte: 'https://tedtschopp.github.io/Ironsworn-SRD/Ironsworn%20SRD.html', dados: 'd6 d10 d100',
    rolagens: [
      rolagem('acao', 'Rolagem de ação', 'menor(10,1d6[acao]+{mod});2d10[desafio]', 'Supere os dois d10 para um acerto forte. A ação vai no máximo a 10.', [mod(0, 10, 'atributo', 'Atributo e bônus')], ironsworn),
      rolagem('progresso', 'Rolagem de progresso', '{progresso};2d10[desafio]', 'Compare as caixas completas do trilho com os dois d10.', [['progresso', 'Caixas completas', 0, 0, 10, 'recurso']], ironsworn),
      rolagem('oraculo', 'Oráculo', '1d100', 'Consulte a tabela.', [], neutro('Oráculo'))
    ],
    ficha: ficha('edge|Agilidade (Edge)|1|3|1;heart|Coração (Heart)|1|3|1;iron|Ferro (Iron)|1|3|1;shadow|Sombra (Shadow)|1|3|1;wits|Astúcia (Wits)|1|3|1', '',
      'saude|Saúde|contador|5|5;espirito|Espírito|contador|5|5;suprimento|Suprimento|contador|5|5;momento|Momento|contador|10|2|-6;progresso|Trilho de progresso (marcas, 4 por caixa)|contador|40|0',
      'votos|Votos e nível;recursos|Cartas de recurso;debilidades|Debilidades;vinculos|Vínculos'),
    iniciativa: Object.assign({}, semIniciativa), condicoes: 'Ferido;Abalado;Sem suprimento;Aleijado;Corrompido',
    turnos: 'Sem ordem fixa: age quem tem o controle da cena. Também funciona sem mestre, com oráculos.',
    observacoes: 'Empate favorece o desafio. Com momento negativo, o dado de ação igual ao valor dele sem o sinal é anulado (com momento -3, um 3 no dado de ação vale 0). Queimar momento cancela os dados de desafio menores que ele e volta o momento para +2. Não confirmado: faixa de 1 a 3 dos atributos e lista de debilidades. Starforged usa a mesma base, com trilhos de legado não detalhados.'
  });

  // ---------- 16. Cyberpunk RED ----------

  function cyberpunk(res, v) {
    const n = natural(res, 10);
    const aviso = n === 10 ? '10 natural: mais um d10 somado. ' : n === 1 ? '1 natural: mais um d10 subtraído. ' : '';
    if (v.cd === null) return n === 10 ? L('Sucesso crítico', 'critico', aviso + 'Total ' + res.total + '.') : n === 1 ? L('Falha crítica', 'desastre', aviso + 'Total ' + res.total + '.') : L('Total ' + res.total, 'neutro', 'Informe a VD ou compare com o oponente.');
    if (res.total > v.cd) return L(n === 10 ? 'Sucesso crítico' : 'Sucesso', n === 10 ? 'critico' : 'sucesso', aviso + 'Superou a VD ' + v.cd + '.');
    return L(n === 1 ? 'Falha crítica' : 'Falha', n === 1 ? 'desastre' : 'falha', aviso + 'É preciso superar a VD ' + v.cd + '; empate não basta.');
  }
  sistema({
    id: 'cyberpunk_red', somaPericia: true, nome: 'Cyberpunk RED', familia: 'd10 + atributo + perícia', licenca: 'fechada (R. Talsorian Games; regras rápidas gratuitas)',
    fonte: 'https://roll20.net/compendium/cpunk/Playing%20the%20Game', dados: 'd6 d10',
    rolagens: [
      rolagem('teste', 'Teste de perícia', '1d10!o!r+{mod}', 'Precisa superar a VD. 10 soma mais um d10, 1 subtrai mais um, só uma vez.', [mod(-10, 40, 'atributo', 'Atributo + Perícia'), cd('VD', 40)], cyberpunk),
      rolagem('dano', 'Dano', '{n}d6', 'A quantidade depende da arma. Dois ou mais 6 causam Ferimento Crítico.', [qtd(3, 10)], function (res) {
        return quantos(todasFaces(res), igual(6)) >= 2 ? L(res.total + ' de dano e Ferimento Crítico', 'critico', 'Dois ou mais 6: role a tabela de Ferimento Crítico. Ele tira mais 5 PV direto, sem passar pela blindagem.') : dano(res);
      }),
      rolagem('iniciativa', 'Iniciativa', '1d10+{mod}', 'REF mais 1d10, ordem decrescente.', [mod(0, 20, 'atributo', 'REF')], neutro('Iniciativa'))
    ],
    ficha: ficha('int|INT|2|8|5;ref|REF|2|8|5;des|DES|2|8|5;tec|TEC|2|8|5;fri|FRI|2|8|5;von|VON|2|8|5;sor|SOR|2|8|5;mov|MOV|2|8|5;cor|COR|2|8|5;emp|EMP|2|8|5', '',
      'pv|Pontos de vida|barra|35|35;humanidade|Humanidade|barra|50|50;sorte|Pontos de Sorte|contador|8|5;blindagem_cabeca|Blindagem da cabeça|contador|20|0;blindagem_corpo|Blindagem do corpo|contador|20|0',
      'funcao|Função e habilidade de função;pericias|Perícias e níveis;implantes|Implantes cibernéticos'),
    iniciativa: { tipo: 'rolagem', rolagem: 'iniciativa', formula: '1d10+{mod}', ordem: 'maior' },
    condicoes: 'Gravemente ferido;Mortalmente ferido;Ferimento crítico',
    turnos: 'Ordem decrescente de REF + 1d10.',
    observacoes: 'VD: cotidiano 13, difícil 15, profissional 17, heroico 21, incrível 24. Em teste oposto o defensor vence o empate. Metade dos PV ou menos: -2. Abaixo de 1: -4 e testes contra morte. Não confirmado: faixa de 2 a 8 dos atributos, valores iniciais de PV e Humanidade, e se o 10 e o 1 naturais valem na iniciativa. Siglas em português são sugestões.'
  });

  // ---------- 17. Genesys e Star Wars FFG ----------

  const S = 'sucesso', V = 'vantagem', F = 'falha', A = 'ameaca';
  const especiaisGenesys = {
    dBON: { nome: 'Bônus (azul)', faces: [[], [], [S], [S, V], [V, V], [V]] },
    dREV: { nome: 'Revés (preto)', faces: [[], [], [F], [F], [A], [A]] },
    dHAB: { nome: 'Habilidade (verde)', faces: [[], [S], [S], [S, S], [V], [V], [S, V], [V, V]] },
    dDIF: { nome: 'Dificuldade (roxo)', faces: [[], [F], [F, F], [A], [A], [A], [A, A], [F, A]] },
    dPRO: { nome: 'Proficiência (amarelo)', faces: [[], [S], [S], [S, S], [S, S], [V], [S, V], [S, V], [S, V], [V, V], [V, V], ['triunfo']] },
    dDES: { nome: 'Desafio (vermelho)', faces: [[], [F], [F], [F, F], [F, F], [A], [A], [F, A], [F, A], [A, A], [A, A], ['desespero']] },
    dFOR: { nome: 'Força (branco, só Star Wars)', faces: [['sombra'], ['sombra'], ['sombra'], ['sombra'], ['sombra'], ['sombra'], ['sombra', 'sombra'], ['luz'], ['luz'], ['luz', 'luz'], ['luz', 'luz'], ['luz', 'luz']] }
  };
  function simbolos(res) {
    const s = res.simbolos || {};
    const c = function (k) { return tem(s, k) ? Number(s[k]) || 0 : 0; };
    return {
      sucessos: c(S) + c('triunfo') - c(F) - c('desespero'), vantagens: c(V) - c(A),
      triunfo: c('triunfo'), desespero: c('desespero'), luz: c('luz'), sombra: c('sombra')
    };
  }
  function saldoGenesys(x) {
    const p = [];
    if (x.sucessos) p.push(x.sucessos > 0 ? plural(x.sucessos, 'sucesso', 'sucessos') : plural(-x.sucessos, 'falha', 'falhas'));
    if (x.vantagens) p.push(x.vantagens > 0 ? plural(x.vantagens, 'vantagem', 'vantagens') : plural(-x.vantagens, 'ameaça', 'ameaças'));
    if (x.triunfo) p.push(plural(x.triunfo, 'triunfo', 'triunfos'));
    if (x.desespero) p.push(plural(x.desespero, 'desespero', 'desesperos'));
    return 'Saldo: ' + (p.join(', ') || 'tudo cancelado') + '.';
  }
  function genesys(res) {
    if (!res.grupos.length) return L('Nenhum dado', 'neutro', 'Monte a parada antes de rolar.');
    const x = simbolos(res);
    const saldo = saldoGenesys(x);
    const ruim = x.desespero || x.vantagens < 0;
    if (x.sucessos > 0) {
      if (x.triunfo) return L('Sucesso com triunfo', 'critico', saldo);
      if (x.desespero) return L('Sucesso com desespero', 'parcial', saldo);
      return ruim ? L('Sucesso com ameaça', 'parcial', saldo) : L(x.vantagens > 0 ? 'Sucesso com vantagem' : 'Sucesso', 'sucesso', saldo);
    }
    if (x.desespero) return L('Falha com desespero', 'desastre', saldo);
    if (x.triunfo) return L('Falha com triunfo', 'falha', saldo);
    return L(ruim ? 'Falha com ameaça' : x.vantagens > 0 ? 'Falha com vantagem' : 'Falha', 'falha', saldo);
  }
  const cor = function (id, nome, padrao, origem) { return [id, nome, padrao, 0, 10, origem || null]; };
  sistema({
    id: 'genesys_swffg', nome: 'Star Wars RPG (FFG) e Genesys (dados narrativos)', familia: 'dados narrativos', licenca: 'fechada (Fantasy Flight Games / Edge Studio)',
    fonte: 'https://gist.github.com/FilBot3/b3154ff363832d2c3dcfc67902cc0b9e', dados: 'dHAB dPRO dDIF dDES dBON dREV dFOR d10 d100', especiais: especiaisGenesys,
    rolagens: [
      rolagem('teste', 'Teste de perícia', '{verdes}dHAB+{amarelos}dPRO+{roxos}dDIF+{vermelhos}dDES+{azuis}dBON+{pretos}dREV', 'Falha cancela sucesso, ameaça cancela vantagem. Sobrou sucesso, passou.',
        [cor('verdes', 'Habilidade (verde)', 1, 'atributo'), cor('amarelos', 'Proficiência (amarelo)', 1, 'pericia'), cor('roxos', 'Dificuldade (roxo)', 2), cor('vermelhos', 'Desafio (vermelho)', 0), cor('azuis', 'Bônus (azul)', 0), cor('pretos', 'Revés (preto)', 0)], genesys),
      rolagem('forca', 'Dado de Força', '{forca}dFOR', 'Conta pontos de luz e de sombra.', [['forca', 'Nível de Força', 1, 1, 10, 'recurso']], function (res) {
        const x = simbolos(res);
        return L(x.luz + ' de luz, ' + x.sombra + ' de sombra', 'neutro', 'Faces deste dado ainda não confirmadas.');
      }),
      rolagem('critico', 'Ferimento crítico', '1d100+{mod}', 'Consulte a tabela.', [mod(0, 100, null, 'Bônus acumulado')], neutro('Ferimento crítico')),
      rolagem('iniciativa', 'Iniciativa', '{verdes}dHAB+{amarelos}dPRO', 'Ordena por sucessos e depois por vantagens.', [cor('verdes', 'Habilidade (verde)', 2, 'atributo'), cor('amarelos', 'Proficiência (amarelo)', 0, 'pericia')], function (res) {
        const x = simbolos(res);
        return L(plural(x.sucessos, 'sucesso', 'sucessos'), 'neutro', 'Desempate: ' + plural(x.vantagens, 'vantagem', 'vantagens') + '.');
      })
    ],
    ficha: ficha('vigor|Vigor|1|6|2;agilidade|Agilidade|1|6|2;intelecto|Intelecto|1|6|2;astucia|Astúcia|1|6|2;vontade|Vontade|1|6|2;presenca|Presença|1|6|2', '',
      'ferimentos|Ferimentos|barra|12|0;tensao|Tensão|barra|12|0;destino_luz|Destino: fichas claras|contador|10|0;destino_sombra|Destino: fichas escuras|contador|10|0',
      'absorcao|Absorção|numero;defesa_corpo|Defesa corpo a corpo|numero;defesa_distancia|Defesa à distância|numero;pericias|Perícias e níveis;talentos|Talentos;obrigacao|Obrigação, Dever ou Moralidade'),
    iniciativa: { tipo: 'rolagem', rolagem: 'iniciativa', formula: '{verdes}dHAB+{amarelos}dPRO', ordem: 'maior', nota: 'Os resultados criam espaços de jogador e de personagem do mestre; qualquer um do lado pode usar o espaço.' },
    condicoes: 'Atordoado;Desorientado;Imobilizado;Caído',
    turnos: 'Cada turno tem uma ação e uma manobra.',
    observacoes: 'Entre característica e perícia, o maior define a parada e o menor diz quantos dados viram amarelos. Triunfo conta como sucesso e desespero como falha; os efeitos especiais deles não se anulam. Não confirmado: faces do dado de Força (montadas de memória), faixa dos atributos, iniciativa, ação e manobra, condições. As faces dos outros seis dados vêm de lista da comunidade.'
  });

  // 18. Daggerheart ficou de fora: a licença DPCGL só autoriza mesas virtuais aprovadas pela editora.
  // Quem joga pode rolar 1d12[esperanca]+1d12[medo] na fórmula livre.

  // ---------- 19. Mörk Borg ----------

  function testeBorg(res, v) {
    const r = porMargem(res.total, v.cd, 'DR');
    r.detalhe = avisoNatural(natural(res, 20)) + r.detalhe;
    return r;
  }
  function defesaBorg(res, v) {
    const n = natural(res, 20);
    if (n === 1) return L('Defesa desastrosa', 'desastre', '1 natural: o dano sofrido dobra e a armadura cai um nível.');
    if (n === 20) return L('Defesa perfeita', 'critico', '20 natural: ganha um ataque livre.');
    return res.total >= v.cd ? L('Defendeu', 'sucesso', 'Alcançou a DR ' + v.cd + '.') : L('Foi atingido', 'falha', 'Não alcançou a DR ' + v.cd + '.');
  }
  const modBorg = mod(-6, 10);
  const dr = cd('DR', 30, 12);
  sistema({
    id: 'mork_borg', nome: 'Mörk Borg', credito: 'A Távola é uma produção independente, sem vínculo com Ockult Örtmästare Games nem com Stockholm Kartell, donos de Mörk Borg.', familia: 'd20 contra DR', licenca: 'fechada (Stockholm Kartell / Ockult Örtmästare; há licença de terceiros)',
    fonte: 'https://help.alchemyrpg.com/en/articles/10234184-mork-borg', dados: 'd2 d4 d6 d8 d10 d12 d20 d100',
    rolagens: [
      rolagem('teste', 'Teste', '1d20+{mod}', 'Igual ou maior que a DR. O normal é 12.', [modBorg, dr], testeBorg),
      rolagem('ataque', 'Ataque', '1d20+{mod}', '20 natural dobra o dano, 1 natural pode quebrar a arma.', [modBorg, dr], d20Ataque('DR', 'O dano dobra e a armadura do alvo cai um nível.', 'A arma pode quebrar ou se perder.')),
      rolagem('defesa', 'Defesa', '1d20+{mod}', 'Teste de Agilidade para não ser atingido.', [modBorg, dr], defesaBorg),
      rolagem('dano', 'Dano', '{n}d{lados}+{mod}', 'O dado varia pela arma.', [qtd(1, 10), faces(6, [2, 4, 6, 8, 10, 12]), modBorg], dano),
      rolagem('iniciativa_grupo', 'Iniciativa do grupo', '1d6', '1 a 3 os inimigos começam, 4 a 6 os personagens.', [], function (res) {
        return res.total >= 4 ? L('Os personagens começam', 'sucesso', 'Tirou ' + res.total + '.') : L('Os inimigos começam', 'falha', 'Tirou ' + res.total + '.');
      }),
      rolagem('iniciativa', 'Iniciativa individual', '1d6+{mod}', 'Agilidade mais 1d6.', [mod(-6, 10, 'atributo', 'Agilidade')], neutro('Iniciativa')),
      rolagem('gerar', 'Gerar habilidade', '3d6', 'O total vira um modificador de -3 a +3.', [], neutro('Habilidade')),
      rolagem('pressagios', 'Presságios', '1d{lados}', 'O dado depende da classe.', [faces(2, [2, 4])], neutro('Presságios')),
      rolagem('fim_do_mundo', 'Fim do mundo', '1d{lados}', 'O mestre rola a cada amanhecer; 1 traz uma Miséria.', [faces(20, [2, 6, 10, 20, 100])], function (res) {
        return res.total === 1 ? L('Uma Miséria acontece', 'desastre', 'A sétima Miséria encerra o jogo.') : L('O mundo resiste', 'neutro', 'Tirou ' + res.total + '.');
      })
    ],
    ficha: ficha('agilidade|Agilidade|-3|6|0;presenca|Presença|-3|6|0;forca|Força|-3|6|0;resistencia|Resistência|-3|6|0', '',
      'pv|Pontos de vida|barra|6|6;pressagios|Presságios|contador|4|0;armadura|Nível de armadura|contador|3|0;miserias|Misérias do mundo|caixas|7|0',
      'classe|Classe;equipamento|Equipamento;prata|Prata|numero;pergaminhos|Pergaminhos'),
    iniciativa: { tipo: 'rolagem', rolagem: 'iniciativa', formula: '1d6+{mod}', ordem: 'maior', nota: 'O grupo também pode rolar 1d6 para saber qual lado começa.' },
    condicoes: '',
    turnos: 'Um d6 decide qual lado começa; se quiser, cada um rola Agilidade + 1d6.',
    observacoes: 'Presságio: maximizar dano, rerrolar um dado, reduzir dano em 1d6, anular crítico ou falha crítica, ou baixar a DR em 4. Não confirmado: lista de condições, dado inicial do fim do mundo e texto exigido pela licença de terceiros. Resistência é tradução livre de Toughness.'
  });

  // ---------- 20. Parada de d6, seis é sucesso (genérico) ----------

  // Mecânica genérica, sem nome nem texto de nenhuma editora.

  function contaSeis(forcado) {
    return function (res) {
      if (!res.grupos.length) return L('Nenhum dado', 'neutro', 'Monte a parada antes de rolar.');
      const umEm = function (papel) { return quantos(facesDe(grupo(res, papel)), igual(1)); };
      const notas = [];
      const estresse = umEm('estresse');
      if (estresse) notas.push('1 em dado de estresse: teste de pânico ou reação ao estresse.');
      if (forcado) {
        if (umEm('base')) notas.push(plural(umEm('base'), 'dado', 'dados') + ' base em 1: sofra dano ou estresse.');
        if (umEm('equipamento')) notas.push(plural(umEm('equipamento'), 'dado', 'dados') + ' de equipamento em 1: o bônus dele cai.');
      } else if (!res.total) notas.push('Dá para forçar: rerrole o que não for 6 nem 1.');
      const detalhe = notas.join(' ');
      if (res.total > 0) return L(plural(res.total, 'sucesso', 'sucessos'), estresse ? 'parcial' : 'sucesso', detalhe);
      return estresse ? L('Falha com pânico', 'desastre', detalhe) : L('Falha', 'falha', detalhe);
    };
  }
  const formulaSeis = '{base}d6>=6[base]+{pericia}d6>=6[pericia]+{equip}d6>=6[equipamento]+{estresse}d6>=6[estresse]';
  const varsSeis = function (base, per) {
    return [['base', 'Dados base (atributo)', base, 0, 10, 'atributo'], ['pericia', 'Dados de perícia', per, 0, 10, 'pericia'], ['equip', 'Dados de equipamento', 0, 0, 10, null], ['estresse', 'Dados de estresse', 0, 0, 10, 'recurso']];
  };
  sistema({
    id: 'conta_seis', nome: 'Parada de d6, seis é sucesso (genérico)', familia: 'parada de d6, conta seis', licenca: 'não se aplica (mecânica genérica)',
    fonte: null, dados: 'd6 d8 d10 d12 d66',
    rolagens: [
      rolagem('teste', 'Teste', formulaSeis, 'Cada 6 é um sucesso; um basta.', varsSeis(3, 1), contaSeis(false)),
      rolagem('forcar', 'Forçar (só os dados rerrolados)', formulaSeis, 'Role de novo o que não era 6 nem 1. Some com os sucessos da primeira rolagem e conte também os 1 que ficaram nela.', varsSeis(2, 1), contaSeis(true)),
      rolagem('panico', 'Pânico', '1d6+{mod}', '1d6 mais o estresse atual; consulte a tabela do seu jogo.', [mod(-10, 10, null, 'Estresse (menos o que o jogo descontar)')], neutro('Pânico')),
      rolagem('artefato', 'Dado de artefato', '1d{lados}>=6s10', '6 ou mais é sucesso, 10 ou mais vale dois.', [faces(8, [8, 10, 12])], function (res) {
        return res.total ? L(plural(res.total, 'sucesso', 'sucessos'), res.total > 1 ? 'critico' : 'sucesso') : L('Falha', 'falha');
      }),
      rolagem('d66', 'Tabela d66', 'd66', 'Um d6 é a dezena, o outro a unidade.', [], neutro('Tabela'))
    ],
    ficha: ficha('forca|Força|1|5|2;agilidade|Agilidade|1|5|2;raciocinio|Raciocínio|1|5|2;empatia|Empatia|1|5|2', '',
      'saude|Dano|caixas|5|0;estresse|Nível de estresse|contador|10|0;ar|Ar|contador|12|0;comida|Comida|contador|12|0;agua|Água|contador|12|0;municao|Munição|contador|12|0',
      'pericias|Perícias e níveis;talentos|Talentos;equipamento|Equipamento e bônus'),
    iniciativa: { tipo: 'cartas', formula: null, ordem: 'menor', baralho: '1a10', nota: 'Cartas de 1 a 10, sacadas uma vez no início do combate.' },
    condicoes: 'Quebrado;Faminto;Sedento;Exausto;Com frio',
    turnos: 'Agem do menor número para o maior. Uma ação lenta e uma rápida, ou duas rápidas.',
    observacoes: 'Forçar rerrola uma vez tudo o que não é 6 nem 1. Cada jogo muda detalhes: siga o seu livro.'
  });

  // ---------- 21. Ordem Paranormal ----------

  const modOrdem = mod(-10, 40, 'pericia', 'Treinamento e bônus');
  function ataqueOrdem(res, v) {
    const n = natural(res, 20), ameaca = n >= v.margem;
    if (v.cd === null) return L('Total ' + res.total, 'neutro', (ameaca ? 'O dado caiu na margem de ameaça: se acertar, é crítico. ' : '') + 'Informe a Defesa do alvo.');
    if (res.total < v.cd) return L('Errou', 'falha', 'Não alcançou a Defesa ' + v.cd + '.');
    return ameaca ? L('Acerto crítico', 'critico', n + ' natural na margem de ameaça. Multiplique os dados de dano da arma.') : L('Acertou', 'sucesso', 'Alcançou a Defesa ' + v.cd + '.');
  }
  sistema({
    id: 'ordem_paranormal', nome: 'Ordem Paranormal RPG', familia: 'parada de d20, maior dado', licenca: 'fechada (Jambô Editora / Cellbit)',
    fonte: 'https://caixinhaquantica.com/pericias-ordem-paranormal', dados: 'd4 d6 d8 d10 d12 d20',
    rolagens: [
      rolagem('pericia', 'Teste de perícia', '{atributo}d20kh1z2+{mod}', 'Rola um d20 por ponto do atributo e vale o maior. Com atributo 0, rola dois e vale o menor.', [['atributo', 'Valor do atributo', 1, 0, 10, 'atributo'], modOrdem, cd('DT', 50)], d20Simples('DT')),
      rolagem('ataque', 'Ataque', '{atributo}d20kh1z2+{mod}', 'Luta usa Força, Pontaria usa Agilidade. Crítico se o dado cair na margem de ameaça e acertar.', [['atributo', 'Força ou Agilidade', 1, 0, 10, 'atributo'], modOrdem, cd('Defesa', 60), ['margem', 'Margem de ameaça (menor número)', 20, 10, 20, null]], ataqueOrdem),
      rolagem('dano', 'Dano', '{n}d{lados}+{mod}', 'O dado varia pela arma ou ritual.', [qtd(1), faces(8), mod(-10, 30)], dano),
      rolagem('dano_critico', 'Dano crítico', '({n}*{mult})d{lados}+{mod}', 'Só os dados são multiplicados.', [qtd(1, 15), ['mult', 'Multiplicador de crítico', 2, 2, 6, null], faces(8), mod(-10, 30)], dano),
      rolagem('iniciativa', 'Iniciativa', '{atributo}d20kh1z2+{mod}', 'Perícia Iniciativa, com Agilidade.', [['atributo', 'Agilidade', 1, 0, 10, 'atributo'], modOrdem], neutro('Iniciativa'))
    ],
    ficha: ficha('agi|Agilidade|0|5|1;for|Força|0|5|1;int|Intelecto|0|5|1;pre|Presença|0|5|1;vig|Vigor|0|5|1',
      'acrobacia|Acrobacia|agi;crime|Crime|agi;furtividade|Furtividade|agi;iniciativa|Iniciativa|agi;pilotagem|Pilotagem|agi;pontaria|Pontaria|agi;reflexos|Reflexos|agi;atualidades|Atualidades|int;ciencias|Ciências|int;investigacao|Investigação|int;medicina|Medicina|int;ocultismo|Ocultismo|int;profissao|Profissão|int;sobrevivencia|Sobrevivência|int;tatica|Tática|int;tecnologia|Tecnologia|int;adestramento|Adestramento|pre;artes|Artes|pre;diplomacia|Diplomacia|pre;enganacao|Enganação|pre;intimidacao|Intimidação|pre;intuicao|Intuição|pre;percepcao|Percepção|pre;religiao|Religião|pre;vontade|Vontade|pre;atletismo|Atletismo|for;luta|Luta|for;fortitude|Fortitude|vig',
      'pv|Pontos de vida|barra|20|20;pe|Pontos de esforço|barra|2|2;san|Sanidade|barra|12|12;nex|NEX (%)|contador|99|5',
      'classe|Classe;origem|Origem;rituais|Rituais e elementos;amaldicoados|Itens amaldiçoados;defesa|Defesa|numero'),
    iniciativa: { tipo: 'rolagem', rolagem: 'iniciativa', formula: '{atributo}d20kh1z2+{mod}', ordem: 'maior' },
    condicoes: '',
    turnos: 'Iniciativa pela perícia Iniciativa, ordem decrescente. Ações padrão e de movimento (não confirmado).',
    observacoes: 'Treinamento: treinado +5, veterano +10 (NEX 35%), expert +15 (NEX 70%). Não confirmado: faixa de 0 a 5 dos atributos, estrutura do turno, regra de crítico (margem e multiplicador da arma), valores iniciais de PV, PE e Sanidade e lista de condições. A fonte é um guia de terceiros.'
  });

  // ---------- 22. 3DeT Victory ----------

  function detVictory(res, v) {
    const g = res.grupos[0];
    const vs = facesDe(g);
    const seis = quantos(vs, igual(6));
    const nota = seis ? plural(seis, 'crítico', 'críticos') + ': o atributo entrou de novo na soma. ' : '';
    if (vs.length && quantos(vs, igual(1)) === vs.length) return L('Falha crítica', 'desastre', 'Todos os dados em 1.');
    if (v.cd === null) return L('Total ' + res.total, seis ? 'critico' : 'neutro', nota + 'Informe a dificuldade ou compare com o oponente.');
    return res.total >= v.cd ? L(seis ? 'Sucesso crítico' : 'Sucesso', seis ? 'critico' : 'sucesso', nota + 'Alcançou ' + v.cd + '.') : L('Falha', 'falha', nota + 'Não alcançou ' + v.cd + '.');
  }
  const atributoDet = mod(0, 20, 'atributo', 'Atributo');
  const ganhos = function (id, nome) { return [id, nome, 1, 1, 3, null]; };
  sistema({
    id: '3det_victory', nome: '3DeT Victory', familia: 'd6 + atributo, crítico no 6', licenca: 'fechada (Jambô Editora)',
    fonte: 'https://paporpg.blogspot.com/2024/09/3det-victory.html', dados: 'd6',
    rolagens: [
      rolagem('teste', 'Teste', '{dados}d6c6:{mod}+{mod}', 'De 1 a 3 dados. Cada 6 soma o atributo de novo; todos em 1 é falha crítica.', [ganhos('dados', 'Dados (1, mais 1 por perícia ou ganho)'), atributoDet, cd('Dificuldade', 60)], detVictory),
      rolagem('ataque', 'Ataque contra defesa', '{dados}d6c6:{mod}[ataque]+{mod};{dados_defesa}d6c6:{resistencia}[defesa]+{resistencia}', 'Poder contra Resistência. A diferença é o dano.',
        [ganhos('dados', 'Dados de ataque'), mod(0, 20, 'atributo', 'Poder do atacante'), ganhos('dados_defesa', 'Dados de defesa'), ['resistencia', 'Resistência do defensor', 0, 0, 20, null]], function (res) {
          const defesa = res.partes && res.partes[1] ? Number(res.partes[1].total) : 0;
          const vs = facesDe(grupo(res, 'ataque'));
          const d = res.total - defesa;
          const nota = 'Ataque ' + res.total + ', defesa ' + defesa + '.';
          if (vs.length && quantos(vs, igual(1)) === vs.length) return L('Falha crítica no ataque', 'desastre', nota);
          if (d <= 0) return L('Defendido', 'falha', nota);
          return L(d + ' de dano', vs.indexOf(6) >= 0 ? 'critico' : 'sucesso', nota);
        })
    ],
    ficha: ficha('poder|Poder|0|5|1;habilidade|Habilidade|0|5|1;resistencia|Resistência|0|5|1', '',
      'pv|Pontos de vida|barra|5|5;pm|Pontos de mana|barra|5|5;pa|Pontos de ação|contador|5|1',
      'arquetipo|Arquétipo;pericias|Perícias;vantagens|Vantagens;desvantagens|Desvantagens'),
    iniciativa: { tipo: 'livre', formula: null, ordem: 'maior' }, condicoes: '',
    turnos: 'Não levantado na pesquisa: combine a ordem com a mesa.',
    observacoes: 'PV = Resistência x 5, PM = Habilidade x 5, PA = Poder. Gastar 1 PA cria um ganho ou remove uma perda. Não confirmado: iniciativa, condições, dano quando a defesa vence e a licença aberta citada pela Wikipedia. A fonte é uma resenha.'
  });

  // ---------- 23. Cypher ----------

  function cypher(res, v) {
    const n = natural(res, 20);
    const especial = { 17: '17 natural: +1 de dano.', 18: '18 natural: +2 de dano.', 19: '19 natural: +3 de dano ou efeito menor.', 20: '20 natural: +4 de dano ou efeito maior, e os pontos gastos voltam.' }[n] || '';
    if (n === 1) return L('Intrusão do mestre', 'desastre', '1 natural: o mestre complica a cena, sem dar XP.');
    if (v.dificuldade === null) return L('Vence dificuldade ' + Math.floor(n / 3), 'neutro', especial || 'Informe a dificuldade.');
    const final = Math.max(0, v.dificuldade - v.reducao);
    const conta = 'Dificuldade final ' + final + ', precisa de ' + final * 3 + '. ';
    if (n < final * 3) return L('Falha', 'falha', conta);
    return L(n >= 19 ? (n === 20 ? 'Sucesso com efeito maior' : 'Sucesso com efeito menor') : 'Sucesso', n >= 19 ? 'critico' : 'sucesso', conta + especial);
  }
  const varsCypher = [['dificuldade', 'Dificuldade', null, 0, 10, null], ['reducao', 'Níveis reduzidos (treino, recurso, Esforço)', 0, 0, 10, null]];
  sistema({
    id: 'cypher', nome: 'Cypher System', familia: 'd20 contra dificuldade x 3', licenca: 'Cypher System Open License',
    credito: 'This product is an independent production and is not affiliated with Monte Cook Games, LLC. It is published under the Cypher System Open License, found at http://csol.montecookgames.com. CYPHER SYSTEM and its logo are trademarks of Monte Cook Games, LLC in the U.S.A. and other countries. All Monte Cook Games characters and character names, and the distinctive likenesses thereof, are trademarks of Monte Cook Games, LLC.',
    fonte: 'https://callmepartario.github.io/og-csrd/og-cspg.html', dados: 'd6 d20 d100',
    rolagens: [
      rolagem('tarefa', 'Tarefa', '1d20', 'Precisa de 3 vezes a dificuldade final.', varsCypher, cypher),
      rolagem('recuperacao', 'Recuperação', '1d6+{mod}', 'Divida os pontos entre as reservas.', [['mod', 'Patamar', 1, 1, 6, null]], function (res) { return L('Recupera ' + plural(res.total, 'ponto', 'pontos'), 'neutro', 'Divida entre as reservas.'); }),
      rolagem('tabela', 'Cifra ou tabela', '1d100', 'Consulte a tabela.', [], neutro('Tabela')),
      rolagem('iniciativa', 'Iniciativa', '1d20', 'Tarefa de Velocidade contra a dificuldade dos inimigos.', varsCypher, cypher)
    ],
    ficha: ficha('potencia|Potência|0|30|10;velocidade|Velocidade|0|30|10;intelecto|Intelecto|0|30|10', '',
      'reserva_pot|Reserva de Potência|barra|10|10;reserva_vel|Reserva de Velocidade|barra|10|10;reserva_int|Reserva de Intelecto|barra|10|10;esforco|Esforço máximo|contador|6|1;rastro_dano|Rastro de dano|caixas|3|0;xp|Experiência|contador|100|0',
      'frase|Descritor, tipo e foco;patamar|Patamar|numero;vantagem_pot|Vantagem de Potência|numero;vantagem_vel|Vantagem de Velocidade|numero;vantagem_int|Vantagem de Intelecto|numero;cifras|Cifras;treinos|Treinos e especializações'),
    iniciativa: { tipo: 'rolagem', rolagem: 'iniciativa', formula: '1d20', ordem: 'maior', nota: 'Informe a dificuldade dos inimigos. Eles entram na ordem com 3 vezes o nível.' },
    condicoes: 'Prejudicado;Debilitado;Morto',
    turnos: 'Só os jogadores rolam. Quem vence a tarefa de Velocidade age antes dos inimigos.',
    observacoes: 'A dificuldade cai 1 por treino (2 por especialização), por recurso e por nível de Esforço. Esforço custa 3 pontos no primeiro nível e 2 em cada extra, menos a Vantagem. Rastro: uma reserva em 0 deixa prejudicado, duas debilitado, três morto. Não confirmado: a faixa das reservas é só sugestão de interface.'
  });

  // ---------- 24. Livre ----------

  function livreAbaixo(res, v) {
    if (v.alvo === null) return L('Tirou ' + res.total, 'neutro');
    return res.total <= v.alvo ? L('Sucesso', 'sucesso', 'Igual ou abaixo de ' + v.alvo + '.') : L('Falha', 'falha', 'Acima de ' + v.alvo + '.');
  }
  function livreSoma(res, v) { return v.cd === null ? L('Total ' + res.total, 'neutro') : porMargem(res.total, v.cd, 'dificuldade'); }
  const todos = [2, 3, 4, 6, 8, 10, 12, 20, 100];
  const modLivre = mod(-100, 100);
  const cdLivre = cd('Dificuldade (opcional)', 1000);
  sistema({
    id: 'livre', nome: 'Sistema livre', familia: 'genérico', licenca: 'não se aplica (configurado pelo mestre)', fonte: '',
    dados: 'd2 d3 d4 d6 d8 d10 d12 d20 d100 dF d66',
    rolagens: [
      rolagem('soma', 'Soma', '{n}d{lados}+{mod}', 'Soma contra a dificuldade, se houver.', [qtd(1, 50), faces(20, todos), modLivre, cdLivre], livreSoma),
      rolagem('vantagem', 'Fica com o maior', '2d{lados}kh1+{mod}', 'Rola dois e vale o maior.', [faces(20, todos), modLivre, cdLivre], livreSoma),
      rolagem('desvantagem', 'Fica com o menor', '2d{lados}kl1+{mod}', 'Rola dois e vale o menor.', [faces(20, todos), modLivre, cdLivre], livreSoma),
      rolagem('parada', 'Parada de sucessos', '{n}d{lados}>={minimo}', 'Conta os dados que alcançam o mínimo.', [qtd(5, 50), faces(6, todos), ['minimo', 'Mínimo para sucesso', 5, 1, 100, null], cd('Sucessos necessários (opcional)', 50)], function (res, v) {
        const conta = plural(res.total, 'sucesso', 'sucessos');
        if (v.cd === null) return L(conta, 'neutro');
        return res.total >= v.cd ? L('Sucesso', 'sucesso', conta + '.') : L('Falha', 'falha', conta + ', precisava de ' + v.cd + '.');
      }),
      rolagem('explosiva', 'Dados que explodem', '{n}d{lados}!+{mod}', 'A face máxima rola de novo e soma.', [qtd(1, 20), faces(6, todos), modLivre, cdLivre], livreSoma),
      rolagem('abaixo', 'Rolar abaixo', '1d{lados}', 'Igual ou abaixo do valor passa.', [faces(100, todos), alvo('Valor a não passar', 1000, 'atributo')], livreAbaixo),
      rolagem('fate', 'Dados Fate', '4dF+{mod}', 'De -4 a +4 mais o modificador.', [modLivre, cd('Oposição (opcional)', 100, undefined, -100)], livreSoma),
      rolagem('d66', 'Tabela d66', 'd66', 'Um d6 é a dezena, o outro a unidade.', [], neutro('Tabela')),
      rolagem('iniciativa', 'Iniciativa', '1d20+{mod}', 'O maior age primeiro.', [modLivre], neutro('Iniciativa'))
    ],
    ficha: ficha('corpo|Corpo|-100|1000|0;agilidade|Agilidade|-100|1000|0;mente|Mente|-100|1000|0;presenca|Presença|-100|1000|0', '',
      'pv|Vida|barra|10|10;energia|Energia|barra|10|10;marcas|Marcas|caixas|5|0', 'conceito|Conceito;notas|Notas'),
    iniciativa: { tipo: 'rolagem', rolagem: 'iniciativa', formula: '1d20+{mod}', ordem: 'maior' },
    condicoes: '',
    turnos: 'Configurável: iniciativa rolada, cartas ou holofote livre.',
    observacoes: 'Base para jogos não listados e criações da casa. O mestre pode escrever qualquer fórmula da notação de dados.'
  });

  // ---------- API ----------

  function obter(id) { return lista.find(function (s) { return s.id === id; }) || null; }

  // Completa o que faltar com o padrão da rolagem; o que não tiver padrão vira null.
  function completar(rol, vars) {
    const v = {};
    rol.vars.forEach(function (x) {
      const bruto = vars && typeof vars === 'object' && tem(vars, x.id) ? vars[x.id] : null;
      const n = bruto === null || bruto === undefined || bruto === '' ? NaN : Number(bruto);
      v[x.id] = Number.isFinite(n) ? n : x.padrao;
    });
    return v;
  }

  // O resultado pode vir de outro jogador pela rede, então uma forma inesperada cai em leitura neutra.
  function ler(sistemaId, rolagemId, resultado, vars) {
    const total = resultado && Number.isFinite(resultado.total) ? resultado.total : null;
    if (total === null) return L('Sem leitura', 'neutro');
    const s = obter(sistemaId);
    const rol = s && s.rolagens.find(function (r) { return r.id === rolagemId; });
    if (!rol || !Array.isArray(resultado.grupos)) return L('Total ' + total, 'neutro');
    try {
      const lido = LEITORES[s.id][rol.id](resultado, completar(rol, vars));
      lido.detalhe = lido.detalhe.trim();
      return lido;
    } catch (e) {
      return L('Total ' + total, 'neutro');
    }
  }

  // Tabelas [valor máximo da faixa, modificador].
  const TABELA_OD = [[3, -3], [5, -2], [8, -1], [12, 0], [14, 1], [16, 2], [18, 3], [Infinity, 4]];
  const TABELA_DW = [[3, -3], [5, -2], [8, -1], [12, 0], [15, 1], [17, 2], [Infinity, 3]];
  const ATRIBUTOS_DW = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

  function modificador(sistemaId, valor, atributoId) {
    const n = Number(valor);
    if (!Number.isFinite(n)) return 0;
    const s = obter(sistemaId);
    const daTabela = function (t) { return t.find(function (f) { return n <= f[0]; })[1]; };
    if (s && s.ficha.modDeAtributo === 'd20') return Math.floor((n - 10) / 2);
    if (sistemaId === 'olddragon2') return daTabela(TABELA_OD);
    if (sistemaId === 'pbta' && ATRIBUTOS_DW.indexOf(atributoId) >= 0) return daTabela(TABELA_DW);
    return n;
  }

  // O que a ficha já sabe para uma rolagem de iniciativa. Só entra o que o jogo soma de verdade.
  function iniciativaDaFicha(sistemaId, f) {
    const a = function (id) { return tem(f.atributos, id) ? modificador(sistemaId, f.atributos[id], id) : 0; };
    const p = function (id) { return Number(f.pericias[id]) || 0; };
    const meio = Math.floor((Number(f.outros.nivel) || 0) / 2);
    switch (sistemaId) {
      case 'dnd5e': return { mod: a('des') };
      case 'pf2e': return { mod: p('percepcao') + a('sab') };
      case 'tormenta20': return { mod: p('iniciativa') + a('des') + meio };
      case 'olddragon2': return { alvo: Math.max(Number(f.atributos.des) || 0, Number(f.atributos.sab) || 0) };
      case 'coc7e': return { des: Number(f.atributos.des) || 0 };
      case 'ordem_paranormal': return { atributo: a('agi'), mod: p('iniciativa') };
      case 'cyberpunk_red': return { mod: a('ref') };
      case 'mork_borg': return { mod: a('agilidade') };
      case 'shadowrun6': return { mod: a('rea') + a('int') };
      case 'wod_classico': return { mod: a('destreza') + a('raciocinio') };
      case 'genesys_swffg': return { verdes: a('presenca'), amarelos: 0 };
      default: return {};
    }
  }

  // Tocar num atributo ou numa perícia da ficha: qual rolagem abre e com quais valores.
  function rolagemDaFicha(sistemaId, f, tipo, id) {
    const s = obter(sistemaId), ini = (s.iniciativa || {}).rolagem;
    const rs = s.rolagens.filter(function (r) { return r.id !== ini; });
    const daOrigem = function (o) { return rs.find(function (r) { return r.vars.some(function (v) { return v.origem === o; }); }); };
    const varDe = function (r, o) { return r.vars.find(function (v) { return v.origem === o; }); };
    const vars = {};
    let r;
    if (tipo === 'atributo') {
      r = daOrigem('atributo') || daOrigem('pericia') || rs[0];
      const va = varDe(r, 'atributo') || varDe(r, 'pericia');
      if (va) vars[va.id] = va.id === 'alvo' ? f.atributos[id] : modificador(sistemaId, f.atributos[id], id);
      r.vars.forEach(function (x) { if (x.origem === 'pericia' && x !== va) vars[x.id] = 0; });
    } else {
      const valor = Number(f.pericias[id]) || 0;
      const per = s.ficha.pericias.find(function (x) { return x.id === id; });
      const atr = per && per.atributo && tem(f.atributos, per.atributo) ? modificador(sistemaId, f.atributos[per.atributo], per.atributo) : null;
      r = daOrigem('pericia') || daOrigem('atributo') || rs[0];
      const vp = varDe(r, 'pericia'), va = varDe(r, 'atributo');
      if (vp) {
        vars[vp.id] = sistemaId === 'tormenta20' ? valor + (atr || 0) + Math.floor((Number(f.outros.nivel) || 0) / 2) : valor;
        if (va && atr !== null) vars[va.id] = atr;
      } else if (va) vars[va.id] = va.opcoes ? valor : valor + (atr || 0);
    }
    return { id: r.id, vars: Object.assign(recursosDaFicha(r, f), vars) };
  }
  // O trilho de progresso do Ironsworn é anotado em marcas, 4 por caixa; a rolagem usa caixas.
  function recursosDaFicha(r, f) {
    const o = {};
    r.vars.forEach(function (v) {
      if (v.origem !== 'recurso') return;
      const id = tem(f.recursos, v.id) ? v.id : r.id === 'sanidade' ? 'san' : r.id; // no teste de Sanidade e no de Sorte o alvo é o próprio recurso
      if (tem(f.recursos, id)) o[v.id] = r.id === 'progresso' && id === 'progresso' ? Math.floor(f.recursos[id].v / 4) : f.recursos[id].v;
    });
    return o;
  }

  // Como se chega aos atributos na criação. Só entra o que é regra conhecida do jogo; nos outros a pessoa ajusta à mão.
  // livre: os valores podem ir para o atributo que a pessoa quiser. Sem isso, cada valor já nasce no seu atributo.
  function criacao(sistemaId) {
    const igual = function (n) { return n; };
    switch (sistemaId) {
      case 'dnd5e': return { padroes: [15, 14, 13, 12, 10, 8], sorteio: '4d6kh3', livre: true, converter: igual, rotulo: 'Sortear 4d6', nota: 'Os valores padrão já estão no que a classe mais usa. Se a mesa preferir, sorteie: cada um soma os três maiores de 4d6. Depois acrescente os bônus do antecedente.' };
      case 'olddragon2': return { sorteio: '3d6', livre: false, converter: igual, rotulo: 'Sortear 3d6', nota: 'Um sorteio de 3d6 para cada atributo, na ordem.' };
      case 'coc7e': return { passo: 5, padroes: [80, 70, 60, 60, 50, 50, 50, 40], padroesLivres: true, sorteio: { for: '3d6*5', con: '3d6*5', tam: '(2d6+6)*5', des: '3d6*5', apa: '3d6*5', int: '(2d6+6)*5', pod: '3d6*5', edu: '(2d6+6)*5' }, livre: false, converter: igual, rotulo: 'Sortear', nota: 'Os valores prontos já estão no que a ocupação mais usa, e dá para trocar entre si. Se a mesa preferir, sorteie: 3d6 vezes 5; Tamanho, Inteligência e Educação usam 2d6 mais 6, vezes 5. A Sorte sai nos dados quando a ficha nasce.' };
      case 'mork_borg': return { sorteio: '3d6', livre: false, converter: function (n) { return n <= 4 ? -3 : n <= 6 ? -2 : n <= 8 ? -1 : n <= 12 ? 0 : n <= 14 ? 1 : n <= 16 ? 2 : 3; }, rotulo: 'Sortear 3d6', nota: 'O resultado de 3d6 vira um valor de -3 a +3.' };
      case 'savage_worlds': return { passo: 2 };
      default: return null;
    }
  }

  // Tocar num ataque da ficha: qual rolagem abre com o número dele. null nos jogos em que o ataque não é um número só.
  function rolagemDeAtaque(sistemaId, valor) {
    if (valor === null || valor === undefined || valor === '' || !Number.isFinite(Number(valor))) return null;
    const s = obter(sistemaId), ini = (s.iniciativa || {}).rolagem, r = s.rolagens.find(function (x) { return x.id === 'ataque'; }) || s.rolagens.find(function (x) { return x.id !== ini; });
    const v = r && r.vars.find(function (x) { return x.id === 'mod' || x.id === 'parada' || x.id === 'alvo'; });
    if (!v || (r.id !== 'ataque' && r.vars.some(function (x) { return x !== v && x.origem === 'atributo'; }))) return null;
    const vars = {}; vars[v.id] = Number(valor);
    return { id: r.id, vars: vars };
  }

  const api = { rolagemDeAtaque: rolagemDeAtaque, criacao: criacao, lista: lista, obter: obter, ler: ler, modificador: modificador, iniciativaDaFicha: iniciativaDaFicha, rolagemDaFicha: rolagemDaFicha, recursosDaFicha: recursosDaFicha };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else raiz.Sistemas = api;
})(typeof window !== 'undefined' ? window : this);
