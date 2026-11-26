import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Check, LoaderCircle, X } from 'lucide-react'
import { api, ApiError, type ClienteDetalhe, type ClienteResumo, type ProcessoEdicao, type ProcessoListItem } from './api'
import { isValidNumeroProcesso } from './validation'

export type CadastroEmEdicao = { tipo: 'client'; item: ClienteResumo } | { tipo: 'process'; item: ProcessoListItem }

export function EditarCadastro({ target, token, onClose, onSaved, onUnauthorized }: {
  target: CadastroEmEdicao
  token: string
  onClose: () => void
  onSaved: (message: string) => void
  onUnauthorized: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [retry, setRetry] = useState(0)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [fields, setFields] = useState<Record<string, string>>({})
  const [name, setName] = useState('')
  const [document, setDocument] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [originalClient, setOriginalClient] = useState<ClienteDetalhe | null>(null)
  const [process, setProcess] = useState<ProcessoEdicao>({ titulo: '', numeroProcesso: null, area: 'INSS', dataAbertura: '', tribunal: null })
  const isClient = target.tipo === 'client'

  useEffect(() => {
    const element = dialog.current
    const previousFocus = window.document.activeElement
    const previousOverflow = window.document.body.style.overflow
    element?.showModal()
    window.document.body.style.overflow = 'hidden'
    return () => {
      element?.close()
      window.document.body.style.overflow = previousOverflow
      if (previousFocus instanceof HTMLElement) previousFocus.focus()
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setLoadError('')
    const load = async () => {
      try {
        if (target.tipo === 'client') {
          const detail = await api.client(token, target.item.id)
          if (cancelled) return
          setOriginalClient(detail); setName(detail.nome); setDocument(detail.cpfCnpj ?? ''); setEmail(detail.email ?? ''); setPhone(detail.telefones[0]?.numero ?? '')
        } else {
          const detail = await api.process(token, target.item.id)
          if (cancelled) return
          setProcess({ titulo: detail.titulo, numeroProcesso: detail.numeroProcesso, area: detail.area, dataAbertura: detail.dataAbertura.slice(0, 10), tribunal: detail.tribunal })
        }
      } catch (cause) {
        if (cancelled) return
        if (cause instanceof ApiError && cause.status === 401) onUnauthorized()
        else setLoadError(cause instanceof Error ? cause.message : 'Não foi possível carregar o cadastro.')
      } finally { if (!cancelled) setLoading(false) }
    }
    void load()
    return () => { cancelled = true }
  }, [target, token, retry, onUnauthorized])

  useEffect(() => {
    if (!loading && !loadError) dialog.current?.querySelector<HTMLInputElement>('input')?.focus()
  }, [loading, loadError])

  const fieldError = (field: string) => fields[field] ? <span id={`edit-${field}-error`} className="inline-error field-error" role="alert">{fields[field]}</span> : null
  const fieldProps = (field: string) => ({ 'aria-invalid': Boolean(fields[field]), 'aria-describedby': fields[field] ? `edit-${field}-error` : undefined })
  const clearField = (field: string) => setFields(current => ({ ...current, [field]: '' }))

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (saving || loading || loadError) return
    setError('')
    const invalid: Record<string, string> = {}
    if (isClient) {
      if (name.trim().length < 2 || name.trim().length > 160) invalid.name = 'O nome precisa ter entre 2 e 160 caracteres.'
      if (email.trim() && (email.trim().length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))) invalid.email = 'Informe um e-mail válido.'
      const digits = phone.replace(/\D/g, '')
      if (phone.trim() && digits.length !== 10 && digits.length !== 11) invalid.phone = 'Informe um telefone com DDD e 10 ou 11 dígitos.'
    } else {
      if (process.titulo.trim().length < 3 || process.titulo.trim().length > 200) invalid.title = 'O título precisa ter entre 3 e 200 caracteres.'
      if (!isValidNumeroProcesso(process.numeroProcesso ?? '')) invalid.number = 'Use até 100 caracteres, sem quebras de linha ou caracteres de controle.'
      const today = new Date().toLocaleDateString('sv-SE')
      if (!process.dataAbertura || process.dataAbertura > today) invalid.date = 'Informe uma data de abertura válida, até hoje.'
    }
    setFields(invalid)
    if (Object.keys(invalid).length) return
    setSaving(true)
    try {
      if (isClient) {
        if (!originalClient) return
        // The endpoint replaces the phone array; retain every additional phone.
        const original = originalClient.telefones
        const phoneChanged = phone.trim() !== (original[0]?.numero ?? '')
        const telefones = phone.trim() ? [{ tipo: original[0]?.tipo ?? 'CELULAR' as const, numero: phone.trim() }, ...original.slice(1)] : original.slice(1)
        await api.updateClient(token, target.item.id, { nome: name.trim(), cpfCnpj: document.trim() || null, email: email.trim() || null, ...(phoneChanged ? { telefones } : {}) })
      } else {
        await api.updateProcess(token, target.item.id, { ...process, titulo: process.titulo.trim(), numeroProcesso: process.numeroProcesso?.trim() || null, tribunal: process.tribunal?.trim() || null })
      }
      onSaved(isClient ? 'Cliente atualizado com sucesso' : 'Processo atualizado com sucesso')
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) onUnauthorized()
      else setError(cause instanceof Error ? cause.message : 'Não foi possível salvar as alterações.')
    } finally { setSaving(false) }
  }

  return <dialog ref={dialog} className="process-modal edit-dialog" aria-labelledby="edit-title" onCancel={event => { event.preventDefault(); if (!saving) onClose() }} onClick={event => {
    if (saving || event.target !== event.currentTarget) return
    const rect = event.currentTarget.getBoundingClientRect()
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose()
  }}>
    <form noValidate onSubmit={submit}>
      <header><div><span className="modal-kicker">CADASTRO NO ADLO</span><h2 id="edit-title">{isClient ? 'Editar cliente' : 'Editar processo'}</h2><p>{isClient ? 'Atualize os dados do cliente.' : 'Atualize os dados principais do processo.'}</p></div><button type="button" className="icon-button" aria-label="Fechar edição" disabled={saving} onClick={onClose}><X size={18}/></button></header>
      {loading ? <div className="edit-loading" role="status"><LoaderCircle size={20} className="spin"/> Carregando dados...</div> : loadError ? <div className="edit-load-error"><p className="inline-error" role="alert">{loadError}</p><button type="button" className="secondary-button" onClick={() => setRetry(value => value + 1)}>Tentar novamente</button></div> : <>
        <fieldset className="edit-fields" disabled={saving}>
          {isClient ? <>
            <label>Nome completo<input maxLength={160} value={name} {...fieldProps('name')} onChange={event => { setName(event.target.value); clearField('name') }}/>{fieldError('name')}</label>
            <label>CPF / CNPJ<input maxLength={18} value={document} onChange={event => setDocument(event.target.value)} placeholder="Opcional"/></label>
            <label>E-mail<input type="email" maxLength={254} value={email} {...fieldProps('email')} onChange={event => { setEmail(event.target.value); clearField('email') }} placeholder="cliente@email.com"/>{fieldError('email')}</label>
            <label>Telefone principal<input type="tel" maxLength={20} value={phone} {...fieldProps('phone')} onChange={event => { setPhone(event.target.value); clearField('phone') }} placeholder="(11) 99999-9999"/>{fieldError('phone')}</label>
          </> : <>
            <label>Nome do processo<input maxLength={200} value={process.titulo} {...fieldProps('title')} onChange={event => { setProcess(current => ({ ...current, titulo: event.target.value })); clearField('title') }}/>{fieldError('title')}</label>
            <label>Número do processo<input maxLength={100} value={process.numeroProcesso ?? ''} {...fieldProps('number')} onChange={event => { setProcess(current => ({ ...current, numeroProcesso: event.target.value })); clearField('number') }} placeholder="Opcional — judicial ou administrativo"/>{fieldError('number')}</label>
            <label>Cliente<input readOnly value={target.tipo === 'process' ? target.item.cliente.nome : ''}/></label>
            <label>Área<select value={process.area} onChange={event => setProcess(current => ({ ...current, area: event.target.value as ProcessoEdicao['area'] }))}><option value="INSS">INSS</option><option value="DPVAT">DPVAT</option></select></label>
            <label>Data de abertura<input type="date" value={process.dataAbertura} {...fieldProps('date')} onChange={event => { setProcess(current => ({ ...current, dataAbertura: event.target.value })); clearField('date') }}/>{fieldError('date')}</label>
            <label>Tribunal<input maxLength={120} value={process.tribunal ?? ''} onChange={event => setProcess(current => ({ ...current, tribunal: event.target.value }))} placeholder="Opcional"/></label>
          </>}
        </fieldset>
        {error && <div className="inline-error" role="alert">{error}</div>}
      </>}
      <footer><button type="button" className="secondary-button" disabled={saving} onClick={onClose}>Cancelar</button><button type="submit" className="primary-button" disabled={loading || saving || Boolean(loadError)}>{saving ? <LoaderCircle size={16} className="spin"/> : <Check size={16}/>} {saving ? 'Salvando...' : 'Salvar alterações'}</button></footer>
    </form>
  </dialog>
}
