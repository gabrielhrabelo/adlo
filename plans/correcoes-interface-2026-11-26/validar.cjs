// Regression validation after interface fixes. API requests are fulfilled by synthetic fixtures.
// Outputs are confined to this audit directory; no build/install/source mutation.
const { chromium } = require(process.env.ADLO_AUDIT_PLAYWRIGHT || 'playwright');
const fs = require('node:fs');
const path = require('node:path');
const out = path.join(__dirname, 'evidencias');
const base = process.env.ADLO_AUDIT_URL || 'http://127.0.0.1:5173';
const report = { baseline: 'f40801a', phase: 'after-fixes', api: 'simulated', checks: {}, contrast: {}, layouts: {}, metrics: {}, consoleErrors: [], requestFailures: [] };
const clients = Array.from({ length: 121 }, (_, i) => ({ id: `c${i}`, nome: i === 0 ? 'Maria Aparecida de Oliveira e Silva' : i === 120 ? 'Cliente além da primeira página' : `Cliente de auditoria ${String(i + 1).padStart(3, '0')}`, cpfCnpj: i === 0 ? '123.456.789-09' : null, email: i === 0 ? 'maria.oliveira@example.com' : null, telefonePrincipal: '11999999999', ativo: true, totalProcessos: 1, createdAt: '2026-10-10T10:00:00Z', observacoes: 'Documentos iniciais recebidos para análise.', telefones: [{ tipo: 'CELULAR', numero: '11999999999' }] }));
const processes = clients.map((cliente, i) => ({ id: `p${i}`, clienteId: cliente.id, titulo: i === 0 ? 'Revisão de benefício previdenciário' : `Processo de auditoria ${i + 1}`, numeroProcesso: i === 0 ? 'PROTOCOLO/2026/123456' : String(1000 + i), area: i % 2 ? 'DPVAT' : 'INSS', status: i % 2 ? 'DOCUMENTACAO' : 'TRIAGEM', cliente, dataAbertura: '2026-10-10', createdAt: '2026-10-10T10:00:00Z', tribunal: 'TRF' }));
let heavy = false;
const statuses = ['TRIAGEM', 'DOCUMENTACAO', 'PROTOCOLO', 'EM_ANDAMENTO', 'AGUARDANDO', 'CONCLUIDO'];
function board() { return { id: 'b1', nome: 'Processos do escritório', colunas: statuses.map((status, index) => ({ id: `col${index}`, nome: ['Triagem', 'Documentação', 'Protocolo', 'Em andamento', 'Aguardando', 'Concluído'][index], ordem: index, status, cor: ['#6b7280', '#3b82f6', '#f59e0b', '#8b5cf6', '#ec4899', '#22c55e'][index], cards: Array.from({ length: heavy ? 50 : index < 2 ? 2 : 0 }, (_, j) => { const p = processes[(index * 50 + j) % processes.length]; return { id: `card-${index}-${j}`, colunaId: `col${index}`, titulo: p.titulo, ordem: j, processo: { ...p, proximoAgendamento: index === 0 && j === 0 ? { id: 'a1', titulo: 'Audiência', tipo: 'AUDIENCIA', dataHora: '2026-12-10T13:00:00Z' } : null } } }) })) } }
const appointments = [0, 1, 2].map(i => ({ id: `a${i}`, cliente: clients[i], processo: processes[i], processoId: processes[i].id, titulo: i === 0 ? 'Audiência' : 'Reunião', tipo: i === 0 ? 'AUDIENCIA' : 'COMPROMISSO', status: i === 2 ? 'CONCLUIDO' : 'PENDENTE', dataHora: `2026-12-${10 + i}T13:00:00Z`, createdAt: '2026-11-25T10:00:00Z' }));
let holdMutation = false, releaseMutation, mutationStarted;
let rejectMutation = false;
const requests = [];
async function fixtures(context) { await context.route('http://localhost:3333/**', async route => {
  const req = route.request(), url = new URL(req.url()), p = url.pathname;
  requests.push({ path: p, page: url.searchParams.get('page'), pageSize: url.searchParams.get('pageSize'), method: req.method() });
  let body;
  if (p === '/usuarios/me') body = { id: 'u1', nome: 'Gabriel Silva', email: 'gabriel@example.com', papel: 'ADVOGADO' };
  else if (p === '/boards') body = [{ id: 'b1', nome: board().nome, totalColunas: 6, totalCards: heavy ? 300 : 4 }];
  else if (p === '/boards/b1') body = board();
  else if (p === '/clientes' && req.method() === 'POST') { mutationStarted?.(); if (holdMutation) await new Promise(resolve => { releaseMutation = resolve }); if (rejectMutation) return route.fulfill({status:400,json:{message:'Não foi possível salvar o cliente.'}}); body = { id: 'created', ...req.postDataJSON(), ativo: true, totalProcessos: 0 }; }
  else if (p === '/clientes') { const n = Number(url.searchParams.get('page') || 1), size = Number(url.searchParams.get('pageSize') || 20); body = { items: clients.slice((n - 1) * size, n * size), total: clients.length }; }
  else if (/^\/clientes\/c\d+$/.test(p)) body = clients.find(c => p.endsWith(`/${c.id}`));
  else if (p === '/processos') { let list = processes; if (url.searchParams.get('clienteId')) list = list.filter(p => p.clienteId === url.searchParams.get('clienteId')); const n = Number(url.searchParams.get('page') || 1), size = Number(url.searchParams.get('pageSize') || 20); body = { items: list.slice((n - 1) * size, n * size), total: list.length }; }
  else if (/^\/processos\/p\d+$/.test(p)) body = processes.find(item => p.endsWith(`/${item.id}`));
  else if (p === '/agendamentos') body = { items: url.searchParams.get('clienteId') ? appointments.filter(a => a.cliente.id === url.searchParams.get('clienteId')) : appointments, total: url.searchParams.get('clienteId') ? 1 : appointments.length };
  else if (p.endsWith('/documentos')) body = { items: [{ id: 'd1', nomeArquivo: 'Laudo médico e documentação complementar.pdf', tipo: 'application/pdf', tamanhoBytes: 204800, dataUpload: '2026-11-25T14:00:00Z', enviadoPor: { id: 'u1', nome: 'Gabriel Silva' } }], total: 1 };
  else if (p.endsWith('/atendimentos')) body = { items: [{ id: 'n1', assunto: 'Conferência da documentação', conteudo: 'Recebemos os documentos iniciais do cliente.\nAguardamos os comprovantes para concluir a análise e definir os próximos passos.', canal: 'PRESENCIAL', ocorridoEm: '2026-11-25T14:00:00Z', createdAt: '2026-11-25T14:00:00Z', usuario: { id: 'u1', nome: 'Gabriel Silva' }, processo: null }], total: 1 };
  else if (p === '/auth/logout') return route.fulfill({ status: 204 });
  else throw new Error(`Unmocked API route ${req.method()} ${p}`);
  return route.fulfill({ json: body });
}) }
async function shot(page, name) { await page.screenshot({ path: path.join(out, `${name}.png`), animations: 'disabled' }); fs.writeFileSync(path.join(__dirname,'resultados.json'),JSON.stringify(report,null,2)); console.log('capture:',name); }
async function styles(page, selector) { return page.locator(selector).first().evaluate(el => { const s = getComputedStyle(el), r = el.getBoundingClientRect(); return { selector: el.className, rect: { x: r.x, y: r.y, width: r.width, height: r.height }, transition: s.transition, transform: s.transform, animation: s.animation, color: s.color, background: s.backgroundColor, fontSize: s.fontSize, fontWeight: s.fontWeight } }) }
async function layout(page, label) { report.layouts[label] = await page.evaluate(() => {
 const clipped = [...document.querySelectorAll('button,input,select')].filter(el => el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })).flatMap(el => { const r = el.getBoundingClientRect(); let p = el.parentElement; while (p && p !== document.body) { const s = getComputedStyle(p); if (['hidden','clip'].includes(s.overflowX)) { const pr = p.getBoundingClientRect(); if (r.right > pr.right + 2 || r.left < pr.left - 2) return [{ tag: el.tagName, text: el.getAttribute('aria-label') || el.textContent.trim().slice(0, 80), ancestor: p.className, right: r.right, ancestorRight: pr.right }]; } p = p.parentElement } return [] });
 return { width: innerWidth, height: innerHeight, documentWidth: document.documentElement.scrollWidth, pageOverflow: document.documentElement.scrollWidth > innerWidth, clippedControls: clipped.slice(0, 20) };
}) }
async function contrast(page, label) { report.contrast[label] = await page.evaluate(() => {
 function rgba(s) { const n = s.match(/[\d.]+/g)?.map(Number); return n && n.length >= 3 ? [n[0],n[1],n[2],n[3] ?? 1] : [255,255,255,1] }
 function blend(f,b) { return [0,1,2].map(i=>f[i]*f[3]+b[i]*(1-f[3])).concat(1) }
 function lum(c) { const s=c.slice(0,3).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4});return s[0]*.2126+s[1]*.7152+s[2]*.0722 }
 const findings=[];
 for(const el of document.querySelectorAll('body *')) {
  if(!el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}) || el.closest('[disabled],.sr-only,svg'))continue;
  const direct=[...el.childNodes].filter(n=>n.nodeType===Node.TEXT_NODE).map(n=>n.textContent).join(' ').trim();if(!direct)continue;
  const r=el.getBoundingClientRect();if(!r.width||!r.height||r.bottom<0||r.top>innerHeight||r.right<0||r.left>innerWidth)continue;
  const s=getComputedStyle(el);const chain=[];for(let p=el;p;p=p.parentElement)chain.unshift(rgba(getComputedStyle(p).backgroundColor));let bg=[255,255,255,1];for(const c of chain)bg=blend(c,bg);const fg=blend(rgba(s.color),bg),a=lum(fg),b=lum(bg),ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05),size=parseFloat(s.fontSize),bold=parseInt(s.fontWeight)>=700,threshold=size>=24||(size>=18.66&&bold)?3:4.5;
  if(ratio+0.01<threshold)findings.push({text:direct.slice(0,100),selector:el.className||el.tagName,color:s.color,background:bg.slice(0,3),fontSize:size,ratio:Number(ratio.toFixed(2)),required:threshold});
 }
 return { count:findings.length, examples:findings.slice(0,25) };
}) }

