# Esquema de `sistemas.json`

Uma lista. Cada item:

```json
{
  "id": "dnd5e",
  "nome": "Dungeons & Dragons 5ª edição (SRD 5.2.1)",
  "familia": "d20",
  "licenca": "CC-BY-4.0",
  "fonte": "https://...",
  "confirmado": true,
  "dados": ["d4","d6","d8","d10","d12","d20","d100"],
  "rolagens": [
    { "nome": "Teste de atributo", "formula": "1d20+{mod}", "leitura": "soma contra dificuldade" },
    { "nome": "Vantagem", "formula": "2d20kh1+{mod}" }
  ],
  "resultado": { "tipo": "soma|sucessos|faixas|percentual|fate", "regras": "texto curto" },
  "ficha": {
    "atributos": [{ "id": "for", "nome": "Força", "min": 1, "max": 30 }],
    "pericias": [{ "id": "atletismo", "nome": "Atletismo", "atributo": "for" }],
    "recursos": [{ "id": "pv", "nome": "Pontos de vida", "tipo": "barra" }],
    "outros": ["Classe de armadura", "Proficiência"]
  },
  "turnos": "texto curto: iniciativa, ações por turno",
  "condicoes": ["Caído", "Envenenado"],
  "observacoes": "texto curto"
}
```
