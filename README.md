# Távola, mesa de RPG online

Uma mesa de RPG no navegador: um mestre e até seis jogadores, cada um no seu aparelho (iPhone, iPad, Android ou computador). Não precisa de conta nem de instalação. "Távola" é um nome provisório.

**Jogar:** https://muscleaccessories-lab.github.io/mesa-de-rpg/

## O que tem na mesa

- **Sala com mestre:** o mestre abre a mesa e manda o convite por link ou código.
- **Turnos:** iniciativa, rodada, passar a vez, condições e relógios de perigo.
- **Chat geral e particular:** cada jogador tem uma conversa só com o mestre. Dá para mandar foto, imagem ou arquivo de até 4 MB (1,5 MB quando a conexão está pela reserva).
- **Dados 3D:** d4 a d100, Fate, dados narrativos, moeda, cartas e fórmulas próprias (`2d6+3`, `4d6kh3`, `6d10>=8`).
- **Criador de personagem:** 28 classes com miniatura própria, espécie, rosto, roupa, armas, efeitos e cores à escolha, e atributos sorteados à vista da mesa nos sistemas que usam sorteio.
- **Miniatura no tabuleiro:** o personagem montado fica em pé na casa, anda aos pulinhos e pode mudar de visual a qualquer hora.
- **Ficha editável com inventário:** itens, quantidade, peso e entrega para outro personagem.
- **Chamado de Cthulhu 7ª edição completo:** 28 ocupações com pontos de perícia, idade, contas de vida, magia, Sanidade, dano extra e movimento, armas, teste de Sanidade com a perda já descontada, 30 monstros e um resumo das regras para consultar na mesa.
- **Monstros e classes do mestre:** o mestre põe monstros prontos no mapa (escondidos até ele mostrar) ou cria os próprios, com miniatura, ataques e poderes, em qualquer sistema. Também cria classes ou ocupações, que aparecem para os jogadores na hora de montar o personagem.
- **Ataques na ficha:** acerto e dano a um toque, em todos os sistemas.
- **Mapa quadriculado:** cobre a mesa inteira em qualquer aparelho (30 x 30 casas, ajustável no Escudo), com peças, régua, marcador, névoa e imagem própria de fundo.
- **Som:** trilha do YouTube tocando para todos e efeitos sonoros, inclusive com o iPhone no modo silencioso (iOS 17 em diante; nos anteriores, com uma faixa muda). A aba Som tem **Testar o som** e a opção de respeitar o silencioso.
- **22 sistemas prontos,** mais o modo livre: D&D 5e, Pathfinder 2e, Tormenta20, Old Dragon 2, Chamado de Cthulhu, Vampiro, Ordem Paranormal, 3DeT Victory, Fate, PbtA, Blades in the Dark, Savage Worlds, Cyberpunk RED, Shadowrun e outros.

## Como jogar

1. O mestre toca em **Abrir uma mesa como mestre**, dá um nome e escolhe o sistema.
2. Manda o link do convite para os jogadores.
3. Cada jogador abre o link, escreve o nome e toca em **Sentar à mesa**.

A mesa fica guardada no aparelho do mestre. Ele precisa deixar a página aberta durante o jogo, e pode baixar uma cópia em **Escudo**.

## Como funciona

Site estático, sem servidor próprio e sem etapa de montagem. A cada publicação, aumente o número `?v=` em `index.html`, para nenhum aparelho misturar arquivos novos com antigos guardados.

| Arquivo | O que faz |
| --- | --- |
| `js/mesa.js` | Regras da mesa. Tudo é validado no aparelho do mestre, e cada jogador só recebe o que pode ver. |
| `js/rede.js` | Conexão direta entre os aparelhos (WebRTC), com servidores MQTT públicos para o encontro e como reserva. Tudo cifrado entre cada jogador e o mestre. |
| `js/dados.js` | Leitura e rolagem das fórmulas de dados. |
| `js/sistemas.js` | Ficha, rolagens e iniciativa de cada sistema. |
| `js/acervo.js` | Ocupações, monstros, armas, contas e resumo de regras do Chamado de Cthulhu, com textos próprios. |
| `js/dados3d.js`, `js/mapa.js`, `js/som.js` | Dados, mapa e som. |
| `js/sessao.js`, `js/guarda.js` | Sessão, arquivos e gravação no aparelho. |
| `js/boneco.js` | Miniaturas: peças por classe, limpeza do que chega pela rede e desenho em canvas. |
| `js/criaturas.js` | Figuras de monstro das miniaturas. |
| `js/criador.js` | Criador de personagem e troca de visual. |
| `js/bestiario.js` | Telas de monstros, classes, ataques, Sanidade e regras. |
| `js/app.js` | Telas. |

## Testes

```bash
node tests/run.cjs      # regras, dados e sistemas
node tests/e2e.cjs      # 1 mestre e 6 jogadores ao mesmo tempo
node tests/direta.cjs   # conexão direta com o servidor fora do ar
node tests/telas.cjs    # cada sistema na tela do iPhone
node tests/cthulhu.cjs  # investigador, monstros, classes, ataques e Sanidade
node tests/criador.cjs  # criador de personagem e miniaturas no tabuleiro
node tests/quadro.cjs   # quadriculado cobrindo a tela em iPhone, iPad e computador
node tests/som.cjs      # sons, modo silencioso e trilha no iPhone simulado
```

Todos menos o primeiro usam Playwright e um servidor MQTT local (`aedes` e `ws`; indique a pasta em `AEDES`).

## Créditos

- Regras de D&D: System Reference Document 5.2.1, © Wizards of the Coast LLC, [CC-BY-4.0](https://creativecommons.org/licenses/by/4.0/legalcode).
- Os créditos e avisos dos outros sistemas aparecem dentro da mesa, em **Escudo**. Os nomes pertencem aos seus donos; este projeto não é oficial de nenhum deles e não traz textos dos livros.
- Fonte Grenze Gotisch, licença OFL (`fontes/`). MQTT.js, licença MIT.
