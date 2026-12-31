/*
 * Motor de dados da mesa. Script clássico: define window.Dados no navegador e module.exports no Node.
 *
 * NOTAÇÃO (espaços são livres, maiúsculas e minúsculas tanto faz)
 *   Dados      NdX, dX, d%, d100, dF, d66 (duas casas), ids especiais (3dHAB)
 *   Variáveis  {mod}, {parada}d10, 1d{traco}, e contas na quantidade: ({parada}-{fome})d10
 *   Contas     + - * e parênteses, só com inteiros
 *   Manter     khN klN (maiores, menores), dhN dlN (descarta maiores, menores); sem N vale 1
 *   Explodir   !   repete enquanto sair a face máxima
 *              !o  uma única vez na face máxima
 *              !r  no 1 natural, rola mais um dado e subtrai, uma única vez
 *   Contar     >=N <=N >N <N =N conta sucessos
 *              fN    cada dado com valor até N cancela um sucesso (o grupo nunca fica abaixo de 0)
 *              sN    cada sucesso com valor N ou mais conta dobrado
 *              parN  cada par de dados que mostram N dá mais 2 sucessos (soma entre grupos)
 *   Somar      cN:V  cada dado que mostra N soma mais V
 *   d100       bN pN  N dezenas extras de bônus ou de penalidade; b e p juntos se anulam
 *   Sem dados  zN    se a quantidade for 0 ou menos, rola N dados e fica com o menor
 *   Papel      [nome] depois do dado: 1d12[esperanca]+1d12[medo]
 *   Escolher   maior(a, b), menor(a, b): maior(1d8!, 1d6!), menor(10, 1d6+{mod})
 *   Metade     metade(a), arredondada para baixo: 1d6+metade(1d4)
 *   Separar    ; rola junto sem somar: 1d6+{mod} ; 2d10[desafio]
 */
