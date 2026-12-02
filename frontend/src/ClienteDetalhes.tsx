import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { ArrowLeft, BriefcaseBusiness, CalendarDays, Check, Download, FileText, History, LoaderCircle, Mail, Phone, Plus, StickyNote, Upload, UserRound, X } from 'lucide-react'
import { api, ApiError, type AgendamentoItem, type CanalAtendimento, type ClienteDetalhe, type DocumentoItem, type NotaItem, type ProcessoListItem } from './api'
import { clientHref, type ClientTab } from './clientNavigation'
import { clientHistory } from './clientHistory'

const channels: Record<CanalAtendimento, string> = { PRESENCIAL: 'Presencial', TELEFONE: 'Telefone', WHATSAPP: 'WhatsApp', EMAIL: 'E-mail' }
const formatDate = (date: string) => new Date(date).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
const fileAccept = '.pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.odt'
const maxFileSize = 20 * 1024 * 1024
const historyIcons = { cliente: UserRound, documento: FileText, nota: StickyNote, processo: BriefcaseBusiness, agendamento: CalendarDays }

interface ClientData { client: ClienteDetalhe; documents: DocumentoItem[]; notes: NotaItem[]; processes: ProcessoListItem[]; appointments: AgendamentoItem[] }

export function ClienteDetalhes({ clientId, tab, token, onUnauthorized, onNotice }: {
  clientId: string; tab: ClientTab; token: string; onUnauthorized: () => void; onNotice: (message: string) => void
}) {
  const [data, setData] = useState<ClientData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  const [modal, setModal] = useState<'upload' | 'note' | null>(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [subject, setSubject] = useState('')
  const [content, setContent] = useState('')
  const [channel, setChannel] = useState<CanalAtendimento>('PRESENCIAL')
  const [processId, setProcessId] = useState('')
  const [downloading, setDownloading] = useState<string | null>(null)
  const [downloadError, setDownloadError] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    const section = { documentos: 'Documentos', notas: 'Notas', historico: 'Histórico' }[tab]
    document.title = error ? 'Cliente indisponível | ADLO' : `${section} · ${data?.client.nome ?? 'Cliente'} | ADLO`
  }, [tab, data?.client.nome, error])

  useEffect(() => {
    let cancelled = false
    setLoading(true); setError('')
    Promise.all([api.client(token, clientId), api.clientDocuments(token, clientId), api.clientNotes(token, clientId), api.clientProcesses(token, clientId), api.clientAppointments(token, clientId)])
      .then(([client, documents, notes, processes, appointments]) => { if (!cancelled) setData({ client, documents, notes, processes, appointments }) })
      .catch((cause: unknown) => {
        if (cancelled) return
        if (cause instanceof ApiError && cause.status === 401) onUnauthorized()
        else setError(cause instanceof Error ? cause.message : 'Não foi possível carregar os dados do cliente.')
      })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [clientId, token, reload, onUnauthorized])

  useEffect(() => {
    if (!loading && !error && reload === 0) heading.current?.focus()
  }, [loading, error, reload])

  const openModal = (type: 'upload' | 'note') => {
    setFile(null); setSubject(''); setContent(''); setChannel('PRESENCIAL'); setProcessId(''); setFormError(''); setModal(type)
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (saving) return
    setFormError('')
    if (modal === 'upload') {
      if (!file) { setFormError('Selecione um documento para enviar.'); return }
      if (!file.size || file.size > maxFileSize) { setFormError('Escolha um arquivo não vazio de até 20 MB.'); return }
      if (!/\.(pdf|jpe?g|png|webp|docx?|odt)$/i.test(file.name)) { setFormError('Escolha um PDF, imagem (JPG, PNG ou WebP), Word ou ODT.'); return }
    } else {
      if (subject.trim().length < 2 || subject.trim().length > 200) { setFormError('O assunto precisa ter entre 2 e 200 caracteres.'); return }
      if (!content.trim() || content.trim().length > 20000) { setFormError('A nota precisa ter entre 1 e 20.000 caracteres.'); return }
    }
    setSaving(true)
    try {
      if (modal === 'upload' && file) await api.uploadDocument(token, clientId, file)
      else await api.createNote(token, clientId, { assunto: subject.trim(), conteudo: content.trim(), canal: channel, processoId: processId || null })
      onNotice(modal === 'upload' ? 'Documento adicionado com sucesso' : 'Nota registrada com sucesso')
      setModal(null); setFile(null); setReload(value => value + 1)
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) onUnauthorized()
      else setFormError(cause instanceof Error ? cause.message : 'Não foi possível salvar. Tente novamente.')
    } finally { setSaving(false) }
  }

  const download = async (document: DocumentoItem) => {
    if (downloading) return
    setDownloading(document.id); setDownloadError('')
    try {
      const blob = await api.documentContent(token, clientId, document.id)
      const url = URL.createObjectURL(blob)
      const link = window.document.createElement('a')
      link.href = url; link.download = document.nomeArquivo
      window.document.body.append(link); link.click(); link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) onUnauthorized()
      else setDownloadError(cause instanceof Error ? cause.message : 'Não foi possível baixar o documento.')
    } finally { setDownloading(null) }
  }

  const tabs = [{ key: 'documentos', label: 'Documentos', icon: FileText, count: data?.documents.length ?? 0 }, { key: 'notas', label: 'Notas', icon: StickyNote, count: data?.notes.length ?? 0 }, { key: 'historico', label: 'Histórico', icon: History }] as const

  return <div className="client-detail">
    <a href="#clientes" className="client-back"><ArrowLeft size={16}/> Voltar para clientes</a>
    {loading ? <div className="board-loading" role="status"><LoaderCircle size={21} className="spin"/> Carregando dados do cliente...</div> : error ? <div className="page-error" role="alert"><span>{error}</span><button className="secondary-button" onClick={() => setReload(value => value + 1)}>Tentar novamente</button></div> : data && <>
      <div className="page-heading"><div><div className="eyebrow">CADASTRO DO CLIENTE</div><h1 ref={heading} tabIndex={-1}>{data.client.nome}</h1><div className="client-contact"><span className={`status-pill ${data.client.ativo ? '' : 'inactive'}`}>{data.client.ativo ? 'Ativo' : 'Inativo'}</span>{data.client.cpfCnpj && <span>{data.client.cpfCnpj}</span>}{data.client.email && <span><Mail size={14}/>{data.client.email}</span>}{data.client.telefones[0] && <span><Phone size={14}/>{data.client.telefones[0].numero}</span>}</div></div></div>
      <nav className="client-tabs" aria-label="Seções do cliente">{tabs.map(item => <a key={item.key} href={clientHref(clientId, item.key)} aria-current={tab === item.key ? 'page' : undefined} className={tab === item.key ? 'selected' : ''}><item.icon size={17}/>{item.label}{'count' in item && <span>{item.count}</span>}</a>)}</nav>
      <section className="client-section" aria-label={tabs.find(item => item.key === tab)?.label}>
        <div className="client-section-heading"><div><h2>{tab === 'documentos' ? 'Documentos do cliente' : tab === 'notas' ? 'Notas e atendimentos' : 'Histórico do cliente'}</h2><p>{tab === 'documentos' ? 'Arquivos e anexos organizados em um só lugar.' : tab === 'notas' ? 'Registros das conversas e informações importantes.' : 'Atividades registradas, da mais recente à mais antiga.'}</p></div>{tab === 'documentos' && <button type="button" className="primary-button" disabled={!data.client.ativo} onClick={() => openModal('upload')}><Upload size={16}/> Adicionar documento</button>}{tab === 'notas' && <button type="button" className="primary-button" onClick={() => openModal('note')}><Plus size={16}/> Nova nota</button>}</div>
        {tab === 'documentos' && <>
          {!data.client.ativo && <p className="client-info">O cliente está inativo. Os documentos existentes continuam disponíveis para download.</p>}
          {downloadError && <p className="inline-error" role="alert">{downloadError}</p>}
          {data.documents.length ? <div className="list-panel"><div className="table-scroll"><table><thead><tr><th scope="col">DOCUMENTO</th><th scope="col">ENVIADO EM</th><th scope="col">ENVIADO POR</th><th scope="col"><span className="sr-only">Ações</span></th></tr></thead><tbody>{data.documents.map(document => <tr key={document.id}><td><div className="document-name"><span className="document-icon"><FileText size={20}/></span><div><strong>{document.nomeArquivo}</strong><small>{fileSize(document.tamanhoBytes)}</small></div></div></td><td><time dateTime={document.dataUpload}>{formatDate(document.dataUpload)}</time></td><td>{document.enviadoPor?.nome ?? 'Não informado'}</td><td className="table-actions"><button type="button" className="icon-button" title="Baixar documento" aria-label={`Baixar ${document.nomeArquivo}`} disabled={downloading !== null} onClick={() => void download(document)}>{downloading === document.id ? <LoaderCircle size={17} className="spin"/> : <Download size={17}/>}</button></td></tr>)}</tbody></table></div></div> : <EmptyState icon={<FileText size={25}/>} title="Nenhum documento adicionado" text="Adicione os arquivos relacionados a este cliente para encontrá-los aqui."/>}
        </>}
        {tab === 'notas' && <>
          {data.client.observacoes && <article className="client-note"><span className="client-note-label">OBSERVAÇÕES DO CADASTRO</span><p className="note-content">{data.client.observacoes}</p></article>}
          {data.notes.length ? <div className="client-notes">{data.notes.map(note => <article className="client-note" key={note.id}><header><h3>{note.assunto}</h3><span className="status-pill">{channels[note.canal]}</span></header><p className="note-content">{note.conteudo}</p><footer><span>{note.usuario?.nome ?? 'Autor não informado'}</span><time dateTime={note.ocorridoEm}>{formatDate(note.ocorridoEm)}</time>{note.processo && <span><BriefcaseBusiness size={14}/>{note.processo.titulo}</span>}</footer></article>)}</div> : <EmptyState icon={<StickyNote size={25}/>} title="Nenhuma nota registrada" text="Registre atendimentos e informações importantes sobre este cliente."/>}
        </>}
        {tab === 'historico' && <ol className="client-timeline">{clientHistory(data.client, data.documents, data.notes, data.processes, data.appointments).map(event => { const Icon = historyIcons[event.kind]; return <li key={event.id}><span className="timeline-icon"><Icon size={17}/></span><div><h3>{event.title}</h3><p>{event.description}</p><time dateTime={event.date}>{formatDate(event.date)}</time></div></li> })}</ol>}
      </section>
    </>}
    {modal && <ClientDialog title={modal === 'upload' ? 'Adicionar documento' : 'Nova nota'} saving={saving} onClose={() => setModal(null)}>
      <form noValidate onSubmit={submit}>
        <fieldset className="client-form-fields" disabled={saving}>
          {modal === 'upload' ? <><label className="document-picker"><Upload size={25}/><span>Selecione um documento</span><input type="file" accept={fileAccept} aria-label="Documento" onChange={event => { setFile(event.target.files?.[0] ?? null); setFormError('') }}/></label>{file && <p className="selected-file">{file.name}<small>{fileSize(file.size)}</small></p>}<p className="client-info">PDF, JPG, PNG, WebP, Word ou ODT. Até 20 MB por arquivo.</p></> : <>
            <label>Assunto<input value={subject} onChange={event => setSubject(event.target.value)} maxLength={200} placeholder="Ex.: Conversa sobre o andamento do processo"/></label>
            <label>Nota<textarea rows={5} value={content} onChange={event => setContent(event.target.value)} maxLength={20000} placeholder="Registre as informações do atendimento..."/></label>
            <label>Canal do atendimento<select value={channel} onChange={event => setChannel(event.target.value as CanalAtendimento)}>{Object.entries(channels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
            {Boolean(data?.processes.length) && <label>Processo relacionado<select value={processId} onChange={event => setProcessId(event.target.value)}><option value="">Sem vínculo com processo</option>{data?.processes.map(process => <option key={process.id} value={process.id}>{process.area} · {process.titulo}</option>)}</select></label>}
          </>}
        </fieldset>
        {formError && <div className="inline-error" role="alert">{formError}</div>}
        <footer><button type="button" className="secondary-button" disabled={saving} onClick={() => setModal(null)}>Cancelar</button><button type="submit" className="primary-button" disabled={saving}>{saving ? <LoaderCircle size={16} className="spin"/> : <Check size={16}/>} {saving ? 'Salvando...' : modal === 'upload' ? 'Enviar documento' : 'Salvar nota'}</button></footer>
      </form>
    </ClientDialog>}
  </div>
}

function EmptyState({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return <div className="client-empty"><span>{icon}</span><h3>{title}</h3><p>{text}</p></div>
}

function fileSize(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`
}

function ClientDialog({ title, saving, onClose, children }: { title: string; saving: boolean; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = ref.current
    const previousFocus = document.activeElement
    const previousOverflow = document.body.style.overflow
    element?.showModal(); document.body.style.overflow = 'hidden'
    element?.querySelector<HTMLInputElement>('input')?.focus()
    return () => { element?.close(); document.body.style.overflow = previousOverflow; if (previousFocus instanceof HTMLElement) previousFocus.focus() }
  }, [])
  return <dialog ref={ref} className="process-modal client-dialog" aria-labelledby="client-dialog-title" onCancel={event => { event.preventDefault(); if (!saving) onClose() }} onClick={event => {
    if (saving || event.target !== event.currentTarget) return
    const rect = event.currentTarget.getBoundingClientRect()
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose()
  }}><header><div><span className="modal-kicker">CADASTRO DO CLIENTE</span><h2 id="client-dialog-title">{title}</h2></div><button type="button" className="icon-button" aria-label="Fechar" disabled={saving} onClick={onClose}><X size={18}/></button></header>{children}</dialog>
}
