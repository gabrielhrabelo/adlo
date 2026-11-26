import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { CalendarDays, LoaderCircle, Plus, Search, X } from 'lucide-react'
import { api, ApiError, type AgendamentoItem, type ClienteResumo, type ProcessoListItem } from './api'
import { appointmentProcessTypes } from './appointmentProcessTypes'

const dateFormat = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })
const timeFormat = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })

export function Agendamentos({ token, userId, onUnauthorized, onCreated }: {
  token: string; userId: string; onUnauthorized: () => void; onCreated: () => void
}) {
  const [items, setItems] = useState<AgendamentoItem[]>([])
  const [clients, setClients] = useState<ClienteResumo[]>([])
  const [processes, setProcesses] = useState<ProcessoListItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [clientId, setClientId] = useState('')
  const [processId, setProcessId] = useState('')
  const [reason, setReason] = useState<'AUDIENCIA' | 'COMPROMISSO'>('AUDIENCIA')
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)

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

  const close = useCallback(() => {
    if (saving) return
    setOpen(false)
    trigger.current?.focus()
  }, [saving])

  useEffect(() => {
    if (!open) return
    const element = dialog.current
    element?.showModal()
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { element?.close(); document.body.style.overflow = previousOverflow }
  }, [open])

  const clientProcesses = processes.filter(process => process.clienteId === clientId && process.status !== 'ARQUIVADO')
  const rows = useMemo(() => items.map(item => ({ item, processTypes: appointmentProcessTypes(item, processes) })), [items, processes])
  const filtered = rows.filter(({ item, processTypes }) => `${item.cliente.nome} ${item.titulo} ${processTypes.areas.join(' ')}`.toLocaleLowerCase('pt-BR').includes(query.trim().toLocaleLowerCase('pt-BR')))

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving) return
    setFormError('')
    const when = new Date(`${date}T${time}`)
    if (!clientId || !clients.some(client => client.id === clientId)) { setFormError('Selecione um cliente ativo.'); return }
    if (clientProcesses.length && !clientProcesses.some(process => process.id === processId)) { setFormError('Selecione o processo deste cliente.'); return }
    if (!date || !time || !Number.isFinite(when.getTime()) || when.getTime() <= Date.now()) { setFormError('Selecione uma data e um horário no futuro.'); return }
    setSaving(true)
    try {
      await api.createAppointment(token, { clienteId: clientId, processoId: processId || null, titulo: reason === 'AUDIENCIA' ? 'Audiência' : 'Reunião', tipo: reason, dataHora: when.toISOString() })
      setOpen(false)
      trigger.current?.focus()
      setReload(value => value + 1)
      onCreated()
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) onUnauthorized()
      else setFormError(cause instanceof Error ? cause.message : 'Não foi possível criar o agendamento.')
    } finally { setSaving(false) }
  }

  return <div className="appointments-page">
    <div className="page-heading"><div><div className="eyebrow">ESCRITÓRIO</div><h1>Agendamentos</h1><p className="subtitle">Organize as audiências e reuniões com seus clientes.</p></div><button ref={trigger} className="primary-button" disabled={loading || Boolean(error)} onClick={() => {
      setClientId(''); setProcessId(''); setReason('AUDIENCIA'); setDate(''); setTime(''); setFormError(''); setOpen(true)
    }}><Plus size={17}/> Novo agendamento</button></div>
    {error && <div className="page-error" role="alert"><span>{error}</span><button className="secondary-button" onClick={() => setReload(value => value + 1)}>Tentar novamente</button></div>}
    <div className="list-panel" aria-busy={loading}>
      <div className="list-toolbar"><label className="search-box"><Search size={16}/><input aria-label="Buscar agendamentos" placeholder="Buscar por cliente, motivo ou área" value={query} onChange={event => setQuery(event.target.value)}/></label><span>{filtered.length} {filtered.length === 1 ? 'agendamento' : 'agendamentos'}</span></div>
      {loading ? <div className="board-loading" role="status"><LoaderCircle size={20} className="spin"/> Carregando agendamentos...</div> : !error && <div className="table-scroll"><table><caption className="sr-only">Agendamentos em ordem de data</caption><thead><tr><th scope="col">CLIENTE</th><th scope="col">DATA E HORA</th><th scope="col">TIPO DO PROCESSO</th><th scope="col">MOTIVO</th></tr></thead><tbody>
        {filtered.map(({ item, processTypes }) => <tr key={item.id}><td><strong>{item.cliente.nome}</strong></td><td><time dateTime={item.dataHora}>{dateFormat.format(new Date(item.dataHora))}<small>{timeFormat.format(new Date(item.dataHora))}</small></time></td><td>{processTypes.areas.length ? <><div className="appointment-process-types">{processTypes.areas.map(area => <span key={area} className="area-tag">{area}</span>)}</div>{processTypes.fromClient && <small>Processos do cliente</small>}</> : <span className="muted">{processTypes.emptyLabel}</span>}</td><td>{item.titulo}</td></tr>)}
        {!filtered.length && <tr><td colSpan={4} className="table-empty"><CalendarDays size={24} aria-hidden="true"/><p>{query.trim() ? 'Nenhum agendamento encontrado para esta busca.' : 'Nenhum agendamento cadastrado ainda.'}</p>{!query.trim() && <small>Use “Novo agendamento” para agendar uma audiência ou reunião.</small>}</td></tr>}
      </tbody></table></div>}
    </div>
    {open && <dialog ref={dialog} className="process-modal appointment-dialog" aria-labelledby="appointment-title" onCancel={event => { event.preventDefault(); close() }} onClick={event => {
      if (event.target !== event.currentTarget) return
      const rect = event.currentTarget.getBoundingClientRect()
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) close()
    }}><form onSubmit={submit}>
      <header><div><span className="modal-kicker">AGENDA DO ESCRITÓRIO</span><h2 id="appointment-title">Novo agendamento</h2><p>Defina o cliente, o motivo e o horário do encontro.</p></div><button type="button" className="icon-button" aria-label="Fechar" disabled={saving} onClick={close}><X size={18}/></button></header>
      <fieldset disabled={saving} className="appointment-fields">
        <label>Cliente<select autoFocus required value={clientId} onChange={event => {
          const id = event.target.value
          setClientId(id)
          const options = processes.filter(process => process.clienteId === id && process.status !== 'ARQUIVADO')
          setProcessId(options.length === 1 ? options[0]?.id ?? '' : '')
          setFormError('')
        }}><option value="" disabled>Selecione um cliente</option>{clients.map(client => <option key={client.id} value={client.id}>{client.nome}</option>)}</select></label>
        {clientProcesses.length > 0 && <label>Processo<select required value={processId} onChange={event => setProcessId(event.target.value)}><option value="" disabled>Selecione um processo</option>{clientProcesses.map(process => <option key={process.id} value={process.id}>{process.area} · {process.titulo}{process.numeroProcesso ? ` · ${process.numeroProcesso}` : ''}</option>)}</select></label>}
        {clientId && !clientProcesses.length && <p className="appointment-hint">Este cliente não tem processos ativos. O agendamento será vinculado apenas ao cliente.</p>}
        <label>Motivo<select value={reason} onChange={event => setReason(event.target.value as typeof reason)}><option value="AUDIENCIA">Audiência</option><option value="COMPROMISSO">Reunião</option></select></label>
        <div className="appointment-datetime"><label>Data<input required type="date" value={date} onChange={event => setDate(event.target.value)}/></label><label>Horário<input required type="time" value={time} onChange={event => setTime(event.target.value)}/></label></div>
      </fieldset>
      {!clients.length && <div className="inline-error" role="alert">Cadastre um cliente ativo antes de criar um agendamento.</div>}
      {formError && <div className="inline-error" role="alert">{formError}</div>}
      <footer><button type="button" className="secondary-button" disabled={saving} onClick={close}>Cancelar</button><button type="submit" className="primary-button" disabled={saving || !clients.length}>{saving ? <LoaderCircle size={16} className="spin"/> : <Plus size={16}/>} {saving ? 'Salvando...' : 'Criar agendamento'}</button></footer>
    </form></dialog>}
  </div>
}
