import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Agendamentos } from './Agendamentos'
import { PersonalizarQuadro } from './PersonalizarQuadro'
import { ClienteDetalhes } from './ClienteDetalhes'
import { ClientActions } from './ClientActions'
import { clientHref, readClientRoute, readPage } from './clientNavigation'
import { EditarCadastro, type CadastroEmEdicao } from './EditarCadastro'
import { isValidNumeroProcesso } from './validation'
import { clearSession, readSession, saveSession, SESSION_CHANGED, SESSION_KEY } from './authSession'
import { api, ApiError, type BoardDetail, type BoardSummary, type ClienteResumo, type ProcessoListItem, type UserProfile } from './api'
import { BriefcaseBusiness, CalendarDays, Check, ChevronRight, Clock3, FileText, LayoutGrid, LoaderCircle, LogOut, Menu, MoreHorizontal, Plus, Pencil, Settings2, RefreshCw, Search, SlidersHorizontal, Users, X, PanelLeftClose, PanelLeftOpen, GripVertical } from 'lucide-react'


function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Não foi possível concluir a solicitação.'
}

function App() {
  const [token, setToken] = useState(() => readSession()?.token ?? null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [boards, setBoards] = useState<BoardSummary[]>([])
  const [boardId, setBoardId] = useState('')
  const [board, setBoard] = useState<BoardDetail | null>(null)
  const [boardSettings, setBoardSettings] = useState<{ columnId: string | null; adding?: boolean } | null>(null)
  const [clients, setClients] = useState<ClienteResumo[]>([])
  const [processes, setProcesses] = useState<ProcessoListItem[]>([])
  const [page, setPage] = useState(readPage)
  const [clientRoute, setClientRoute] = useState(readClientRoute)
  const [listQuery, setListQuery] = useState('')
  const [editing, setEditing] = useState<CadastroEmEdicao | null>(null)
  const [workspaceLoading, setWorkspaceLoading] = useState(false)
  const [boardLoading, setBoardLoading] = useState(false)
  const [loginLoading, setLoginLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loginError, setLoginError] = useState('')
  const [pageError, setPageError] = useState('')
  const [formError, setFormError] = useState('')
  const [processNumberError, setProcessNumberError] = useState('')
  const [processTitleError, setProcessTitleError] = useState('')
  const [processClientError, setProcessClientError] = useState('')
  const [processDateError, setProcessDateError] = useState('')
  const [clientNameError, setClientNameError] = useState('')
  const [clientEmailError, setClientEmailError] = useState('')
  const [clientPhoneError, setClientPhoneError] = useState('')
  const [query, setQuery] = useState('')
  const [areaFilter, setAreaFilter] = useState<'TODAS' | 'INSS' | 'DPVAT'>('TODAS')
  const [modal, setModal] = useState<'process' | 'client' | null>(null)
  const [processTitle, setProcessTitle] = useState('')
  const [clientId, setClientId] = useState('')
  const [area, setArea] = useState<'INSS' | 'DPVAT'>('INSS')
  const [mobileNav, setMobileNav] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [sidebarWidth, setSidebarWidth] = useState(252)
  const [clientName, setClientName] = useState('')
  const [clientEmail, setClientEmail] = useState('')
  const [clientPhone, setClientPhone] = useState('')
  const [processNumber, setProcessNumber] = useState('')
  const [processDate, setProcessDate] = useState(new Date().toISOString().slice(0, 10))
  const [dragging, setDragging] = useState<string | null>(null)
  const [busyCard, setBusyCard] = useState<string | null>(null)
  const [notice, setNotice] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const searchRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (token && page === 'clients' && clientRoute) return
    const titles = { kanban: board?.nome ? `${board.nome} · Quadro` : 'Quadro', processes: 'Processos', clients: 'Clientes', appointments: 'Agendamentos' }
    document.title = `${token ? titles[page] : 'Entrar'} | ADLO`
  }, [token, page, clientRoute, board?.nome])

  useEffect(() => {
    const navigate = () => { setPage(readPage()); setClientRoute(readClientRoute()); setMobileNav(false) }
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [])

  useEffect(() => {
    setFormError('')
    setProcessNumberError('')
    setProcessTitleError('')
    setProcessClientError('')
    setProcessDateError('')
    setClientNameError('')
    setClientEmailError('')
    setClientPhoneError('')
  }, [modal])

  const resetWorkspace = useCallback(() => {
    setToken(null)
    setProfile(null)
    setBoard(null)
    setBoardId('')
    setBoards([])
    setClients([])
    setProcesses([])
    setEditing(null)
    setBoardSettings(null)
    setModal(null)
    setPageError('')
  }, [])

  const logout = useCallback(() => {
    const session = readSession()
    clearSession()
    resetWorkspace()
    if (session?.refreshToken) void api.logout(session.refreshToken).catch(() => {})
  }, [resetWorkspace])

  useEffect(() => {
    const sync = () => {
      const session = readSession()
      if (session) setToken(session.token)
      else resetWorkspace()
    }
    const storageChanged = (event: StorageEvent) => { if (event.key === SESSION_KEY || event.key === null) sync() }
    window.addEventListener(SESSION_CHANGED, sync)
    window.addEventListener('storage', storageChanged)
    return () => { window.removeEventListener(SESSION_CHANGED, sync); window.removeEventListener('storage', storageChanged) }
  }, [resetWorkspace])

  const handleApiError = useCallback((error: unknown) => {
    if (error instanceof ApiError && error.status === 401) {
      logout()
      return
    }
    setPageError(errorMessage(error))
  }, [logout])

  useEffect(() => {
    if (!token) return
    let cancelled = false
    setWorkspaceLoading(true)
    setPageError('')
    Promise.all([api.profile(token), api.boards(token)])
      .then(async ([user, boardList]) => {
        const [clientPage, processPage] = await Promise.all([api.allClients(token, user.id), api.processes(token)])
        if (cancelled) return
        setProfile(user)
        setBoards(boardList)
        setClients(clientPage.items)
        setProcesses(processPage.items)
        setBoardId(current => boardList.some(item => item.id === current) ? current : boardList[0]?.id ?? '')
      })
      .catch(error => { if (!cancelled) handleApiError(error) })
      .finally(() => { if (!cancelled) setWorkspaceLoading(false) })
    return () => { cancelled = true }
  }, [token, reloadKey, handleApiError])

  useEffect(() => {
    if (!token || !boardId) { setBoard(null); return }
    let cancelled = false
    setBoardLoading(true)
    setPageError('')
    setBoard(null)
    api.board(token, boardId)
      .then(detail => { if (!cancelled) setBoard(detail) })
      .catch(error => { if (!cancelled) handleApiError(error) })
      .finally(() => { if (!cancelled) setBoardLoading(false) })
    return () => { cancelled = true }
  }, [token, boardId, reloadKey, handleApiError])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey && !event.metaKey && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        searchRef.current?.focus()
      }
      if (event.key === 'Escape') setModal(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const allCards = useMemo(() => board?.colunas.flatMap(column => column.cards) ?? [], [board])
  const filteredColumns = useMemo(() => board?.colunas.map(column => ({
    ...column,
    cards: column.cards.filter(card => {
      const matchesText = `${card.titulo} ${card.processo.titulo} ${card.processo.numeroProcesso ?? ''} ${card.processo.cliente.nome} ${card.processo.area}`.toLocaleLowerCase('pt-BR').includes(query.toLocaleLowerCase('pt-BR'))
      return matchesText && (areaFilter === 'TODAS' || card.processo.area === areaFilter)
    }),
  })) ?? [], [board, query, areaFilter])
  const upcomingAppointments = allCards.filter(card => {
    const date = card.processo.proximoAgendamento?.dataHora
    return date ? new Date(date).getTime() - Date.now() <= 7 * 24 * 60 * 60 * 1000 : false
  }).length
  const completedCount = board?.colunas.filter(column => column.status === 'CONCLUIDO').reduce((count, column) => count + column.cards.length, 0) ?? 0
  const availableClients = clients.filter(client => client.ativo)

  const refresh = () => setReloadKey(value => value + 1)

  const updateBoardSettings = async () => {
    if (!token || !boardId) return
    const detail = await api.board(token, boardId)
    setBoard(detail)
    setBoards(current => current.map(item => item.id === detail.id ? { ...item, nome: detail.nome, totalColunas: detail.colunas.length, totalCards: detail.colunas.reduce((sum, column) => sum + column.cards.length, 0) } : item))
  }

  const submitLogin = async (event: FormEvent) => {
    event.preventDefault()
    setLoginLoading(true)
    setLoginError('')
    try {
      const result = await api.login(email.trim(), password)
      saveSession(result)
      setToken(result.token)
      setPassword('')
    } catch (error) {
      setLoginError(errorMessage(error))
    } finally {
      setLoginLoading(false)
    }
  }

  const createBoard = async () => {
    if (!token) return
    setSaving(true)
    setPageError('')
    try {
      const created = await api.createBoard(token, 'Processos')
      setBoards(current => [...current, { id: created.id, nome: 'Processos', totalColunas: 6, totalCards: 0 }])
      setBoardId(created.id)
    } catch (error) { handleApiError(error) }
    finally { setSaving(false) }
  }

  const moveCard = async (cardId: string, targetColumnId: string) => {
    if (!token || !board || busyCard) return
    const source = board.colunas.flatMap(column => column.cards).find(card => card.id === cardId)
    if (!source || source.colunaId === targetColumnId) return
    const target = board.colunas.find(column => column.id === targetColumnId)
    if (!target) return
    setBusyCard(cardId)
    setPageError('')
    try {
      await api.moveCard(token, board.id, cardId, targetColumnId, target.cards.length)
      setBoard(await api.board(token, board.id))
      setNotice(`Processo movido para ${target.nome}`)
    } catch (error) { handleApiError(error) }
    finally { setBusyCard(null); setDragging(null) }
  }

  const submitProcess = async (event: FormEvent) => {
    event.preventDefault()
    setPageError('')
    setFormError('')
    setProcessNumberError('')
    setProcessTitleError('')
    setProcessClientError('')
    setProcessDateError('')
    if (!token) return
    if (processTitle.trim().length < 3 || processTitle.trim().length > 200) {
      setProcessTitleError('O título precisa ter entre 3 e 200 caracteres.')
      return
    }
    if (!clientId) {
      setProcessClientError('Selecione um cliente para o processo.')
      return
    }
    if (!isValidNumeroProcesso(processNumber)) {
      setProcessNumberError('Use até 100 caracteres, sem quebras de linha ou caracteres de controle.')
      return
    }
    if (!processDate) {
      setProcessDateError('Informe a data de abertura do processo.')
      return
    }
    if (processDate > new Date().toISOString().slice(0, 10)) {
      setProcessDateError('A data de abertura não pode estar no futuro.')
      return
    }
    setSaving(true)
    try {
      const created = await api.createProcess(token, { clienteId: clientId, titulo: processTitle.trim(), area, numeroProcesso: processNumber.trim() || null, dataAbertura: processDate })
      let boardWarning = ''
      if (board) {
        try { await api.addCard(token, board.id, created.id) }
        catch (error) { boardWarning = `Processo cadastrado, mas não entrou no quadro: ${errorMessage(error)}` }
        if (!boardWarning) setBoard(await api.board(token, board.id))
      }
      setProcesses(await api.processes(token).then(result => result.items))
      setModal(null)
      setProcessTitle('')
      setClientId('')
      setProcessNumber('')
      setProcessNumberError('')
      setFormError('')
      setNotice(boardWarning || (board ? 'Processo cadastrado e adicionado ao quadro' : 'Processo cadastrado com sucesso'))
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) handleApiError(error)
      else {
        const message = errorMessage(error)
        if (/n[uú]mero.*processo|CNJ/i.test(message)) setProcessNumberError(message)
        else if (/t[ií]tulo/i.test(message)) setProcessTitleError(message)
        else if (/cliente/i.test(message)) setProcessClientError(message)
        else if (/data de abertura/i.test(message)) setProcessDateError(message)
        else setFormError(message)
      }
    } finally { setSaving(false) }
  }

  const submitClient = async (event: FormEvent) => {
    event.preventDefault()
    setPageError('')
    setFormError('')
    setClientNameError('')
    setClientEmailError('')
    setClientPhoneError('')
    if (!token) return
    const name = clientName.trim()
    const emailValue = clientEmail.trim()
    const phone = clientPhone.trim()
    const phoneDigits = phone.replace(/\D/g, '')
    if (name.length < 2 || name.length > 160) {
      setClientNameError('O nome precisa ter entre 2 e 160 caracteres.')
      return
    }
    if (emailValue && (emailValue.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailValue))) {
      setClientEmailError('Informe um e-mail válido.')
      return
    }
    if (phone && phoneDigits.length !== 10 && phoneDigits.length !== 11) {
      setClientPhoneError('Informe um telefone com DDD e 10 ou 11 dígitos.')
      return
    }
    setSaving(true)
    try {
      const created = await api.createClient(token, { nome: name, email: emailValue || null, telefones: phone ? [{ numero: phone }] : [] })
      setClients(current => [...current, created].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')))
      setClientName(''); setClientEmail(''); setClientPhone(''); setFormError(''); setModal(null)
      setNotice('Cliente cadastrado com sucesso')
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) handleApiError(error)
      else {
        const message = errorMessage(error)
        if (/nome/i.test(message)) setClientNameError(message)
        else if (/e-?mail/i.test(message)) setClientEmailError(message)
        else if (/telefone/i.test(message)) setClientPhoneError(message)
        else setFormError(message)
      }
    } finally { setSaving(false) }
  }

  if (!token) return <LoginScreen email={email} password={password} loading={loginLoading} error={loginError} setEmail={setEmail} setPassword={setPassword} onSubmit={submitLogin} />
  if (workspaceLoading && !profile) return <div className="loading-screen"><LoaderCircle className="spin" size={25}/><span>Conectando ao ADLO...</span></div>

  return <div className="app-shell">
    <aside className={`sidebar ${mobileNav ? 'sidebar-open' : ''} ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`} style={{width:sidebarCollapsed?72:sidebarWidth}}>
      <div className="sidebar-header"><a className="brand" href="#kanban" aria-label="ADLO, início"><span>adlo<span className="brand-dot">.</span></span></a><button className="sidebar-toggle" aria-label={sidebarCollapsed?'Expandir menu lateral':'Recolher menu lateral'} title={sidebarCollapsed?'Expandir menu':'Recolher menu'} onClick={()=>setSidebarCollapsed(value=>!value)}>{sidebarCollapsed?<PanelLeftOpen size={18}/>:<PanelLeftClose size={18}/>}</button></div>
      <div className="nav-label">ESCRITÓRIO</div>
      <nav className="side-nav" aria-label="Navegação principal">
        <button className={`nav-item ${page==='kanban'?'active':''}`} aria-current={page==='kanban'?'page':undefined} onClick={()=>{setPage('kanban');setClientRoute(null);window.location.hash='kanban';setMobileNav(false)}}><LayoutGrid size={18}/><span>Quadro</span></button>
        <button className={`nav-item ${page==='processes'?'active':''}`} aria-current={page==='processes'?'page':undefined} onClick={()=>{setPage('processes');setClientRoute(null);window.location.hash='processos';setMobileNav(false)}}><BriefcaseBusiness size={18}/><span>Processos</span></button>
        <button className={`nav-item ${page==='clients'?'active':''}`} aria-current={page==='clients'?'page':undefined} onClick={()=>{setPage('clients');setClientRoute(null);window.location.hash='clientes';setMobileNav(false)}}><Users size={18}/><span>Clientes</span></button>
        <button className={`nav-item ${page==='appointments'?'active':''}`} aria-current={page==='appointments'?'page':undefined} onClick={()=>{setPage('appointments');setClientRoute(null);window.location.hash='agendamentos';setMobileNav(false)}}><CalendarDays size={18}/><span>Agendamentos</span></button>
      </nav>
      <div className="sidebar-bottom"><button className="nav-item nav-logout" onClick={logout}><LogOut size={18}/><span>Sair da conta</span></button><div className="profile"><div className="avatar avatar-profile">{initials(profile?.nome ?? '')}</div><div className="profile-copy"><strong>{profile?.nome}</strong><span>{profile?.email}</span></div></div></div>
      {!sidebarCollapsed && <button className="sidebar-resizer" role="separator" aria-orientation="vertical" aria-label="Redimensionar menu lateral" title="Arraste para redimensionar" onKeyDown={event=>{if(event.key==='ArrowLeft')setSidebarWidth(value=>Math.max(220,value-12));if(event.key==='ArrowRight')setSidebarWidth(value=>Math.min(340,value+12))}} onPointerDown={event=>{event.currentTarget.setPointerCapture(event.pointerId);const startX=event.clientX;const startWidth=sidebarWidth;const move=(e:PointerEvent)=>setSidebarWidth(Math.max(220,Math.min(340,startWidth+e.clientX-startX)));const stop=()=>{window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',stop)};window.addEventListener('pointermove',move);window.addEventListener('pointerup',stop,{once:true})}}><GripVertical size={14}/></button>}
    </aside>
    {mobileNav && <button className="nav-scrim" aria-label="Fechar navegação" onClick={() => setMobileNav(false)}/>}
    <button className="icon-button mobile-menu mobile-menu-floating" aria-label="Abrir navegação" onClick={() => setMobileNav(true)}><Menu size={20}/></button>
    <main className="main-area" id="kanban" style={{marginLeft:sidebarCollapsed?72:sidebarWidth}}>
      <section className="page-content">
        {pageError && page!=='kanban' && <div className="page-error" role="alert"><span>{pageError}</span><button className="secondary-button" onClick={refresh}>Tentar novamente</button></div>}
        {page === 'clients' && clientRoute ? <ClienteDetalhes key={clientRoute.id} clientId={clientRoute.id} tab={clientRoute.tab} token={token} onUnauthorized={logout} onNotice={setNotice}/> : page === 'appointments' ? profile && <Agendamentos token={token} userId={profile.id} onUnauthorized={logout} onCreated={()=>{setNotice('Agendamento criado com sucesso');refresh()}}/> : page === 'clients' ? <>
          <div className="page-heading"><div><div className="eyebrow">ESCRITÓRIO</div><h1>Clientes</h1><p className="subtitle">Cadastro e contatos dos clientes do escritório.</p></div><button className="primary-button" onClick={()=>{setClientName('');setClientEmail('');setClientPhone('');setModal('client')}}><Plus size={17}/> Novo cliente</button></div>
          <div className="list-panel"><div className="list-toolbar"><label className="search-box"><Search size={16}/><input aria-label="Buscar clientes" placeholder="Buscar por nome ou e-mail" value={listQuery} onChange={event=>setListQuery(event.target.value)}/></label><span>{clients.filter(c=>`${c.nome} ${c.email??''}`.toLocaleLowerCase('pt-BR').includes(listQuery.toLocaleLowerCase('pt-BR'))).length} clientes</span></div><div className="table-scroll"><table><thead><tr><th>CLIENTE</th><th>CPF / CNPJ</th><th>CONTATO</th><th>PROCESSOS</th><th>SITUAÇÃO</th><th scope="col"><span className="sr-only">Ações</span></th></tr></thead><tbody>{clients.filter(c=>`${c.nome} ${c.email??''} ${c.cpfCnpj??''}`.toLocaleLowerCase('pt-BR').includes(listQuery.toLocaleLowerCase('pt-BR'))).map(c=><tr key={c.id} className="client-clickable-row" onClick={event=>{if(!(event.target as HTMLElement).closest('a,button,input'))window.location.hash=clientHref(c.id)}}><td><div className="table-person"><span className="table-avatar">{initials(c.nome)}</span><a className="client-name-link" href={clientHref(c.id)}>{c.nome}</a></div></td><td>{c.cpfCnpj||'—'}</td><td>{c.email||c.telefonePrincipal||'—'}</td><td>{c.totalProcessos??0}</td><td><span className={`status-pill ${c.ativo?'':'inactive'}`}>{c.ativo?'Ativo':'Inativo'}</span></td><td className="table-actions" onClick={event=>event.stopPropagation()}><div className="client-row-actions"><button className="icon-button" title="Editar cliente" aria-label={`Editar cliente ${c.nome}`} onClick={()=>setEditing({tipo:'client',item:c})}><Pencil size={17}/></button><ClientActions id={c.id} name={c.nome}/></div></td></tr>)}{clients.length===0&&<tr><td colSpan={6} className="table-empty">Nenhum cliente cadastrado ainda.</td></tr>}</tbody></table></div></div>
        </> : page === 'processes' ? <>
          <div className="page-heading"><div><div className="eyebrow">ESCRITÓRIO</div><h1>Processos</h1><p className="subtitle">Consulte e cadastre os processos do escritório.</p></div><button className="primary-button" onClick={()=>{setProcessTitle('');setProcessNumber('');setClientId(availableClients[0]?.id??'');setModal('process')}}><Plus size={17}/> Novo processo</button></div>
          <div className="list-panel"><div className="list-toolbar"><label className="search-box"><Search size={16}/><input aria-label="Buscar processos" ref={searchRef} placeholder="Buscar por processo ou cliente" value={listQuery} onChange={event=>setListQuery(event.target.value)}/></label><span>{processes.filter(p=>`${p.titulo} ${p.numeroProcesso??''} ${p.cliente.nome}`.toLocaleLowerCase('pt-BR').includes(listQuery.toLocaleLowerCase('pt-BR'))).length} processos</span></div><div className="table-scroll"><table><thead><tr><th>PROCESSO</th><th>CLIENTE</th><th>ÁREA</th><th>ABERTURA</th><th>STATUS</th><th scope="col"><span className="sr-only">Ações</span></th></tr></thead><tbody>{processes.filter(p=>`${p.titulo} ${p.numeroProcesso??''} ${p.cliente.nome}`.toLocaleLowerCase('pt-BR').includes(listQuery.toLocaleLowerCase('pt-BR'))).map(p=><tr key={p.id}><td><strong>{p.titulo}</strong><small>{p.numeroProcesso||'Número não informado'}</small></td><td>{p.cliente.nome}</td><td>{p.area}</td><td>{p.dataAbertura?new Intl.DateTimeFormat('pt-BR').format(new Date(`${p.dataAbertura}T00:00:00`)):'—'}</td><td><span className="status-pill">{p.status}</span></td><td className="table-actions"><button className="icon-button" title="Editar processo" aria-label={`Editar processo ${p.titulo}`} onClick={()=>setEditing({tipo:'process',item:p})}><Pencil size={17}/></button></td></tr>)}{processes.length===0&&<tr><td colSpan={6} className="table-empty">Nenhum processo cadastrado ainda.</td></tr>}</tbody></table></div></div>
        </> : <>
        <div className="page-heading"><div><h1>{board?.nome ?? 'Processos'}</h1><p className="subtitle">Acompanhe os processos cadastrados no ADLO.</p></div>{boards.length > 1 && <label className="board-picker"><span>Quadro</span><select aria-label="Selecionar quadro" value={boardId} onChange={event => setBoardId(event.target.value)}>{boards.map(item => <option key={item.id} value={item.id}>{item.nome}</option>)}</select></label>}{board && <button className="primary-button" onClick={() => {setProcessTitle('');setProcessNumber('');setClientId(availableClients[0]?.id ?? '');setModal('process')}} disabled={saving||board.colunas.length===0}><Plus size={17} strokeWidth={2.3}/> Novo processo</button>}</div>
        {pageError && <div className="page-error" role="alert"><span>{pageError}</span><button className="secondary-button" onClick={refresh}>Tentar novamente</button></div>}
        {!pageError && board && <div className="summary-row"><SummaryCard label="Processos neste quadro" value={String(allCards.length).padStart(2, '0')} detail={`${board.colunas.length} etapas`}/><SummaryCard label="Agendamentos nos próximos 7 dias" value={String(upcomingAppointments).padStart(2, '0')} detail="no quadro"/><SummaryCard label="Na etapa concluído" value={String(completedCount).padStart(2, '0')} detail="neste quadro"/></div>}
        {!pageError && boards.length>0 && <section className="board-section" aria-label="Quadro de processos"><div className="board-toolbar"><div className="board-heading"><span className="board-live-dot"/>Dados atualizados do escritório<span className="board-card-total">{allCards.length} processos</span></div><div className="toolbar-actions">{board&&<button className="secondary-button" disabled={Boolean(busyCard)} onClick={()=>setBoardSettings({columnId:null})}><Settings2 size={15}/> Personalizar quadro</button>}<label className="search-box"><Search size={16}/><input ref={searchRef} aria-label="Buscar processos" placeholder="Buscar processo ou cliente..." value={query} onChange={event => setQuery(event.target.value)}/><kbd>Ctrl K</kbd></label><label className="area-select"><SlidersHorizontal size={15}/><select aria-label="Filtrar por área" value={areaFilter} onChange={event => setAreaFilter(event.target.value as typeof areaFilter)}><option value="TODAS">Todas as áreas</option><option value="INSS">INSS</option><option value="DPVAT">DPVAT</option></select></label><button className="icon-button sort-button" aria-label="Atualizar quadro" onClick={refresh}><RefreshCw size={17}/></button></div></div>
          {boardLoading ? <div className="board-loading"><LoaderCircle size={21} className="spin"/><span>Carregando processos...</span></div> : !board ? <div className="board-loading"><LoaderCircle size={21} className="spin"/><span>Carregando quadro...</span></div> : <><div className="board-scroll"><div className="board-grid" style={{gridTemplateColumns:`repeat(${filteredColumns.length+1}, 238px)`}}>{filteredColumns.map((column, index) => <section className="kanban-column" key={column.id} aria-label={`${column.nome}, ${column.cards.length} processos`} onDragOver={event => event.preventDefault()} onDrop={event => {event.preventDefault();if(dragging)void moveCard(dragging,column.id)}}><header className="column-header"><div className="column-title"><i style={{background:column.cor??'#6b7280'}}/><h2 title={column.nome}>{column.nome}</h2><span className="column-count">{column.cards.length}</span></div><button className="column-menu" aria-label={`Opções da coluna ${column.nome}`} disabled={Boolean(busyCard)} onClick={() => setBoardSettings({columnId:column.id})}><MoreHorizontal size={18}/></button></header><div className="column-cards">{column.cards.map(card => { const appointment=card.processo.proximoAgendamento; const days=appointment ? daysUntil(appointment.dataHora) : null; return <article className={`process-card ${dragging===card.id?'is-dragging':''} ${busyCard===card.id?'is-busy':''}`} key={card.id} draggable={!busyCard} onDragStart={event=>{setDragging(card.id);event.dataTransfer.setData('text/plain',card.id)}} onDragEnd={()=>setDragging(null)}><div className="card-top"><span className="area-tag">{card.processo.area}</span><button className="card-menu" aria-label={`Detalhes do processo de ${card.processo.cliente.nome}`} onClick={()=>setNotice(card.processo.numeroProcesso ? `Processo ${card.processo.numeroProcesso}` : card.processo.titulo)}><MoreHorizontal size={17}/></button></div><h3>{card.titulo || card.processo.titulo}</h3><div className="client-row"><div className={`avatar avatar-tone-${index % 6}`}>{initials(card.processo.cliente.nome)}</div><span>{card.processo.cliente.nome}</span></div><div className="process-number"><FileText size={13}/><span>{card.processo.numeroProcesso || 'Número não informado'}</span></div>{appointment && <div className={`due-chip ${days !== null && days <= 1 ? 'soon' : ''}`}><Clock3 size={12}/><span>{appointment.titulo || appointment.tipo} · {appointmentLabel(appointment.dataHora)}</span></div>}<footer className="card-footer"><div className="owner"><span className="status-caption">{column.nome}</span></div><button className="move-card" disabled={busyCard===card.id || index===filteredColumns.length-1} title="Mover para próxima etapa" aria-label={`Mover ${card.processo.cliente.nome} para próxima etapa`} onClick={()=>{const next=filteredColumns[index+1];if(next)void moveCard(card.id,next.id)}}>{busyCard===card.id?<LoaderCircle className="spin" size={15}/>:<ChevronRight size={15}/>}</button></footer></article>})}{column.cards.length===0 && <div className="column-empty">{query || areaFilter!=='TODAS' ? 'Nenhum resultado' : 'Nenhum processo nesta etapa'}</div>}</div></section>)}<button className="add-board-column" onClick={()=>setBoardSettings({columnId:null,adding:true})} disabled={Boolean(busyCard)||Boolean(board&&board.colunas.length>=20)}><Plus size={17}/> Nova coluna</button></div></div><div className="board-footer"><span>Exibindo <strong>{filteredColumns.reduce((count,column)=>count+column.cards.length,0)}</strong> de {allCards.length} processos</span><button className="refresh-link" onClick={refresh}><RefreshCw size={13}/> Atualizar dados</button></div></>}
        </section>}
        {!pageError && !workspaceLoading && boards.length===0 && <div className="empty-board"><div className="empty-board-icon"><LayoutGrid size={23}/></div><h2>Seu primeiro quadro começa aqui</h2><p>O ADLO ainda não tem um quadro para sua conta. Crie o quadro com as etapas padrão e comece a acompanhar processos reais.</p><button className="primary-button" onClick={createBoard} disabled={saving}>{saving?<LoaderCircle size={16} className="spin"/>:<Plus size={16}/>} Criar quadro de processos</button></div>}
        {!pageError && !workspaceLoading && board && board.colunas.length>0 && allCards.length===0 && <div className="empty-board compact-empty"><div className="empty-board-icon"><BriefcaseBusiness size={22}/></div><h2>O quadro ainda está vazio</h2><p>Cadastre um processo vinculado a um cliente ativo para adicioná-lo a este quadro.</p><button className="primary-button" onClick={()=>{setProcessTitle('');setClientId(availableClients[0]?.id??'');setModal('process')}} disabled={!availableClients.length}><Plus size={16}/> Novo processo</button>{!availableClients.length&&<span className="empty-hint">Cadastre um cliente antes de criar o processo.</span>}</div>}
      </>}
      </section>
    </main>
    {boardSettings && board && <PersonalizarQuadro board={board} token={token} initialColumnId={boardSettings.columnId} initialAdding={boardSettings.adding??false} onClose={()=>setBoardSettings(null)} onChanged={updateBoardSettings} onUnauthorized={logout} onNotice={setNotice}/>}
    {editing && <EditarCadastro target={editing} token={token} onClose={()=>setEditing(null)} onUnauthorized={logout} onSaved={message=>{setEditing(null);setNotice(message);refresh()}}/>}
    {modal === 'process' && <div className="modal-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget&&!saving)setModal(null)}}><form className="process-modal" noValidate onSubmit={submitProcess} aria-labelledby="modal-title"><header><div><span className="modal-kicker">CADASTRO NO ADLO</span><h2 id="modal-title">Novo processo</h2><p>{board?'O processo será salvo e vinculado ao quadro.':'Preencha os dados principais do processo.'}</p></div><button type="button" className="icon-button" aria-label="Fechar" onClick={()=>setModal(null)} disabled={saving}><X size={18}/></button></header><label>Nome do processo<input autoFocus aria-invalid={Boolean(processTitleError)} aria-describedby={processTitleError?'process-title-error':undefined} value={processTitle} onChange={event=>{setProcessTitle(event.target.value);setProcessTitleError('')}} placeholder="Ex.: Revisão de benefício" maxLength={200}/>{processTitleError&&<span className="inline-error field-error" id="process-title-error" role="alert">{processTitleError}</span>}</label><label>Número do processo<input aria-invalid={Boolean(processNumberError)} aria-describedby={processNumberError?'process-number-error':undefined} value={processNumber} onChange={event=>{setProcessNumber(event.target.value);setProcessNumberError('')}} placeholder="Opcional — judicial ou administrativo" maxLength={100}/>{processNumberError&&<span className="inline-error field-error" id="process-number-error" role="alert">{processNumberError}</span>}</label><label>Cliente<select aria-invalid={Boolean(processClientError)} aria-describedby={processClientError?'process-client-error':undefined} value={clientId} onChange={event=>{setClientId(event.target.value);setProcessClientError('')}} disabled={!availableClients.length}><option value="" disabled>Selecione um cliente</option>{availableClients.map(client=><option key={client.id} value={client.id}>{client.nome}</option>)}</select>{processClientError&&<span className="inline-error field-error" id="process-client-error" role="alert">{processClientError}</span>}</label><label>Área<select value={area} onChange={event=>setArea(event.target.value as typeof area)}><option value="INSS">INSS</option><option value="DPVAT">DPVAT</option></select></label><label>Data de abertura<input type="date" aria-invalid={Boolean(processDateError)} aria-describedby={processDateError?'process-date-error':undefined} value={processDate} onChange={event=>{setProcessDate(event.target.value);setProcessDateError('')}}/>{processDateError&&<span className="inline-error field-error" id="process-date-error" role="alert">{processDateError}</span>}</label>{!availableClients.length&&<div className="inline-error" role="alert">Cadastre um cliente ativo antes de criar o processo.</div>}{formError&&<div className="inline-error" role="alert">{formError}</div>}<footer><button type="button" className="secondary-button" onClick={()=>setModal(null)} disabled={saving}>Cancelar</button><button className="primary-button" type="submit" disabled={saving||!availableClients.length}>{saving?<LoaderCircle size={16} className="spin"/>:<Plus size={16}/>} Criar processo</button></footer></form></div>}
    {modal === 'client' && <div className="modal-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget&&!saving)setModal(null)}}><form className="process-modal" noValidate onSubmit={submitClient} aria-labelledby="client-modal-title"><header><div><span className="modal-kicker">CADASTRO NO ADLO</span><h2 id="client-modal-title">Novo cliente</h2><p>Os campos opcionais podem ser preenchidos depois.</p></div><button type="button" className="icon-button" aria-label="Fechar" onClick={()=>setModal(null)} disabled={saving}><X size={18}/></button></header><label>Nome completo<input autoFocus aria-invalid={Boolean(clientNameError)} aria-describedby={clientNameError?'client-name-error':undefined} value={clientName} onChange={event=>{setClientName(event.target.value);setClientNameError('')}} placeholder="Nome do cliente" maxLength={160}/>{clientNameError&&<span className="inline-error field-error" id="client-name-error" role="alert">{clientNameError}</span>}</label><label>E-mail<input type="email" aria-invalid={Boolean(clientEmailError)} aria-describedby={clientEmailError?'client-email-error':undefined} value={clientEmail} onChange={event=>{setClientEmail(event.target.value);setClientEmailError('')}} placeholder="cliente@email.com" maxLength={254}/>{clientEmailError&&<span className="inline-error field-error" id="client-email-error" role="alert">{clientEmailError}</span>}</label><label>Telefone<input type="tel" aria-invalid={Boolean(clientPhoneError)} aria-describedby={clientPhoneError?'client-phone-error':undefined} value={clientPhone} onChange={event=>{setClientPhone(event.target.value);setClientPhoneError('')}} placeholder="(11) 99999-9999"/>{clientPhoneError&&<span className="inline-error field-error" id="client-phone-error" role="alert">{clientPhoneError}</span>}</label>{formError&&<div className="inline-error" role="alert">{formError}</div>}<footer><button type="button" className="secondary-button" onClick={()=>setModal(null)} disabled={saving}>Cancelar</button><button className="primary-button" type="submit" disabled={saving||clientName.trim().length<2}>{saving?<LoaderCircle size={16} className="spin"/>:<Plus size={16}/>} Cadastrar cliente</button></footer></form></div>}    {notice && <div className="toast" role="status"><Check size={16}/>{notice}<button aria-label="Fechar aviso" onClick={()=>setNotice('')}><X size={15}/></button></div>}
  </div>
}

function LoginScreen({ email, password, loading, error, setEmail, setPassword, onSubmit }: { email: string; password: string; loading: boolean; error: string; setEmail: (value:string)=>void; setPassword: (value:string)=>void; onSubmit: (event:FormEvent)=>void }) {
  return <main className="login-screen"><div className="login-ambient-lines" aria-hidden="true"><i className="login-line horizontal line-one"/><i className="login-line horizontal line-two"/><i className="login-line horizontal line-three"/><i className="login-line horizontal line-four"/><i className="login-line vertical line-five"/><i className="login-line vertical line-six"/><i className="login-line vertical line-seven"/><i className="login-line vertical line-eight"/></div><section className="login-card"><a className="brand login-brand" href="#login"><span>adlo<span className="brand-dot">.</span></span></a><div className="login-eyebrow">GESTÃO JURÍDICA</div><h1>Acesse seu escritório</h1><form onSubmit={onSubmit}><label>E-mail<input type="email" autoComplete="username" value={email} onChange={event=>setEmail(event.target.value)} placeholder="voce@escritorio.com.br" required/></label><label>Senha<input type="password" autoComplete="current-password" value={password} onChange={event=>setPassword(event.target.value)} placeholder="Sua senha" required/></label>{error&&<div className="inline-error" role="alert">{error}</div>}<button className="primary-button login-submit" type="submit" disabled={loading}>{loading?<LoaderCircle size={17} className="spin"/>:'Entrar'}</button></form></section></main>
}

function SummaryCard({label,value,detail}:{label:string;value:string;detail:string}) {
  return <div className="summary-card"><div><span>{label}</span><strong>{value} <small>{detail}</small></strong></div></div>
}

function initials(name: string) {
  return name.trim().split(/\s+/).filter(Boolean).slice(0,2).map(part=>part[0]?.toLocaleUpperCase('pt-BR')??'').join('') || '?'
}

function daysUntil(dateString: string) {
  return Math.ceil((new Date(dateString).getTime()-Date.now())/(24*60*60*1000))
}

function appointmentLabel(dateString: string) {
  const date=new Date(dateString)
  if(Number.isNaN(date.getTime())) return 'Data não informada'
  const days=daysUntil(dateString)
  if(days<=0) return 'Hoje'
  if(days===1) return 'Amanhã'
  if(days<7) return `Em ${days} dias`
  return new Intl.DateTimeFormat('pt-BR',{day:'2-digit',month:'short'}).format(date)
}

export default App