(function (raiz) {
  'use strict';

  const LIMITES = { dados: 100, lados: 1000, caracteres: 200, partes: 4, valor: 1000000, total: 1000000000 };

  function erro(texto) {
    const e = new Error(texto);
    e.name = 'ErroDeFormula';
    return e;
  }

  const tem = (obj, chave) => Object.prototype.hasOwnProperty.call(obj, chave);

  // ---------- Sorteio ----------

  function fonteCripto() {
    if (typeof globalThis !== 'undefined' && globalThis.crypto && globalThis.crypto.getRandomValues) return globalThis.crypto;
    if (typeof require === 'function') return require('crypto').webcrypto;
    throw erro('Este navegador não tem gerador seguro de números aleatórios.');
  }

  // Rejeita a sobra do intervalo de 32 bits, então toda face tem exatamente a mesma chance.
  function sortearSeguro(lados) {
    const cripto = fonteCripto();
    const teto = 4294967296 - (4294967296 % lados);
    const buf = new Uint32Array(1);
    do { cripto.getRandomValues(buf); } while (buf[0] >= teto);
    return (buf[0] % lados) + 1;
  }

  function criarSorteio(rng) {
    if (rng === undefined || rng === null) return sortearSeguro;
    if (typeof rng !== 'function') throw erro('O gerador de números precisa ser uma função.');
    return function (lados) {
      const r = Number(rng());
      const face = Number.isFinite(r) ? Math.floor(r * lados) + 1 : 1;
      return Math.min(lados, Math.max(1, face));
    };
  }

  // ---------- Dados especiais ----------

  function prepararEspeciais(especiais) {
    if (!especiais) return [];
    if (typeof especiais !== 'object') throw erro('Os dados especiais precisam ser um objeto.');
    return Object.keys(especiais).map(function (id) {
      const def = especiais[id];
      if (!/^d[A-Za-z][A-Za-z0-9_]{0,19}$/.test(id)) throw erro('Nome de dado especial inválido: use d seguido de letras, como dHAB.');
      if (!def || !Array.isArray(def.faces) || def.faces.length < 2 || def.faces.length > LIMITES.lados) {
        throw erro('O dado especial ' + id + ' precisa ter de 2 a ' + LIMITES.lados + ' faces.');
      }
      def.faces.forEach(function (face) {
        const boa = Array.isArray(face) && face.length <= 10 &&
          face.every(function (s) { return typeof s === 'string' && /^[a-z][a-z0-9_]{0,29}$/.test(s); });
        if (!boa) throw erro('O dado especial ' + id + ' tem uma face inválida.');
      });
      return { id: id, chave: id.toLowerCase(), nome: String(def.nome || id), faces: def.faces };
    }).sort(function (a, b) { return b.id.length - a.id.length; });
  }

  // ---------- Leitura da fórmula ----------

  function analisar(formula, vars, especiais, modoTeste) {
    if (typeof formula !== 'string') throw erro('A fórmula precisa ser um texto.');
    if (formula.length > LIMITES.caracteres) throw erro('A fórmula passou do limite de ' + LIMITES.caracteres + ' caracteres.');
    const s = formula.replace(/[\u2212\u2013\u2014]/g, '-').replace(/×/g, '*').replace(/≥/g, '>=').replace(/≤/g, '<=');
    if (!s.trim()) throw erro('Escreva uma fórmula, por exemplo 1d20+3.');
    const usadas = [];
    let i = 0;

    function pular() { while (i < s.length && /\s/.test(s[i])) i++; }
    function falhar(texto) {
      const trecho = s.slice(i, i + 12).trim();
      throw erro(texto || (trecho ? 'Não entendi "' + trecho + '" na posição ' + (i + 1) + ' da fórmula.' : 'A fórmula terminou antes da hora.'));
    }
    function casar(regex) {
      pular();
      regex.lastIndex = i;
      const m = regex.exec(s);
      if (m) i = regex.lastIndex;
      return m;
    }
    function exigir(ch) {
      pular();
      if (s[i] !== ch) falhar(i >= s.length ? 'Faltou "' + ch + '" na fórmula.' : undefined);
      i++;
    }

    function numero() {
      const m = casar(/\d+/y);
      if (!m) return null;
      if (m[0].length > 7 || Number(m[0]) > LIMITES.valor) throw erro('Número grande demais na fórmula.');
      return { t: 'num', v: Number(m[0]) };
    }

    function variavel() {
      pular();
      if (s[i] !== '{') return null;
      const m = casar(/\{\s*([A-Za-zÀ-ÿ_][A-Za-zÀ-ÿ0-9_]{0,39})\s*\}/y);
      if (!m) falhar('Variável mal escrita. Use o nome entre chaves, como {mod}.');
      const nome = m[1];
      if (usadas.indexOf(nome) < 0) usadas.push(nome);
      if (modoTeste) return { t: 'num', v: 2, daVar: true };
      const bruto = vars && typeof vars === 'object' && tem(vars, nome) ? vars[nome] : undefined;
      if (bruto === undefined || bruto === null || bruto === '') throw erro('Falta o valor de {' + nome + '}.');
      const v = typeof bruto === 'number' || typeof bruto === 'string' ? Number(bruto) : NaN;
      if (!Number.isInteger(v)) throw erro('O valor de {' + nome + '} precisa ser um número inteiro.');
      if (Math.abs(v) > LIMITES.valor) throw erro('O valor de {' + nome + '} é grande demais.');
      return { t: 'num', v: v, daVar: true };
    }

    // Valor de uma conta sem dados; null quando há dados dentro.
    function constante(no) {
      if (no.t === 'num') return no.v;
      if (no.t === 'par') return constante(no.a);
      if (no.t === 'neg') { const v = constante(no.a); return v === null ? null : -v; }
      if (no.t === 'bin') {
        const a = constante(no.a);
        const b = constante(no.b);
        if (a === null || b === null) return null;
        return no.op === '+' ? a + b : no.op === '-' ? a - b : a * b;
      }
      if (no.t === 'fn') {
        const vs = no.args.map(constante);
        if (vs.indexOf(null) >= 0) return null;
        if (no.nome === 'metade') return Math.floor(vs[0] / 2);
        return no.nome === 'maior' ? Math.max.apply(null, vs) : Math.min.apply(null, vs);
      }
      return null;
    }

    // Número que acompanha um modificador: dígitos, {variável} ou (conta).
    function argumento(padrao, comSinal) {
      pular();
      let sinal = 1;
      if (comSinal && s[i] === '-') { sinal = -1; i++; }
      let no = numero() || variavel();
      pular();
      if (!no && s[i] === '(') no = parenteses();
      if (!no) {
        if (padrao === undefined) falhar();
        return padrao;
      }
      const v = constante(no);
      if (v === null) throw erro('Um modificador de dado não pode depender de outra rolagem.');
      return sinal * v;
    }

    function parenteses() {
      exigir('(');
      const a = soma();
      exigir(')');
      return { t: 'par', a: a };
    }

    function escolha() {
      const m = casar(/(maior|menor|max|min|metade)\s*\(/iy);
      if (!m) return null;
      const args = [soma()];
      pular();
      if (/^metade/i.test(m[1])) { exigir(')'); return { t: 'fn', nome: 'metade', args: args }; }
      while (s[i] === ',') { i++; args.push(soma()); pular(); }
      exigir(')');
      if (args.length < 2) throw erro('Use pelo menos dois valores separados por vírgula, como maior(1d8!, 1d6!).');
      const nome = /^ma/i.test(m[1]) ? 'maior' : 'menor';
      return { t: 'fn', nome: nome, args: args };
    }

    function dado(qtdNo) {
      // s[i] é o "d"
      const inicio = i;
      const resto = s.slice(i).toLowerCase();
      const esp = especiais.find(function (e) {
        return resto.startsWith(e.chave) && !/[a-z0-9_]/.test(resto[e.chave.length] || '');
      });
      const no = { t: 'dado', dado: '', lados: 0, esp: null, mods: {}, papel: null, qtd: 1, zerado: false };
      if (esp) {
        i += esp.chave.length;
        no.esp = esp; no.dado = esp.id; no.lados = esp.faces.length;
      } else {
        i++;
        if (s[i] === '%') { i++; no.lados = 100; no.dado = 'd100'; }
        else if (/^f(?![a-z])|^f(?=kh|kl|dh|dl)/i.test(s.slice(i, i + 3))) { i++; no.lados = 3; no.dado = 'dF'; }
        else if (/[A-Za-z]/.test(s[i] || '')) {
          i = inicio;
          const nome = (/^[A-Za-z0-9_]{1,20}/.exec(s.slice(i)) || [''])[0];
          throw erro('Dado desconhecido: "' + nome + '". Use dados como d6, d20, dF ou d66.');
        } else {
          const lados = argumento(null);
          if (lados === null) throw erro('Faltou dizer quantos lados o dado tem, como em 1d6.');
          if (lados < 2) throw erro('O dado precisa ter pelo menos 2 lados.');
          if (lados > LIMITES.lados) throw erro('O dado pode ter no máximo ' + LIMITES.lados + ' lados.');
          no.lados = lados;
          no.dado = 'd' + lados;
        }
      }
      const qtd = qtdNo ? constante(qtdNo) : 1;
      if (qtd === null) throw erro('A quantidade de dados não pode depender de outra rolagem.');
      no.qtd = qtd;
      modificadores(no);
      return no;
    }

    function modificadores(no) {
      const m = no.mods;
      function por(chave, valor) {
        if (m[chave] !== undefined) throw erro('Modificador repetido no mesmo dado.');
        m[chave] = valor;
      }
      for (;;) {
        let r;
        if ((r = casar(/kh|kl|dh|dl/iy))) {
          const n = argumento(1);
          if (n < 1) throw erro('Manter ou descartar precisa de pelo menos 1 dado.');
          por('manter', { op: r[0].toLowerCase(), n: n });
        } else if ((r = casar(/!([or])?/iy))) {
          const tipo = (r[1] || '').toLowerCase();
          if (tipo === 'r') por('reverso', true); else por('explode', tipo === 'o' ? 'uma' : 'sempre');
        } else if ((r = casar(/>=|<=|>|<|=/y))) por('alvo', { op: r[0], n: argumento(undefined, true) });
        else if (casar(/par/iy)) por('par', argumento());
        else if (casar(/f/iy)) por('cancela', argumento(1));
        else if (casar(/s/iy)) por('dobra', argumento());
        else if (casar(/c/iy)) { const face = argumento(); exigir(':'); por('soma', { face: face, v: argumento(undefined, true) }); }
        else if (casar(/b/iy)) por('bonus', argumento(1));
        else if (casar(/p/iy)) por('penalidade', argumento(1));
        else if (casar(/z/iy)) por('zero', argumento(2));
        else break;
      }
      pular();
      if (s[i] === '[') {
        const r = casar(/\[\s*([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ0-9_ ]{0,19})\s*\]/y);
        if (!r) falhar('Rótulo de dado inválido. Use letras entre colchetes, como [fome].');
        no.papel = r[1].trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, '_');
      }

      const nomes = Object.keys(m);
      if (no.esp && nomes.length) throw erro('Dados especiais não aceitam modificadores.');
      if ((m.par !== undefined || m.cancela !== undefined || m.dobra !== undefined) && !m.alvo) {
        throw erro('Os modificadores f, s e par precisam de uma contagem de sucessos, como 5d10>=6f1.');
      }
      if (m.soma && m.alvo) throw erro('O modificador c não funciona junto com contagem de sucessos.');
      if (no.lados === 3 && no.dado === 'dF' && (m.explode || m.reverso)) throw erro('O dado dF não explode.');
      if (no.lados === 66 && (m.explode || m.reverso)) throw erro('O d66 não explode.');
      if (m.bonus !== undefined || m.penalidade !== undefined) {
        const b = m.bonus || 0;
        const p = m.penalidade || 0;
        if (no.lados !== 100 || no.qtd !== 1) throw erro('Bônus (b) e penalidade (p) só valem para um único d100, como 1d100b1.');
        if (b < 0 || p < 0 || b > 9 || p > 9) throw erro('Use de 0 a 9 dados de bônus ou de penalidade.');
        if (m.manter || m.explode || m.reverso) throw erro('Bônus e penalidade não combinam com manter ou explodir.');
        no.dezenas = b - p;
      }
      if (m.zero !== undefined && no.qtd <= 0) {
        if (m.zero < 1) throw erro('O modificador z precisa de pelo menos 1 dado.');
        no.qtd = m.zero;
        m.manter = { op: 'kl', n: 1 };
        no.zerado = true;
      }
      if (no.qtd < 0) throw erro('A quantidade de dados não pode ser negativa.');
    }

    function fator() {
      pular();
      if (s[i] === '-') { i++; return { t: 'neg', a: fator() }; }
      if (s[i] === '+') { i++; return fator(); }
      if (s[i] === '(' || s[i] === '{' || /[0-9mM]/.test(s[i] || '')) {
        const no = s[i] === '(' ? parenteses() : numero() || variavel() || escolha();
        if (!no) falhar();
        pular();
        return /[dD]/.test(s[i] || '') ? dado(no) : no;
      }
      if (/[dD]/.test(s[i] || '')) return dado(null);
      return falhar();
    }

    function produto() {
      let a = fator();
      pular();
      while (s[i] === '*') { i++; a = { t: 'bin', op: '*', a: a, b: fator() }; pular(); }
      return a;
    }

    function soma() {
      let a = produto();
      pular();
      while (s[i] === '+' || s[i] === '-') {
        const op = s[i];
        i++;
        a = { t: 'bin', op: op, a: a, b: produto() };
        pular();
      }
      return a;
    }

    const partes = [soma()];
    pular();
    while (s[i] === ';') { i++; partes.push(soma()); pular(); }
    if (i < s.length) falhar();
    if (partes.length > LIMITES.partes) throw erro('Use no máximo ' + LIMITES.partes + ' partes separadas por ponto e vírgula.');

    const pedidos = partes.reduce(function (n, p) { return n + contar(p); }, 0);
    if (pedidos > LIMITES.dados) throw erro('Role no máximo ' + LIMITES.dados + ' dados por vez.');
    return { partes: partes, pedidos: pedidos, variaveis: usadas };
  }

  function contar(no) {
    if (no.t === 'dado') return no.qtd + Math.abs(no.dezenas || 0);
    if (no.t === 'par' || no.t === 'neg') return contar(no.a);
    if (no.t === 'bin') return contar(no.a) + contar(no.b);
    if (no.t === 'fn') return no.args.reduce(function (n, a) { return n + contar(a); }, 0);
    return 0;
  }

  // ---------- Fórmula legível ----------

  function vazio(no) {
    return (no.t === 'dado' && no.qtd === 0) || (no.t === 'num' && no.daVar && no.v === 0);
  }

  function escreverDado(no) {
    const m = no.mods;
    let t = no.qtd + no.dado;
    if (no.dezenas) t += (no.dezenas > 0 ? 'b' : 'p') + Math.abs(no.dezenas);
    if (m.explode) t += m.explode === 'uma' ? '!o' : '!';
    if (m.reverso) t += '!r';
    if (m.manter) t += m.manter.op + m.manter.n;
    if (m.alvo) t += m.alvo.op + m.alvo.n;
    if (m.cancela !== undefined) t += 'f' + m.cancela;
    if (m.dobra !== undefined) t += 's' + m.dobra;
    if (m.par !== undefined) t += 'par' + m.par;
    if (m.soma) t += 'c' + m.soma.face + ':' + m.soma.v;
    return t + (no.papel ? '[' + no.papel + ']' : '');
  }

  function escrever(no) {
    if (no.t === 'num') return String(no.v);
    if (no.t === 'dado') return escreverDado(no);
    if (no.t === 'par') return '(' + escrever(no.a) + ')';
    if (no.t === 'neg') return '-' + escrever(no.a);
    if (no.t === 'fn') return no.nome + '(' + no.args.map(escrever).join(', ') + ')';
    if (no.op !== '*') {
      if (vazio(no.b)) return escrever(no.a);
      if (no.op === '+' && vazio(no.a)) return escrever(no.b);
      if (no.b.t === 'num' && no.b.v < 0) return escrever(no.a) + (no.op === '+' ? ' - ' : ' + ') + Math.abs(no.b.v);
    }
    return escrever(no.a) + ' ' + no.op + ' ' + escrever(no.b);
  }

  // ---------- Rolagem ----------

  const COMPARAR = {
    '>=': function (a, b) { return a >= b; },
    '<=': function (a, b) { return a <= b; },
    '>': function (a, b) { return a > b; },
    '<': function (a, b) { return a < b; },
    '=': function (a, b) { return a === b; }
  };

  function novaFace(v, extras) {
    return Object.assign({ v: v, mantido: true, explodiu: false, sucesso: null, simbolos: null }, extras);
  }

  function rolarFace(no, ctx) {
    if (no.dado === 'dF') return novaFace(ctx.sortear(3) - 2);
    if (no.dado === 'd66') {
      const a = ctx.sortear(6);
      const b = ctx.sortear(6);
      return novaFace(a * 10 + b, { partes: [a, b] });
    }
    const v = ctx.sortear(no.lados);
    if (no.esp) return novaFace(v, { simbolos: no.esp.faces[v - 1].slice() });
    if (no.lados === 100) return novaFace(v, { partes: [Math.floor((v % 100) / 10) * 10, v % 10] });
    return novaFace(v);
  }

  // Uma dezena por candidato, a mesma unidade para todos. 00 com 0 vale 100.
  function rolarComDezenas(no, ctx) {
    const unidade = ctx.sortear(10) - 1;
    const faces = [];
    for (let k = 0; k <= Math.abs(no.dezenas); k++) {
      const dezena = (ctx.sortear(10) - 1) * 10;
      faces.push(novaFace(dezena + unidade || 100, { mantido: false, partes: [dezena, unidade] }));
    }
    const melhor = faces.reduce(function (a, b) { return (no.dezenas > 0 ? b.v < a.v : b.v > a.v) ? b : a; });
    melhor.mantido = true;
    return faces.map(function (f) { return [f]; });
  }

  // Cada dado pedido vira uma corrente: ele mesmo mais os dados extras que gerou.
  function rolarCorrente(no, ctx) {
    const corrente = [rolarFace(no, ctx)];
    const m = no.mods;
    function extra(sinal) {
      if (ctx.sobra <= 0) { ctx.limite = true; return null; }
      ctx.sobra--;
      const f = rolarFace(no, ctx);
      f.extra = true;
      if (sinal < 0) f.sinal = -1;
      corrente.push(f);
      return f;
    }
    let atual = corrente[0];
    if (m.reverso && atual.v === 1) {
      atual.explodiu = Boolean(extra(-1));
    } else if (m.explode === 'uma') {
      if (atual.v === no.lados) atual.explodiu = Boolean(extra(1));
    } else if (m.explode) {
      while (atual && atual.v === no.lados) {
        const proximo = extra(1);
        atual.explodiu = Boolean(proximo);
        atual = proximo;
      }
    }
    return corrente;
  }

  const somarCorrente = function (c) { return c.reduce(function (n, f) { return n + f.v * (f.sinal || 1); }, 0); };

  function aplicarManter(correntes, manter) {
    const maiores = manter.op === 'kh' || manter.op === 'dl';
    const n = manter.op[0] === 'k' ? manter.n : correntes.length - manter.n;
    const ordem = correntes.map(function (c, k) { return { c: c, k: k, v: somarCorrente(c) }; });
    ordem.sort(function (a, b) { return (maiores ? b.v - a.v : a.v - b.v) || a.k - b.k; });
    ordem.slice(Math.max(0, n)).forEach(function (o) { o.c.forEach(function (f) { f.mantido = false; }); });
  }

  function rolarGrupo(no, ctx) {
    const m = no.mods;
    const grupo = { dado: no.dado, lados: no.lados, papel: no.papel, parte: ctx.parte, sinal: 1, total: 0, dados: [] };
    if (no.esp) { grupo.nome = no.esp.nome; ctx.narrativo = true; }
    if (no.zerado) grupo.semDados = true;
    if (m.alvo) { ctx.sucessos = true; grupo.brutos = 0; grupo.cancelados = 0; }
    if (no.qtd === 0) return { tot: 0, fixo: 0, gs: [] };

    let correntes = [];
    if (no.dezenas) {
      if (!grupo.papel) grupo.papel = no.dezenas > 0 ? 'bonus' : 'penalidade';
      correntes = rolarComDezenas(no, ctx);
    } else {
      for (let k = 0; k < no.qtd; k++) correntes.push(rolarCorrente(no, ctx));
      if (m.manter) aplicarManter(correntes, m.manter);
    }
    grupo.dados = [].concat.apply([], correntes);
    const mantidos = grupo.dados.filter(function (f) { return f.mantido; });
    let bonus = 0;

    if (no.esp) {
      mantidos.forEach(function (f) {
        f.simbolos.forEach(function (simb) {
          ctx.simbolos[simb] = (tem(ctx.simbolos, simb) ? ctx.simbolos[simb] : 0) + 1;
          if (simb === 'sucesso' || simb === 'triunfo') grupo.total++;
          if (simb === 'falha' || simb === 'desespero') grupo.total--;
        });
      });
    } else if (m.alvo) {
      grupo.dados.forEach(function (f) { f.sucesso = f.mantido && COMPARAR[m.alvo.op](f.v, m.alvo.n); });
      mantidos.forEach(function (f) {
        if (f.sucesso) grupo.brutos += m.dobra !== undefined && f.v >= m.dobra ? 2 : 1;
        if (m.cancela !== undefined && f.v <= m.cancela) grupo.cancelados++;
        if (m.par !== undefined && f.v === m.par) ctx.pares[m.par] = (ctx.pares[m.par] || 0) + 1;
      });
      grupo.total = Math.max(0, grupo.brutos - grupo.cancelados);
    } else {
      if (m.soma) bonus = m.soma.v * mantidos.filter(function (f) { return f.v === m.soma.face; }).length;
      if (m.soma) grupo.bonus = bonus;
      grupo.total = somarCorrente(mantidos) + bonus;
    }
    ctx.grupos.push(grupo);
    return { tot: grupo.total, fixo: bonus, gs: [grupo] };
  }

  function inverter(gs) { gs.forEach(function (g) { g.sinal = -g.sinal; }); }

  function descartar(gs) {
    gs.forEach(function (g) {
      g.descartado = true;
      g.dados.forEach(function (f) { f.mantido = false; if (f.sucesso !== null) f.sucesso = false; });
    });
  }

  function avaliar(no, ctx) {
    if (no.t === 'num') return { tot: no.v, fixo: no.v, gs: [] };
    if (no.t === 'par') return avaliar(no.a, ctx);
    if (no.t === 'dado') return rolarGrupo(no, ctx);
    if (no.t === 'neg') {
      const a = avaliar(no.a, ctx);
      inverter(a.gs);
      return { tot: -a.tot, fixo: -a.fixo, gs: a.gs };
    }
    if (no.t === 'fn' && no.nome === 'metade') {
      const r = avaliar(no.args[0], ctx), tot = Math.floor(r.tot / 2);
      return { tot: tot, fixo: tot - (r.tot - r.fixo), gs: r.gs };
    }
    if (no.t === 'fn') return avaliarEscolha(no, ctx);
    const a = avaliar(no.a, ctx);
    const b = avaliar(no.b, ctx);
    const gs = a.gs.concat(b.gs);
    if (no.op === '*') {
      const fixo = !b.gs.length ? a.fixo * b.tot : !a.gs.length ? b.fixo * a.tot : 0;
      return { tot: a.tot * b.tot, fixo: fixo, gs: gs };
    }
    if (no.op === '+') return { tot: a.tot + b.tot, fixo: a.fixo + b.fixo, gs: gs };
    inverter(b.gs);
    return { tot: a.tot - b.tot, fixo: a.fixo - b.fixo, gs: gs };
  }

  function avaliarEscolha(no, ctx) {
    const melhorDe = function (lista) {
      return lista.reduce(function (x, y) { return (no.nome === 'maior' ? y.tot > x.tot : y.tot < x.tot) ? y : x; });
    };
    const rs = no.args.map(function (a) { return avaliar(a, ctx); });
    const comDados = rs.filter(function (r) { return r.gs.length; });
    const escolhido = melhorDe(rs);
    const dono = escolhido.gs.length || !comDados.length ? escolhido : melhorDe(comDados);
    comDados.forEach(function (r) { if (r !== dono) descartar(r.gs); });
    // Quando um número fixo serve de teto ou piso, os dados continuam valendo e o ajuste entra em "fixo".
    const fixo = dono === escolhido ? escolhido.fixo : escolhido.tot - (dono.tot - dono.fixo);
    return { tot: escolhido.tot, fixo: fixo, gs: dono.gs };
  }

  function rolar(formula, opcoes) {
    const o = opcoes || {};
    const lida = analisar(formula, o.vars, prepararEspeciais(o.especiais), false);
    return executar(formula, lida, criarSorteio(o.rng));
  }

  function executar(formula, lida, sortear) {
    const ctx = {
      sortear: sortear, sobra: LIMITES.dados - lida.pedidos, limite: false,
      grupos: [], simbolos: {}, narrativo: false, sucessos: false, parte: 0, pares: {}
    };
    let bonusPares = 0;
    let tipo = 'soma';
    const partes = lida.partes.map(function (no, k) {
      ctx.parte = k;
      ctx.pares = {};
      ctx.sucessos = false;
      const r = avaliar(no, ctx);
      const extra = Object.keys(ctx.pares).reduce(function (n, face) { return n + 2 * Math.floor(ctx.pares[face] / 2); }, 0);
      bonusPares += extra;
      if (k === 0 && ctx.sucessos) tipo = 'sucessos';
      const total = r.tot + extra;
      if (!Number.isFinite(total) || Math.abs(total) > LIMITES.total) throw erro('O resultado ficou grande demais.');
      return { total: total + 0, fixo: r.fixo + 0 };
    });
    if (ctx.narrativo) tipo = 'narrativo';
    const resultado = {
      formula: formula,
      expr: lida.partes.map(escrever).join(' ; '),
      tipo: tipo,
      total: partes[0].total,
      grupos: ctx.grupos,
      simbolos: ctx.narrativo ? ctx.simbolos : null,
      fixo: partes[0].fixo,
      partes: partes
    };
    if (bonusPares) resultado.bonusPares = bonusPares;
    if (ctx.limite) resultado.limite = true;
    return resultado;
  }

  // Sem vars, confere só a escrita (cada variável vale 2). Com vars, confere também os valores.
  function validar(formula, vars, especiais) {
    try {
      const semVars = vars === undefined || vars === null;
      executar(formula, analisar(formula, vars, prepararEspeciais(especiais), semVars), function (lados) { return lados; });
      return { ok: true };
    } catch (e) {
      return { ok: false, erro: e && e.name === 'ErroDeFormula' ? e.message : 'Fórmula inválida.' };
    }
  }

  function variaveis(formula, especiais) {
    return analisar(formula, null, prepararEspeciais(especiais), true).variaveis;
  }

  const api = { rolar: rolar, validar: validar, variaveis: variaveis, LIMITES: Object.freeze(LIMITES) };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else raiz.Dados = api;
})(typeof window !== 'undefined' ? window : this);
