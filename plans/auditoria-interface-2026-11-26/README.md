# Auditoria de interface e movimento — ADLO

Atualização: os achados foram implementados e revalidados em uma etapa posterior autorizada. Consulte o [resultado das correções](../correcoes-interface-2026-11-26/README.md). O conteúdo abaixo registra o diagnóstico original do commit auditado.

Commit analisado: `f40801a`, em 26/11/2026. Auditoria concluída; implementação e planos detalhados ainda não iniciados. Código do produto preservado. Somente os arquivos deste diretório foram escritos.

Foram aplicadas as seis skills solicitadas: frontend-design-codex, animation-performance, emil-design-eng, improve-animations, animation-vocabulary e stageshow. A revisão preserva a identidade monocromática, a ausência de avatares e o caráter de ferramenta de trabalho. Stageshow serviu como lente de composição e legibilidade, sem transformar o aplicativo em uma demonstração fictícia.

## Achados confirmados

A prioridade considera impacto, frequência e esforço provável. “After” descreve o resultado recomendado, ainda não implementado.

| # | Prioridade | Categoria | Local | Before | After | Why |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Alta | Dados e navegação | `web/src/api.ts:258–262`, `web/src/App.tsx:368–371` | Clientes e processos carregam apenas a página 1, com 100 registros. Com total simulado de 121, aparecem 100, sem navegação para os demais. | Paginação acessível, total correto e busca compatível com o conjunto completo. | Registros existentes ficam inacessíveis pelas listas; a busca local também os omite. |
| 2 | Alta | Acessibilidade e layout | `web/src/App.tsx:386–387`, `web/src/styles.css` | Modais de cadastro não têm semântica de diálogo nem contenção de foco. Tab alcança a navegação ao fundo. Em 390 × 600, o formulário chega a y=625 e corta o rodapé. | Aplicar o padrão de diálogo nativo já usado na edição, com foco contido, retorno ao acionador e rolagem interna em telas baixas. | O fluxo de cadastro deve permanecer operável por teclado e com os botões visíveis. |
| 3 | Média | Interrupção de operação | `web/src/App.tsx:164–174,386–387` | Escape fecha o cadastro enquanto a requisição de salvar ainda está pendente, embora Cancelar e fechar respeitem o estado de salvamento. | Um único critério de fechamento para teclado, botões e backdrop durante a operação. | A interface desaparece antes da resposta, deixando o usuário sem contexto sobre o envio. |
| 4 | Alta | Navegação mobile | `web/src/App.tsx:349–362`, `web/src/styles.css:4,16` | Sidebar fechada continua recebendo foco: Shift+Tab alcança redimensionador, Sair e Agendamentos fora da tela. Escape não fecha o menu aberto. A transição computada é de width, sobrescrevendo a de transform do mobile. | Remover controles ocultos da navegação por teclado; administrar foco e Escape ao abrir/fechar; preservar a transição correta por modo. | A posição visual, o foco e o estado do menu precisam concordar. |
| 5 | Alta | Responsividade | `web/src/App.tsx:375`, regras de toolbar em `web/src/styles.css` | A 768px, filtro e atualização do quadro são cortados. O filtro chega a x=822,75 com limite visível x=744; rolar as colunas não o recupera. | Reorganizar a toolbar conforme a largura disponível, incluindo o espaço ocupado pela sidebar. | Ações essenciais ficam inacessíveis mesmo sem overflow horizontal da página. |
| 6 | Média | Legibilidade | `web/src/styles.css:2,23` e estilos de textos secundários | Rótulos e metadados têm contrastes calculados de 2,61:1 a 3,54:1; cabeçalhos de tabela chegam a 4,29:1. | Ajustar tokens de texto secundário para leitura de texto normal, mantendo a hierarquia e a paleta. | Dados como número de processo não devem depender de cinzas claros demais. |
| 7 | Média | Busca e estados vazios | `web/src/App.tsx:168,368–371` | Busca por CPF mostra uma linha e contador “0 clientes”. Busca sem resultados deixa tbody vazio, sem mensagem. Ctrl+K na tela de clientes não foca a busca. | Derivar linhas, contador e vazio da mesma coleção filtrada; conectar a busca ativa ao atalho. | O resultado da consulta deve ser coerente e explicável. |
| 8 | Média | Performance e interrupção | `web/src/App.tsx:55,359,363`, `web/src/styles.css:16,18` | Cada pointermove do redimensionador atualiza estado no App, enquanto width e margin-left têm transições de 180ms. O custo cresce com o quadro. Não há finalização em pointercancel. | Evitar interpolação de layout durante o arraste, reduzir a área de renderização afetada e tratar cancelamento. | Reflow é necessário para alterar a largura real, mas a transição contínua e a renderização ampla adicionam trabalho e atraso. |
| 9 | Baixa | Movimento reduzido e coesão | `web/src/styles.css:2,5` | Movimento reduzido encurta a duração, mas mantém o deslocamento de 1px no hover do card; durações estão espalhadas em literais. | Neutralizar deslocamento nessa preferência e consolidar os valores existentes em tokens. | É acabamento: não foi reproduzido problema de hover persistente no toque nem impacto funcional desse deslocamento. |

## Evidências e reprodução