const assert = require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true});
 try {
 const context=await browser.newContext({viewport:{width:1440,height:1000},locale:'pt-BR',timezoneId:'America/Sao_Paulo'});
 await fixtures(context);
 await context.addInitScript(()=>localStorage.setItem('adlo.session',JSON.stringify({token:'audit-token'})));
 const page=await context.newPage();
 page.on('pageerror',e=>report.consoleErrors.push(e.message));
 page.on('requestfailed',r=>report.requestFailures.push({url:r.url(),error:r.failure()?.errorText}));
 await page.goto(`${base}/#clientes`);
 await page.getByRole('link',{name:clients[0].nome,exact:true}).waitFor();
 assert.equal(await page.locator('tbody tr').count(),50);
 assert.equal(await page.locator('.list-toolbar>span').innerText(),'121 clientes');
 assert(requests.some(r=>r.path==='/clientes'&&r.page==='2'));
 await page.getByRole('button',{name:'Próxima página',exact:true}).click();
 await page.getByRole('button',{name:'Próxima página',exact:true}).click();
 assert.equal(await page.locator('tbody tr').count(),21);
 await page.getByRole('link',{name:clients[120].nome,exact:true}).waitFor();
 assert(await page.getByRole('button',{name:'Próxima página',exact:true}).isDisabled());
 report.checks.clientPagination={total:121,lastPageRows:21,canReachLastClient:true};
 const clientSearch=page.getByRole('textbox',{name:'Buscar clientes'});
 await clientSearch.fill('além da primeira');
 assert.equal(await page.locator('tbody tr').count(),1);
 await clientSearch.fill('123.456.789-09');
 assert.equal(await page.locator('.list-toolbar>span').innerText(),'1 clientes');
 await clientSearch.fill('sem-resultados-abc');
 assert.match(await page.locator('tbody').innerText(),/Nenhum cliente encontrado/);
 await shot(page,'clientes-busca-vazia');
 await clientSearch.fill('');
 await page.getByRole('button',{name:'Novo cliente',exact:true}).focus();
 await page.keyboard.press('Control+k');
 assert.equal(await clientSearch.evaluate(e=>document.activeElement===e),true);
 report.checks.clientSearch={counterMatches:true,searchesAllPages:true,emptyMessage:true,shortcut:true};
 await contrast(page,'clientes-desktop');await shot(page,'clientes-desktop');
 await page.getByRole('button',{name:'Novo cliente',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:'Novo cliente',exact:true});await dialog.waitFor();
 assert.equal(await page.evaluate(()=>getComputedStyle(document.body).overflow),'hidden');
 for(let i=0;i<12;i++) { await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>!!document.activeElement.closest('.sidebar,.main-area')),false); }
 await shot(page,'cadastro-cliente');await page.keyboard.press('Escape');
 assert.equal(await page.locator('dialog[open]').count(),0);
 assert.equal(await page.evaluate(()=>document.activeElement.textContent.trim()),'Novo cliente');
 report.checks.creationDialog={native:true,backgroundNotFocusable:true,escapeCloses:true,returnsFocus:true};
 holdMutation=true;
 await page.getByRole('button',{name:'Novo cliente',exact:true}).click();
 await page.getByLabel('Nome completo',{exact:true}).fill('Cliente da validação');
 const started=new Promise(r=>{mutationStarted=r});
 await page.getByRole('button',{name:'Cadastrar cliente',exact:true}).click();await started;
 await page.keyboard.press('Escape');assert.equal(await page.locator('dialog[open]').count(),1);
 await page.mouse.click(3,3);assert.equal(await page.locator('dialog[open]').count(),1);
 assert(await page.getByRole('button',{name:'Cancelar',exact:true}).isDisabled());
 await shot(page,'cadastro-pendente-preservado');releaseMutation();holdMutation=false;
 await page.getByRole('status').filter({hasText:'Cliente cadastrado com sucesso'}).waitFor();
 assert.equal(await page.locator('dialog[open]').count(),0);
 report.checks.pendingSave={escapeBlocked:true,backdropBlocked:true,closesAfterSuccess:true};
 await page.getByRole('button',{name:'Fechar aviso',exact:true}).click();
 rejectMutation=true;
 await page.getByRole('button',{name:'Novo cliente',exact:true}).click();
 await page.getByLabel('Nome completo',{exact:true}).fill('Cliente para testar erro');
 await page.getByRole('button',{name:'Cadastrar cliente',exact:true}).click();
 await page.getByRole('alert').filter({hasText:'Não foi possível salvar o cliente.'}).waitFor();
 assert.equal(await page.locator('dialog[open]').count(),1);
 assert.equal(await page.getByLabel('Nome completo',{exact:true}).inputValue(),'Cliente para testar erro');
 await page.keyboard.press('Escape');assert.equal(await page.locator('dialog[open]').count(),0);
 rejectMutation=false;report.checks.failedSave={keepsFields:true,showsError:true,canCloseAfterFailure:true};

 await page.getByRole('button',{name:'Processos',exact:true}).click();
 await page.getByRole('heading',{name:'Processos',exact:true}).waitFor();
 const processSearch=page.getByRole('textbox',{name:'Buscar processos'});
 assert.equal(await page.locator('.list-toolbar>span').innerText(),'121 processos');
 await processSearch.fill('Processo de auditoria 121');
 assert.equal(await page.locator('tbody tr').count(),1);
 await processSearch.fill('sem-resultados-abc');assert.match(await page.locator('tbody').innerText(),/Nenhum processo encontrado/);
 await processSearch.fill('');await shot(page,'processos-desktop');await contrast(page,'processos-desktop');
 report.checks.processPagination={total:121,searchesAllPages:true,emptyMessage:true};
 await page.setViewportSize({width:390,height:600});
 await page.getByRole('button',{name:'Novo processo',exact:true}).click();
 const processDialog=page.getByRole('dialog',{name:'Novo processo',exact:true});await processDialog.waitFor();
 await page.waitForTimeout(220);
 const bounds=await processDialog.boundingBox();assert(bounds.y>=0&&bounds.y+bounds.height<=600);
 assert.equal(await processDialog.locator('select').first().locator('option').count(),123);
 await page.getByRole('button',{name:'Criar processo',exact:true}).scrollIntoViewIfNeeded();
 const saveBounds=await page.getByRole('button',{name:'Criar processo',exact:true}).boundingBox();assert(saveBounds.y+saveBounds.height<=600);
 await shot(page,'cadastro-processo-mobile-600');await page.keyboard.press('Escape');
 report.checks.shortViewport={dialogInViewport:true,saveButtonReachable:true,allClientsAvailable:true};
 await page.setViewportSize({width:390,height:844});
 assert.equal(await page.locator('.sidebar').evaluate(e=>e.inert),true);
 await page.getByRole('button',{name:'Abrir navegação',exact:true}).focus();
 for(let i=0;i<4;i++){await page.keyboard.press('Shift+Tab');assert.equal(await page.evaluate(()=>!!document.activeElement.closest('.sidebar')),false)}
 await page.getByRole('button',{name:'Abrir navegação',exact:true}).click();
 await page.getByRole('dialog',{name:'Navegação do escritório'}).waitFor();
 for(let i=0;i<9;i++){await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>!!document.activeElement.closest('.sidebar')),true)}
 await shot(page,'menu-mobile');await page.keyboard.press('Escape');
 assert.equal(await page.locator('.sidebar-open').count(),0);
 assert.equal(await page.evaluate(()=>document.activeElement.getAttribute('aria-label')),'Abrir navegação');
 await page.getByRole('button',{name:'Abrir navegação',exact:true}).click();
 await page.getByRole('button',{name:'Quadro',exact:true}).click();
 await page.locator('.kanban-column').first().waitFor();
 assert.equal(await page.locator('.sidebar-open').count(),0);
 report.checks.mobileNavigation={hiddenInert:true,focusContained:true,escapeCloses:true,focusRestored:true,navigationCloses:true};
 for(const width of [360,390,760,768,1024,1440]) {
  await page.setViewportSize({width,height:844});await page.waitForTimeout(250);
  const clipped=await page.locator('.toolbar-actions').evaluate(el=>{const boundary=el.closest('.board-section').getBoundingClientRect();return [...el.querySelectorAll('button,input,select')].map(c=>({name:c.getAttribute('aria-label')||c.textContent.trim(),r:c.getBoundingClientRect()})).filter(({r})=>r.right>boundary.right||r.left<boundary.left).map(c=>c.name)});
  assert.deepEqual(clipped,[],`clipped toolbar at ${width}`);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await shot(page,`quadro-${width}`);
 }
 report.checks.responsiveToolbar={widths:[360,390,760,768,1024,1440],clippedControls:0};
 await contrast(page,'quadro-desktop');
 await page.emulateMedia({reducedMotion:'reduce'});await page.locator('.process-card').first().hover();
 assert.equal(await page.locator('.process-card').first().evaluate(e=>getComputedStyle(e).transform),'none');
 report.checks.reducedMotion={hoverTransform:'none'};
 await page.emulateMedia({reducedMotion:'no-preference'});
 const cdp=await context.newCDPSession(page);await cdp.send('Performance.enable');
 async function metrics(){const r=await cdp.send('Performance.getMetrics');return Object.fromEntries(r.metrics.map(m=>[m.name,m.value]))}
 async function measure(label){const before=await metrics();const r=await page.locator('.sidebar-resizer').boundingBox();await page.mouse.move(r.x+r.width/2,250);await page.mouse.down();await page.mouse.move(r.x+85,250,{steps:30});await page.mouse.up();await page.waitForTimeout(240);const after=await metrics();report.metrics[label]={cards:await page.locator('.process-card').count(),layoutCount:after.LayoutCount-before.LayoutCount,layoutDurationMs:(after.LayoutDuration-before.LayoutDuration)*1000,recalcStyleCount:after.RecalcStyleCount-before.RecalcStyleCount,taskDurationMs:(after.TaskDuration-before.TaskDuration)*1000}}
 await measure('sidebar-resize-4-cards');heavy=true;await page.reload();await page.locator('.process-card').nth(299).waitFor();await measure('sidebar-resize-300-cards');heavy=false;
 assert.equal(await page.locator('.sidebar').evaluate(e=>getComputedStyle(e).transitionDuration),'0s');
 await page.getByRole('button',{name:'Recolher menu lateral'}).click();
 assert.equal(await page.locator('.sidebar').evaluate(e=>e.getBoundingClientRect().width),72);
 await page.getByRole('button',{name:'Expandir menu lateral'}).click();
 const widthBeforeKey=Number(await page.locator('.sidebar-resizer').getAttribute('aria-valuenow'));await page.locator('.sidebar-resizer').focus();await page.keyboard.press('ArrowLeft');
 assert.equal(await page.locator('.sidebar-resizer').getAttribute('aria-valuenow'),String(widthBeforeKey-12));

 const handleBounds=await page.locator('.sidebar-resizer').boundingBox();
 await page.evaluate(()=>window.addEventListener('pointerdown',e=>window.__resizePointerId=e.pointerId,{once:true}));
 await page.mouse.move(handleBounds.x+7,250);await page.mouse.down();await page.mouse.move(handleBounds.x+20,250,{steps:4});
 await page.evaluate(()=>window.dispatchEvent(new PointerEvent('pointercancel',{pointerId:window.__resizePointerId})));
 const cancelledWidth=await page.locator('.sidebar').evaluate(e=>e.style.width);
 await page.mouse.move(handleBounds.x+80,250,{steps:4});await page.mouse.up();
 assert.equal(await page.locator('.sidebar').evaluate(e=>e.style.width),cancelledWidth);
 report.checks.sidebar={noLayoutTransition:true,collapseWorks:true,keyboardResizeWorks:true,pointerCancelStopsResize:true};

 await page.setViewportSize({width:390,height:844});await page.evaluate(()=>location.hash='agendamentos');
 await page.getByText(clients[0].nome,{exact:true}).waitFor();assert(await page.locator('.appointments-page .page-heading').evaluate(e=>e.getBoundingClientRect().height<220));await shot(page,'agendamentos-mobile');
 await page.getByRole('button',{name:`Editar agendamento de ${clients[0].nome}`,exact:true}).click();await shot(page,'edicao-agendamento-mobile');await page.keyboard.press('Escape');
 await page.evaluate(()=>location.hash='clientes/c0/documentos');await page.getByRole('heading',{name:clients[0].nome,exact:true}).waitFor();await shot(page,'documentos-mobile');await contrast(page,'cliente-detalhe');
 assert.deepEqual(report.consoleErrors,[]);assert.deepEqual(report.requestFailures,[]);
 for(const [label,result] of Object.entries(report.contrast))assert.equal(result.count,0,`${label}: ${JSON.stringify(result.examples)}`);
 report.checks.contrast={visibleTextFailures:0};
 fs.writeFileSync(path.join(__dirname,'resultados.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify({checks:report.checks,metrics:report.metrics,contrast:report.contrast,consoleErrors:report.consoleErrors},null,2));
 } finally { await browser.close() }
})().catch(error=>{console.error(error);process.exitCode=1});
