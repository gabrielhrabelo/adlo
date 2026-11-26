import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { CalendarDays, Check, CircleCheck, LoaderCircle, Pencil, Plus, Search, X } from 'lucide-react'
import { api, ApiError, type AgendamentoInput, type AgendamentoItem, type AgendamentoStatus, type ClienteResumo, type ProcessoListItem } from './api'
import { appointmentProcessTypes } from './appointmentProcessTypes'
import { appointmentWasRescheduled, localAppointmentDateTime } from './appointmentEditing'

const dateFormat = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })
const timeFormat = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })
const statusLabels: Record<AgendamentoStatus, string> = { PENDENTE: 'Pendente', CONFIRMADO: 'Confirmado', CONCLUIDO: 'Concluído', CANCELADO: 'Cancelado' }
const reasonLabels: Record<AgendamentoItem['tipo'], string> = { AUDIENCIA: 'Audiência', COMPROMISSO: 'Reunião', PRAZO: 'Prazo' }
const isActive = (item: AgendamentoItem) => item.status === 'PENDENTE' || item.status === 'CONFIRMADO'

export function Agendamentos({ token, userId, onUnauthorized, onChanged }: {
  token: string; userId: string; onUnauthorized: () => void; onChanged: (message: string) => void
}) {
  const [items, setItems] = useState<AgendamentoItem[]>([])
  const [clients, setClients] = useState<ClienteResumo[]>([])
  const [processes, setProcesses] = useState<ProcessoListItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<AgendamentoItem | null>(null)
  const [saving, setSaving] = useState(false)
  const [completing, setCompleting] = useState<string | null>(null)
  const [actionError, setActionError] = useState('')
  const [formError, setFormError] = useState('')
  const [clientId, setClientId] = useState('')
  const [processId, setProcessId] = useState('')
  const [reason, setReason] = useState<AgendamentoItem['tipo']>('AUDIENCIA')
  const [title, setTitle] = useState('')
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const returnFocus = useRef<HTMLElement | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    Promise.all([api.appointments(token, userId), api.appointmentClients(token, userId), api.appointmentProcesses(token)])
      .then(([appointments, clientList, processList]) => {
        if (cancelled) return
        setItems(appointments); setClients(clientList); setProcesses(processList)
      })
      .catch((cause: unknown) => {
        if (cancelled) return
        if (cause instanceof ApiError && cause.status === 401) onUnauthorized()
        else setError(cause instanceof Error ? cause.message : 'Não foi possível carregar os agendamentos.')
      })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [token, userId, reload, onUnauthorized])

  const close = useCallback(() => { if (!saving) setOpen(false) }, [saving])

  useEffect(() => {
    if (!open) return
    const element = dialog.current
    element?.showModal()
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      element?.close(); document.body.style.overflow = previousOverflow
      if (returnFocus.current?.isConnected) returnFocus.current.focus()
    }
  }, [open])

  const linkedProcessId = editing?.processo?.id ?? editing?.processoId ?? ''
  const clientProcesses = processes.filter(process => process.clienteId === clientId && (process.status !== 'ARQUIVADO' || process.id === linkedProcessId))
  const missingLinkedProcess = Boolean(editing && linkedProcessId && !clientProcesses.some(process => process.id === linkedProcessId))
  const rows = useMemo(() => items.map(item => ({ item, processTypes: appointmentProcessTypes(item, processes) })), [items, processes])
  const filtered = rows.filter(({ item, processTypes }) => `${item.cliente.nome} ${item.titulo} ${processTypes.areas.join(' ')} ${statusLabels[item.status]}`.toLocaleLowerCase('pt-BR').includes(query.trim().toLocaleLowerCase('pt-BR')))

  const openEdit = (item: AgendamentoItem, button: HTMLButtonElement) => {
    if (!isActive(item) || completing) return
    const local = localAppointmentDateTime(item.dataHora)
    returnFocus.current = button
    setEditing(item); setClientId(item.cliente.id); setProcessId(item.processo?.id ?? item.processoId ?? '')
    setReason(item.tipo); setTitle(item.titulo); setDate(local.date); setTime(local.time)
    setFormError(''); setActionError(''); setOpen(true)
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving) return
    setFormError('')
    const when = new Date(`${date}T${time}`)
    const rescheduled = !editing || appointmentWasRescheduled(editing.dataHora, date, time)
    if (!clientId || (!editing && !clients.some(client => client.id === clientId))) { setFormError('Selecione um cliente ativo.'); return }
    if ((!editing && clientProcesses.length > 0 && !processId) || (processId && !clientProcesses.some(process => process.id === processId) && !(editing && processId === linkedProcessId))) { setFormError('Selecione um processo deste cliente.'); return }
    if (!date || !time || !Number.isFinite(when.getTime()) || (rescheduled && when.getTime() <= Date.now())) { setFormError('Selecione uma data e um horário no futuro para agendar ou remarcar.'); return }
    const appointmentTitle = editing ? title.trim() : reasonLabels[reason]
    if (appointmentTitle.length < 2 || appointmentTitle.length > 200) { setFormError('A descrição precisa ter entre 2 e 200 caracteres.'); return }
    setSaving(true)
    try {
      const input: AgendamentoInput = { processoId: processId || null, titulo: appointmentTitle, tipo: reason, ...(rescheduled ? { dataHora: when.toISOString() } : {}) }
      if (editing) await api.updateAppointment(token, editing.id, input)
      else await api.createAppointment(token, { ...input, clienteId: clientId, dataHora: when.toISOString() })
      setOpen(false); setReload(value => value + 1)
      onChanged(editing ? 'Agendamento atualizado com sucesso' : 'Agendamento criado com sucesso')
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) onUnauthorized()
      else setFormError(cause instanceof Error ? cause.message : 'Não foi possível salvar o agendamento.')
    } finally { setSaving(false) }
  }

  const complete = async (item: AgendamentoItem) => {
    if (completing || saving || !isActive(item)) return
    setCompleting(item.id); setActionError('')
    try {
      const result = await api.completeAppointment(token, item.id)
      setItems(current => current.map(appointment => appointment.id === item.id ? { ...appointment, status: result.status } : appointment))
      onChanged('Agendamento marcado como concluído')
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) onUnauthorized()
      else setActionError(cause instanceof Error ? cause.message : 'Não foi possível concluir o agendamento.')
    } finally { setCompleting(null) }
  }

  return <div className="appointments-page">
    <div className="page-heading"><div><div className="eyebrow">ESCRITÓRIO</div><h1>Agendamentos</h1><p className="subtitle">Organize as audiências e reuniões com seus clientes.</p></div><button ref={trigger} className="primary-button" disabled={loading || Boolean(error) || completing !== null} onClick={() => {
      returnFocus.current = trigger.current
      setEditing(null); setClientId(''); setProcessId(''); setReason('AUDIENCIA'); setTitle(''); setDate(''); setTime(''); setFormError(''); setActionError(''); setOpen(true)
    }}><Plus size={17}/> Novo agendamento</button></div>
    {error && <div className="page-error" role="alert"><span>{error}</span><button className="secondary-button" onClick={() => setReload(value => value + 1)}>Tentar novamente</button></div>}
    {actionError && <p className="inline-error appointment-action-error" role="alert">{actionError}</p>}
    <div className="list-panel" aria-busy={loading}>
      <div className="list-toolbar"><label className="search-box"><Search size={16}/><input aria-label="Buscar agendamentos" placeholder="Buscar por cliente, motivo, área ou situação" value={query} onChange={event => setQuery(event.target.value)}/></label><span>{filtered.length} {filtered.length === 1 ? 'agendamento' : 'agendamentos'}</span></div>
      {loading ? <div className="board-loading" role="status"><LoaderCircle size={20} className="spin"/> Carregando agendamentos...</div> : !error && <div className="table-scroll"><table><caption className="sr-only">Agendamentos em ordem de data</caption><thead><tr><th scope="col">CLIENTE</th><th scope="col">DATA E HORA</th><th scope="col">TIPO DO PROCESSO</th><th scope="col">MOTIVO</th><th scope="col">SITUAÇÃO</th><th scope="col"><span className="sr-only">Ações</span></th></tr></thead><tbody>
        {filtered.map(({ item, processTypes }) => <tr key={item.id}>
          <td><strong>{item.cliente.nome}</strong></td>
          <td><time dateTime={item.dataHora}>{dateFormat.format(new Date(item.dataHora))}<small>{timeFormat.format(new Date(item.dataHora))}</small></time></td>
          <td>{processTypes.areas.length ? <><div className="appointment-process-types">{processTypes.areas.map(area => <span key={area} className="area-tag">{area}</span>)}</div>{processTypes.fromClient && <small>Processos do cliente</small>}</> : <span className="muted">{processTypes.emptyLabel}</span>}</td>
          <td>{item.titulo}</td>
          <td><span className={`status-pill appointment-status ${item.status === 'CONCLUIDO' ? 'appointment-completed' : ''}`}>{item.status === 'CONCLUIDO' && <Check size={13}/>} {statusLabels[item.status]}</span></td>
          <td className="table-actions appointment-actions"><div className="appointment-row-actions"><button type="button" className="icon-button" aria-label={`Editar agendamento de ${item.cliente.nome}`} title={isActive(item) ? 'Editar agendamento' : 'Agendamentos encerrados não podem ser editados'} disabled={!isActive(item) || completing !== null} onClick={event => openEdit(item, event.currentTarget)}><Pencil size={17}/></button><button type="button" className="icon-button" aria-label={`Concluir agendamento de ${item.cliente.nome}`} title={isActive(item) ? 'Marcar como concluído' : statusLabels[item.status]} disabled={!isActive(item) || completing !== null} onClick={() => void complete(item)}>{completing === item.id ? <LoaderCircle size={18} className="spin"/> : <CircleCheck size={18}/>}</button></div></td>
        </tr>)}
        {!filtered.length && <tr><td colSpan={6} className="table-empty"><CalendarDays size={24} aria-hidden="true"/><p>{query.trim() ? 'Nenhum agendamento encontrado para esta busca.' : 'Nenhum agendamento cadastrado ainda.'}</p>{!query.trim() && <small>Use “Novo agendamento” para agendar uma audiência ou reunião.</small>}</td></tr>}
      </tbody></table></div>}
    </div>
    {open && <dialog ref={dialog} className="process-modal appointment-dialog" aria-labelledby="appointment-title" onCancel={event => { event.preventDefault(); close() }} onClick={event => {
      if (event.target !== event.currentTarget) return
      const rect = event.currentTarget.getBoundingClientRect()
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) close()
    }}><form noValidate onSubmit={submit}>
      <header><div><span className="modal-kicker">AGENDA DO ESCRITÓRIO</span><h2 id="appointment-title">{editing ? 'Editar agendamento' : 'Novo agendamento'}</h2><p>{editing ? 'Atualize os dados e o horário do encontro.' : 'Defina o cliente, o motivo e o horário do encontro.'}</p></div><button type="button" className="icon-button" aria-label="Fechar" disabled={saving} onClick={close}><X size={18}/></button></header>
      <fieldset disabled={saving} className="appointment-fields">
        {editing ? <label>Cliente<input readOnly value={editing.cliente.nome}/></label> : <label>Cliente<select autoFocus required value={clientId} onChange={event => {
          const id = event.target.value
          setClientId(id)
          const options = processes.filter(process => process.clienteId === id && process.status !== 'ARQUIVADO')
          setProcessId(options.length === 1 ? options[0]?.id ?? '' : '')
          setFormError('')
        }}><option value="" disabled>Selecione um cliente</option>{clients.map(client => <option key={client.id} value={client.id}>{client.nome}</option>)}</select></label>}
        {(clientProcesses.length > 0 || missingLinkedProcess) && <label>Processo<select required={!editing && clientProcesses.length > 0} value={processId} onChange={event => setProcessId(event.target.value)}><option value="" disabled={!editing}>{editing ? 'Sem processo vinculado' : 'Selecione um processo'}</option>{missingLinkedProcess && <option value={linkedProcessId}>{editing?.processo?.titulo ?? 'Processo vinculado'}</option>}{clientProcesses.map(process => <option key={process.id} value={process.id}>{process.area} · {process.titulo}{process.numeroProcesso ? ` · ${process.numeroProcesso}` : ''}</option>)}</select></label>}
        {!editing && clientId && !clientProcesses.length && <p className="appointment-hint">Este cliente não tem processos ativos. O agendamento será vinculado apenas ao cliente.</p>}
        <label>Motivo<select value={reason} onChange={event => { const value = event.target.value as AgendamentoItem['tipo']; setReason(value); setTitle(reasonLabels[value]) }}><option value="AUDIENCIA">Audiência</option><option value="COMPROMISSO">Reunião</option>{editing?.tipo === 'PRAZO' && <option value="PRAZO">Prazo</option>}</select></label>
        {editing && <label>Descrição<input autoFocus value={title} onChange={event => setTitle(event.target.value)} maxLength={200}/></label>}
        <div className="appointment-datetime"><label>Data<input required type="date" value={date} onChange={event => setDate(event.target.value)}/></label><label>Horário<input required type="time" value={time} onChange={event => setTime(event.target.value)}/></label></div>
      </fieldset>
      {!editing && !clients.length && <div className="inline-error" role="alert">Cadastre um cliente ativo antes de criar um agendamento.</div>}
      {formError && <div className="inline-error" role="alert">{formError}</div>}
      <footer><button type="button" className="secondary-button" disabled={saving} onClick={close}>Cancelar</button><button type="submit" className="primary-button" disabled={saving || (!editing && !clients.length)}>{saving ? <LoaderCircle size={16} className="spin"/> : editing ? <Check size={16}/> : <Plus size={16}/>} {saving ? 'Salvando...' : editing ? 'Salvar alterações' : 'Criar agendamento'}</button></footer>
    </form></dialog>}
  </div>
}