- **Cadastros:** abrir Novo cliente e pressionar Tab repetidamente; o foco chega à navegação de fundo. Abrir Novo processo em 390 × 600 mostra o rodapé cortado. [Cadastro desktop](evidencias/cadastro-cliente-desktop.png), [cadastro em tela baixa](evidencias/cadastro-processo-mobile-600.png).
- **Salvamento:** com resposta simulada pendente, pressionar Escape fecha o formulário. [Durante o envio](evidencias/cadastro-salvando.png), [após Escape](evidencias/cadastro-escape-durante-save.png).
- **Sidebar:** com menu mobile fechado, focar Abrir navegação e pressionar Shift+Tab; controles ocultos recebem foco. Abrir o menu e pressionar Escape o deixa aberto. [Foco oculto](evidencias/menu-fechado-foco-oculto.png), [após Escape](evidencias/menu-mobile-apos-escape.png).
- **Toolbar:** testar quadro em 768px com sidebar desktop. [Quadro 768px](evidencias/quadro-768.png). Comparação: [760px](evidencias/quadro-760.png), [390px](evidencias/quadro-390.png).
- **Busca:** usar CPF de um cliente existente e depois um termo ausente. [Contagem divergente](evidencias/clientes-busca-cpf.png), [resultado vazio](evidencias/clientes-busca-vazia.png).
- **Demais superfícies:** [agendamentos](evidencias/agendamentos-mobile.png), [edição de agendamento](evidencias/edicao-agendamento-mobile.png), [documentos](evidencias/documentos-mobile.png), [notas](evidencias/notas-mobile.png), [histórico](evidencias/historico-mobile.png), [login](evidencias/login-desktop.png).

## Performance: evidência e limite

Uma sequência automatizada de 30 movimentos do redimensionador, no Chromium desktop, produziu:

| Quadro simulado | Layouts | Tempo agregado de layout | Recálculos de estilo | Tempo agregado de tarefas |
| --- | --- | --- | --- | --- |
| 4 cards | 50 | 15,524ms | 95 | 551,240ms |
| 300 cards | 126 | 37,145ms | 131 | 7.267,553ms |

Esses valores são deltas de métricas do navegador durante um ensaio sintético, não tempo por frame nem FPS de um dispositivo real. A duração agregada inclui tarefas de JavaScript e efeitos do ensaio. Em conjunto com o código, indicam crescimento do trabalho durante o arraste; não demonstram isoladamente frames perdidos em celulares. Não há indicação para adicionar will-change indiscriminadamente nem substituir a largura funcional por scale, que distorceria conteúdo.

## Cobertura das oito categorias de movimento

| Categoria | Resultado |
| --- | --- |
| Propósito e frequência | Feedback discreto combina com o sistema. Linhas decorativas do login são decisão documentada; não foram tratadas como defeito. |
| Easing e duração | Token principal já usa cubic-bezier(.23,1,.32,1). Não foi encontrado ease-in ativo inadequado. Sobrescrita da transição mobile incluída no achado 4. |
| Física e origem | Sem scale(0). Origem central dos modais é adequada; menus instantâneos não precisam de origem de escala. |
| Interrupção | Arraste com transições de layout e limpeza incompleta no achado 8. Não foi confirmada reinicialização indevida da animação do toast. |
| Performance | Causa e ensaio registrados no achado 8. Nenhum transition: all ativo identificado; o valor computado all com duração zero é padrão do navegador. |
| Acessibilidade | Foco, menu, contraste e movimento reduzido nos achados 2, 4, 6 e 9. Login reduzido oculta decoração; spinner deixa de girar. |
| Coesão e tokens | Manter identidade atual; unificar comportamento de cadastros com edição e consolidar durações. |
| Oportunidades adicionais | Nenhuma nova animação prioritária. Corrigir navegação, foco e transição existente tem mais valor que adicionar entradas decorativas. |

Vocabulário aplicado ao inventário: slide in na navegação lateral; scale in e fade nos modais; loop no login e spinner; press/tap feedback nos botões. Os termos descrevem as superfícies existentes, sem propor novas animações.

## Validação e limites

Revisão de código com três auditorias paralelas, depois confirmação dos achados. Navegação automatizada e inspeção de capturas entre 360px e 1440px, incluindo altura de 600px; teclado, Escape, foco, preferência de movimento reduzido e respostas pendentes. API inteiramente simulada: nenhum dado real foi criado ou alterado. Não houve erros de console ou falhas de requisição no ensaio final. A checagem TypeScript da raiz com --noEmit --incremental false passou.

O scanner de contraste usa cores computadas e geometria, com inspeção dos casos; não constitui certificação WCAG completa. Suas contagens incluem ocorrências repetidas, e páginas cobertas por modais não devem ser somadas como defeitos distintos. Controles de colunas fora da área inicial de rolagem horizontal foram descartados como falsos positivos; o corte da toolbar foi confirmado separadamente. Não foram validados leitor de tela, Safari ou desempenho em aparelho físico. Não foram executados build, instalações, formatação ou novos testes de backend nesta etapa.

Dados completos: [resultados.json](resultados.json), [confirmações pontuais](probes.json), [reconhecimento](recon.md). Scripts: [auditoria](audit.cjs), [provas pontuais](probes.cjs). Para repetir, ajustar o caminho do Playwright e disponibilizar o servidor Vite em 127.0.0.1:5173; os scripts interceptam a API em localhost:3333.

Ordem recomendada para uma próxima etapa: cadastros e navegação mobile; paginação e busca; toolbar e contraste; arraste da sidebar; acabamento de movimento. Conforme improve-animations, a seleção dos achados precede a elaboração dos planos detalhados. Nenhum commit ou push foi feito nesta auditoria.
