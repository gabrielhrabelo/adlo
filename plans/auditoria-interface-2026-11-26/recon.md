# Reconhecimento da interface e movimento

Commit auditado: `f40801a`. Escopo: frontend React/TypeScript/Vite do ADLO, API simulada apenas para montar estados de interface. Código do produto permanece em leitura; arquivos desta auditoria ficam neste diretório.

Skills aplicadas: frontend-design-codex, animation-performance, emil-design-eng, improve-animations, animation-vocabulary e stageshow. Esta última é usada como lente de composição e legibilidade, sem converter o sistema em uma demonstração ou inserir componentes de uma interface fictícia.

Stack: React, CSS global, Lucide. Não há biblioteca de animação. Tokens existentes: `--ease: cubic-bezier(.23,1,.32,1)`, `--ink`, `--muted`, `--line`, `--paper`, paleta monocromática. Durações continuam em valores literais no CSS.

Personalidade: ferramenta de trabalho para escritório de advocacia; feedback discreto, resposta rápida e leitura dos dados têm prioridade. Remoção dos avatares de clientes e personalização das cores são decisões existentes a preservar.

| Superfície | Driver | Propriedades | Contexto e frequência |
| --- | --- | --- | --- |
| Sidebar desktop e área principal | CSS + estado React | width, margin-left, 180ms | Colapso ocasional; redimensionamento contínuo por pointermove |
| Sidebar mobile | Transform definido em media query; transition posteriormente sobrescrita | transform / width | Abertura ocasional; verificar estilo computado |
| Hover dos cards | CSS | transform, box-shadow, border-color, 160ms | Repetido dezenas de vezes ao dia |
| Botões | CSS | transform, background, sombras em alguns casos | Uso frequente; verificar mouse e teclado |
| Modais de cadastro | CSS keyframes | opacity, translateY, scale, 160–180ms | Abertura ocasional, com carregamento/validação |
| Diálogos nativos de edição e outras ações | CSS keyframes | opacity, translateY, scale, 180ms | Abertura ocasional; fechamento imediato |
| Toast | CSS keyframes | opacity, translateY, 200ms | Feedback de mutações repetidas |
| Spinner | CSS keyframes | rotate, 900ms linear | Durante requisições |
| Linhas decorativas do login | CSS keyframes | translateX/translateY, 29–51s linear | Tela ocasional, loops contínuos; escolha visual documentada no CSS |
| Menu de ações e abas de cliente | Estado/DOM | Troca imediata | Interações frequentes; ausência de animação pode ser adequada |
| Personalização do quadro | Estado/DOM | Expansão imediata e rotação instantânea de chevron | Uso ocasional |

Acessibilidade já existente: regras globais de movimento reduzido; spinner estático e linhas do login ocultas nessa preferência. Verificar o resultado computado em vez de pressupor ausência de suporte.

Auditoria de animações dividida em três revisões independentes, somente leitura: performance/interrupção; acessibilidade/interações; propósito/easing/origem/coesão. Validação visual e métricas do navegador conduzidas pela revisão principal.
