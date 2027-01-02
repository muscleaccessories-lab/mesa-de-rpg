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
- **Mesa em 3D:** seis lugares prontos (masmorra, taverna, cemitério, clareira, casarão de 1920 e hospital), com luz de tocha, sombra, névoa e poeira; personagens e os 22 monstros em pé, que andam, atacam, apanham e caem. Um dedo leva a câmera, dois aproximam e giram. O aparelho que não aguenta segue no mapa de cima, com as mesmas regras.
- **Monstros e classes do mestre:** o mestre põe monstros prontos no mapa (escondidos até ele mostrar) ou cria os próprios, com miniatura, ataques e poderes, em qualquer sistema. Também cria classes ou ocupações, que aparecem para os jogadores na hora de montar o personagem.
- **Ataques na ficha:** acerto e dano a um toque, em todos os sistemas.
- **Mapa quadriculado:** cobre a mesa inteira em qualquer aparelho (30 x 30 casas, ajustável no Escudo), com peças, régua, marcador, névoa e imagem própria de fundo.
- **Som:** trilha do YouTube tocando para todos e efeitos sonoros, inclusive com o iPhone no modo silencioso (iOS 17 em diante; nos anteriores, com uma faixa muda). A aba Som tem **Testar o som** e a opção de respeitar o silencioso.
- **Visual que acompanha o jogo:** D&D e os outros de fantasia ficam na mesa de madeira e latão; Chamado de Cthulhu e Blades in the Dark vão para os anos 1920; Ordem Paranormal, Vampiro, Shadowrun, Cyberpunk e Star Wars ficam com um visual escuro. O mestre pode trocar no Escudo.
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
| `js/cena3d.js`, `js/motor3d.js` | A mesa em 3D: câmera, luz, névoa, personagens. Só são baixados se o aparelho abrir o 3D; sem eles, `js/mapa.js` desenha o mapa de cima. |
| `js/cenarios.js` | As plantas dos lugares: paredes, portas, móveis e luzes, em texto curto. |
| `js/pecas3d.js`, `js/bichos3d.js` | Peças e monstros feitos com formas simples. |
| `arte/3d/` | Modelos prontos compactados (`.mesa`) e as fotos dos lugares. |
| `js/temas.js` | Qual visual cada sistema usa (fantasia, anos 1920 ou sombrio) e as cores que o mapa e os dados pintam. |
| `css/mesa.css`, `css/jogo.css` | O primeiro posiciona; o segundo dá o material: madeira, latão, esmalte, couro e papel. |
| `css/temas.css` | O que muda nos visuais dos anos 1920 e sombrio. |
| `arte/` | Botões, selo, moldura, moedas, dados, texturas e cena de entrada, já no tamanho de uso. `arte/anos20/` e `arte/sombrio/` têm as mesmas peças, com os mesmos nomes, nos outros visuais. |
| `arte/modelos/` | Os modelos 3D de onde essas figuras saem. |

## Refazer a arte

Cada peça da tela é um relevo com material próprio, fotografado de cima no Blender, sempre com a luz vindo do alto à esquerda. Para mudar uma cor ou criar outra peça:

```bash
cd arte/modelos && python -m venv v && . v/bin/activate && pip install bpy numpy scipy pillow fonttools brotli
mkdir -p trabalho/ft && python -c "from fontTools.ttLib import TTFont as T; f=T('../../fontes/grenze-gotisch-latin-700-normal.woff2'); f.flavor=None; f.save('trabalho/ft/gotisch.ttf')"
node glifos.cjs && node logo.cjs && node ficha.cjs   # desenhos de base (Playwright)
python botoes.py && python texturas.py && node cena.cjs
python objetos.py d4 d6 d8 d10 d12 d20 d100 logo capa larga
python final.py ../ && python nevoa.py ../t-nevoa.webp && python icone.py
# os outros visuais; letras.py recebe a pasta com os pacotes @fontsource das fontes (só para refazer as letras)
python letras.py ../../node_modules/@fontsource
for n in letreiro-1920:limelight estencil-800:estencil; do python -c "import sys; from fontTools.ttLib import TTFont as T; a,b=sys.argv[1].split(':'); f=T(f'../../fontes/{a}.woff2'); f.flavor=None; f.save(f'trabalho/ft/{b}.ttf')" $n; done
python temas.py anos20 && python final.py ../anos20/ out-anos20
python temas.py sombrio && python final.py ../sombrio/ out-sombrio
```

`python botoes.py bt-forte` refaz só uma peça. O letreiro traz o nome provisório: para trocar, `node logo.cjs "Outro nome"` e `python objetos.py logo`.

### O 3D

Os pacotes `arte/3d/*.mesa` saem dos modelos KayKit (CC0), baixados de github.com/KayKit-Game-Assets (Dungeon Remastered, Adventurers, Skeletons, Furniture Bits e Halloween Bits):

```bash
python3 -I arte/modelos/3d/monta.py <pasta com os cinco repositórios> arte/3d
# js/lib/three.min.js, com three 0.188.0 e esbuild
npx esbuild arte/modelos/3d/three-mesa.js --bundle --minify --format=iife --global-name=THREE --legal-comments=none --outfile=js/lib/three.min.js
# fotos dos botões de lugar
node arte/modelos/3d/miniaturas-dos-lugares.cjs
```

Endereço com `?mapa=2d` ou `?mapa=3d` força um dos dois mapas.

## Testes

```bash
node tests/run.cjs      # regras, dados e sistemas
node tests/e2e.cjs      # 1 mestre e 6 jogadores ao mesmo tempo
node tests/direta.cjs   # conexão direta com o servidor fora do ar
node tests/telas.cjs    # cada sistema na tela do iPhone
node tests/cthulhu.cjs  # investigador, monstros, classes, ataques e Sanidade
node tests/criador.cjs  # criador de personagem e miniaturas no tabuleiro
node tests/temas.cjs    # o visual acompanha o sistema em todos os aparelhos
node tests/quadro.cjs   # quadriculado cobrindo a tela em iPhone, iPad e computador
node tests/tresd.cjs    # a mesa em 3D; SO=iphone, ipad ou pc
node tests/som.cjs      # sons, modo silencioso e trilha no iPhone simulado
```

Todos menos o primeiro usam Playwright e um servidor MQTT local (`aedes` e `ws`; indique a pasta em `AEDES`).

## Créditos

Mesa em 3D: [three.js](https://threejs.org), licença MIT (`js/lib/three-LICENSE.txt`), e modelos de [Kay Lousberg](https://www.kaylousberg.com) (KayKit), em CC0. Os monstros, os móveis de 1920 e os do hospital foram feitos para a Távola.

- Regras de D&D: System Reference Document 5.2.1, © Wizards of the Coast LLC, [CC-BY-4.0](https://creativecommons.org/licenses/by/4.0/legalcode).
- Os créditos e avisos dos outros sistemas aparecem dentro da mesa, em **Escudo**. Os nomes pertencem aos seus donos; este projeto não é oficial de nenhum deles e não traz textos dos livros.
- Fontes Grenze, Grenze Gotisch, Limelight, Gupter, Big Shoulders Stencil, Barlow Semi Condensed e VT323, licença OFL (`fontes/`). As cinco últimas foram ajustadas em tamanho e, como a licença pede, renomeadas. A arte de `arte/` foi feita para este projeto. MQTT.js, licença MIT.
