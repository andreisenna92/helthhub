# Eva · guia de identidade (resumo)

Versão navegável: `/design/eva` no Clinova.

- **Quem é:** mascote oficial e assistente do Clinova. Sempre a mesma personagem, vinda da biblioteca `public/eva`.
- **Traços fixos:** estilo 3D; cabelos castanho-escuros, volumosos e ondulados, presos no alto; olhos verdes; óculos redondos roxos; jaleco branco sobre blusa roxa; folha verde no cabelo; símbolo Clinova discreto no jaleco.
- **Cores amostradas da arte:** roxo da blusa `#5C0C93`, verde da folha `#A1C90E`, cabelo `#2C1111`, jaleco `#FFFFFF`.
- **Referência aprovada:** `docs/eva/referencia-oficial.png` (não é publicada no site).

## Biblioteca de poses (public/eva)
| Arquivo | Pose | Estados que usam |
|---|---|---|
| eva-retrato.webp | Retrato principal | idle |
| eva-otimo.webp | Ótimo! (piscando, joinha) | greeting, happy, success |
| eva-hmm.webp | Hmm… (pensativa) | thinking, curious |
| eva-evolucao.webp | Aqui está sua evolução (tablet) | explaining |
| eva-conseguiu.webp | Conseguiu! | celebrating |
| eva-atencao.webp | Atenção! (megafone) | warning |
| eva-acolhe.webp | Você consegue! (coração) | sad (acolhimento) |
| eva-corpo.webp | Corpo inteiro | guia e telas de destaque |

Estados que dividem a mesma pose se diferenciam pela animação e pelo selo. Para mais expressões (por exemplo, uma triste de verdade) ou renders em alta resolução com fundo transparente, peça à ilustração e substitua os arquivos mantendo os nomes.

## Uso
`<EvaAssistant state="thinking" size={64} />`; estados: idle, greeting, thinking, explaining, happy, celebrating, warning, curious, sad, success.
