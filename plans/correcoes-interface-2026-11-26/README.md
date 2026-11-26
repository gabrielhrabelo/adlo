# Correções da auditoria de interface

Os nove achados da [auditoria inicial](../auditoria-interface-2026-11-26/README.md) foram tratados após autorização de implementação. O estilo monocromático e as funcionalidades existentes foram preservados.

| Achado | Alteração implementada | Validação |
| --- | --- | --- |
| Registros além dos primeiros 100 | Carregamento de todas as páginas da API; exibição em páginas de 50 itens, com total e controles anterior/próxima. A busca considera a coleção completa. | Base simulada de 121 clientes/processos; último cliente acessível, última página com 21 linhas, processo 121 encontrado pela busca. |
| Cadastro sem diálogo nativo e cortado em telas baixas | Componente CreateDialog usa showModal, bloqueio do fundo, retorno de foco, limite de altura e rolagem interna. | Tab não alcança a interface de fundo; botão de salvar alcançável em 390 × 600. |
| Escape durante salvamento | Cancelamento nativo e backdrop respeitam o estado de envio. | Escape e clique fora preservam o formulário pendente; sucesso fecha o diálogo. Falha mantém campos, exibe erro e permite fechar. |
| Navegação mobile oculta com foco | Sidebar fechada usa inert; menu aberto contém foco, bloqueia o fundo, fecha com Escape e devolve foco ao botão. Redimensionador disponível apenas em desktop. | Teclado, navegação entre páginas e transição mobile confirmados em Chromium. |
| Toolbar cortada | Controles reorganizam conforme a largura disponível; cabeçalhos e resumos crescem quando o texto quebra. | Nenhum controle cortado entre 360px e 1440px, incluindo 768px com sidebar. |
| Contraste | Textos secundários e placeholders usam o token muted existente em vez de cinzas claros. | Scanner de texto visível sem falhas nas quatro superfícies verificadas. |
| Busca inconsistente | Linhas, contagem e mensagem vazia usam a mesma coleção filtrada; Ctrl/Cmd+K foca a busca ativa e respeita diálogos e fundo inerte. | CPF com uma linha e contagem correta; mensagens vazias de clientes e processos; atalho confirmado. |
| Arraste da sidebar | Layout extraído de App; largura aplicada por requestAnimationFrame apenas à sidebar e ao main, com um commit de estado ao terminar. Removidas transições de width/margin-left; tratados pointercancel e lostpointercapture. | Arraste, cancelamento, setas do teclado e recolher/expandir confirmados. |
| Movimento reduzido e tokens | Neutralizado deslocamento de hover/press/drag nessa preferência; entradas usam fade; durações repetidas centralizadas e hover de card limitado a ponteiro fino. | Hover com transform none na preferência de movimento reduzido. |

## Evidência de performance

Mesmo ensaio sintético de 30 movimentos, com 300 cards, em Chromium desktop:

| Métrica | Auditoria inicial | Após correções |
| --- | --- | --- |
| Layouts | 126 | 30 |
| Tempo agregado de layout | 37,145ms | 11,724ms |
| Recálculos de estilo | 131 | 33 |
| Tempo agregado de tarefas | 7.267,553ms | 738,865ms |

Os números representam ensaios locais, sujeitos à variação e à sobrecarga da automação. Não são FPS nem garantia de desempenho em dispositivo físico. A causa corrigida é o trabalho adicional de React e das transições de layout durante cada movimento.

## Verificações

- 121 testes passaram, incluindo backend e testes existentes do frontend, executados com `node node_modules/tsx/dist/cli.mjs --test 'src/**/*.test.ts' 'web/tests/*.test.ts'`.
- TypeScript da raiz passou com `node node_modules/typescript/bin/tsc --noEmit`.
- Build de produção do frontend passou com `npm run build --prefix web`.
- Doze grupos de verificações de regressão no navegador passaram. API simulada, sem alteração de dados reais; nenhum erro de console ou falha de requisição no ensaio.
- Capturas em desktop/mobile foram inspecionadas. Contraste automatizado é verificação direcionada, não certificação WCAG completa. Safari, leitores de tela e aparelhos físicos não foram testados.

Dados: [resultados.json](resultados.json). Script: [validar.cjs](validar.cjs). Capturas: [quadro desktop](evidencias/quadro-1440.png), [quadro 768px](evidencias/quadro-768.png), [quadro mobile](evidencias/quadro-390.png), [cadastro em 390 × 600](evidencias/cadastro-processo-mobile-600.png), [menu mobile](evidencias/menu-mobile.png), [salvamento pendente](evidencias/cadastro-pendente-preservado.png).

Para repetir a validação, disponibilizar Vite em `http://127.0.0.1:5173`, Playwright e Chromium. Executar `ADLO_AUDIT_PLAYWRIGHT=/caminho/para/playwright node plans/correcoes-interface-2026-11-26/validar.cjs`. A variável aponta ao módulo já instalado; em instalações convencionais ela pode ser omitida. O script intercepta a API em `http://localhost:3333` e usa dados sintéticos.

Nenhuma migração de banco é necessária. Clientes e processos são carregados em páginas de 100 pela API e mantidos em memória para a busca local completa; a tabela renderiza 50 por vez.
