import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowDown, ArrowUp, Check, ChevronDown, LoaderCircle, Pencil, Plus, Trash2, X } from 'lucide-react'
import { api, ApiError, type BoardColumn, type BoardColumnInput, type BoardDetail } from './api'

const maxColumns = 20
const colors = [
  { value: '#6b7280', name: 'Cinza' }, { value: '#ef4444', name: 'Vermelho' },
  { value: '#f59e0b', name: 'Amarelo' }, { value: '#22c55e', name: 'Verde' },
  { value: '#06b6d4', name: 'Ciano' }, { value: '#3b82f6', name: 'Azul' },
  { value: '#8b5cf6', name: 'Roxo' }, { value: '#ec4899', name: 'Rosa' },
]
const statuses: Record<string, string> = { TRIAGEM: 'Triagem', DOCUMENTACAO: 'Documentação', PROTOCOLO: 'Protocolo', EM_ANDAMENTO: 'Em andamento', AGUARDANDO: 'Aguardando', CONCLUIDO: 'Concluído', ARQUIVADO: 'Arquivado' }
const defaultColumn = (): BoardColumnInput => ({ nome: '', cor: '#6b7280', status: null })

export function PersonalizarQuadro({ board, token, initialColumnId, initialAdding, onClose, onChanged, onUnauthorized, onNotice }: {
  board: BoardDetail; token: string; initialColumnId: string | null; initialAdding: boolean
  onClose: () => void; onChanged: () => Promise<void>; onUnauthorized: () => void; onNotice: (message: string) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [name, setName] = useState(board.nome)
  const [busy, setBusy] = useState(false)
  const [stale, setStale] = useState(false)
  const [error, setError] = useState('')
  const [expanded, setExpanded] = useState<string | null>(initialColumnId)
  const [adding, setAdding] = useState(initialAdding)
  const [newColumn, setNewColumn] = useState(defaultColumn)
  const disabled = busy || stale

  useEffect(() => {
    const element = dialog.current
    const previousFocus = document.activeElement
    const overflow = document.body.style.overflow
    element?.showModal(); document.body.style.overflow = 'hidden'
    const target = initialAdding ? element?.querySelector<HTMLInputElement>('.settings-new-column input') : initialColumnId ? element?.querySelector<HTMLElement>(`[data-column-id="${CSS.escape(initialColumnId)}"] input`) : element?.querySelector<HTMLInputElement>('input')
    target?.focus()
    return () => { element?.close(); document.body.style.overflow = overflow; if (previousFocus instanceof HTMLElement) previousFocus.focus() }
  }, [initialColumnId, initialAdding])

  useEffect(() => { setName(board.nome) }, [board.nome])

  const perform = async (mutation: () => Promise<unknown>, message: string, afterSave?: () => void) => {
    if (disabled) return
    setBusy(true); setError('')
    try {
      await mutation()
      afterSave?.()
      onNotice(message)
      try { await onChanged() }
      catch (cause) {
        if (cause instanceof ApiError && cause.status === 401) { onUnauthorized(); return }
        setStale(true)
        setError('A alteração foi salva, mas não foi possível recarregar o quadro. Atualize os dados antes de continuar.')
      }
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) onUnauthorized()
      else setError(cause instanceof Error ? cause.message : 'Não foi possível salvar a alteração.')
    } finally { setBusy(false) }
  }

  const rename = (event: FormEvent) => {
    event.preventDefault()
    if (name.trim().length < 2 || name.trim().length > 80) { setError('O nome do quadro precisa ter entre 2 e 80 caracteres.'); return }
    void perform(() => api.renameBoard(token, board.id, name.trim()), 'Nome do quadro atualizado')
  }

  const add = (event: FormEvent) => {
    event.preventDefault()
    if (!newColumn.nome.trim()) { setError('Informe o nome da nova coluna.'); return }
    void perform(() => api.createColumn(token, board.id, { ...newColumn, nome: newColumn.nome.trim() }), 'Coluna adicionada', () => { setAdding(false); setNewColumn(defaultColumn()) })
  }

  return <dialog ref={dialog} className="process-modal board-settings-dialog" aria-labelledby="board-settings-title" onCancel={event => { event.preventDefault(); if (!busy) onClose() }} onClick={event => {
    if (busy || event.target !== event.currentTarget) return
    const rect = event.currentTarget.getBoundingClientRect()
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose()
  }}>
    <header><div><span className="modal-kicker">SEU FLUXO DE TRABALHO</span><h2 id="board-settings-title">Personalizar quadro</h2><p>Organize as colunas e as etapas do seu escritório.</p></div><button type="button" className="icon-button" aria-label="Fechar personalização" disabled={busy} onClick={onClose}><X size={18}/></button></header>
    <form className="board-rename-form" onSubmit={rename} noValidate><label>Nome do quadro<input value={name} onChange={event => setName(event.target.value)} maxLength={80} disabled={disabled}/></label><button type="submit" className="secondary-button" disabled={disabled || name.trim() === board.nome}><Check size={15}/> Salvar nome</button></form>
    <div className="settings-columns-heading"><div><h3>Colunas <span>{board.colunas.length} de {maxColumns}</span></h3><p>Altere a ordem usando as setas.</p></div><button type="button" className="secondary-button" disabled={disabled || adding || board.colunas.length >= maxColumns} onClick={() => { setAdding(true); setError('') }}><Plus size={15}/> Adicionar coluna</button></div>
    {error && <div className="settings-error" role="alert"><p className="inline-error">{error}</p>{stale && <button type="button" className="secondary-button" disabled={busy} onClick={async () => {
      setBusy(true)
      try { await onChanged(); setStale(false); setError('') }
      catch (cause) { if (cause instanceof ApiError && cause.status === 401) onUnauthorized() }
      finally { setBusy(false) }
    }}>Atualizar dados</button>}</div>}
    {adding && <form className="settings-new-column" onSubmit={add} noValidate><h3>Nova coluna</h3><fieldset disabled={disabled}><ColumnFields value={newColumn} onChange={setNewColumn} usedStatuses={board.colunas.flatMap(column => column.status ? [column.status] : [])}/></fieldset><footer><button type="button" className="secondary-button" disabled={busy} onClick={() => setAdding(false)}>Cancelar</button><button type="submit" className="primary-button" disabled={disabled}>{busy ? <LoaderCircle size={15} className="spin"/> : <Plus size={15}/>} Criar coluna</button></footer></form>}
    <div className="settings-column-list">{board.colunas.map((column, index) => <ColumnEditor key={column.id} column={column} expanded={expanded === column.id} disabled={disabled} index={index} total={board.colunas.length} usedStatuses={board.colunas.filter(item => item.id !== column.id).flatMap(item => item.status ? [item.status] : [])}
      onToggle={() => { setExpanded(current => current === column.id ? null : column.id); setError('') }}
      onSave={input => { if (!input.nome.trim()) { setError('Informe o nome da coluna.'); return }; void perform(() => api.updateColumn(token, board.id, column.id, { ...input, nome: input.nome.trim() }), 'Coluna atualizada', () => setExpanded(null)) }}
      onMove={position => void perform(() => api.updateColumn(token, board.id, column.id, { posicao: position }), 'Ordem das colunas atualizada')}
      onDelete={() => void perform(() => api.deleteColumn(token, board.id, column.id), 'Coluna removida')}/>)}</div>
    {!board.colunas.length && !adding && <div className="settings-empty"><p>Este quadro ainda não tem colunas.</p><span>Adicione uma coluna para começar a organizar os processos.</span></div>}
    <p className="settings-hint">As alterações são salvas a cada ação. Para excluir uma coluna com processos, mova os cards para outra coluna primeiro.</p>
    <footer><span className="settings-saving" role="status">{busy && <><LoaderCircle size={15} className="spin"/> Salvando...</>}</span><button type="button" className="primary-button" disabled={busy} onClick={onClose}>Concluir</button></footer>
  </dialog>
}

function ColumnEditor({ column, expanded, disabled, index, total, usedStatuses, onToggle, onSave, onMove, onDelete }: {
  column: BoardColumn; expanded: boolean; disabled: boolean; index: number; total: number; usedStatuses: string[]
  onToggle: () => void; onSave: (input: BoardColumnInput) => void; onMove: (position: number) => void; onDelete: () => void
}) {
  const [value, setValue] = useState<BoardColumnInput>({ nome: column.nome, cor: column.cor ?? '#6b7280', status: column.status })
  useEffect(() => { setValue({ nome: column.nome, cor: column.cor ?? '#6b7280', status: column.status }) }, [column.nome, column.cor, column.status, expanded])
  return <section className={`settings-column ${expanded ? 'expanded' : ''}`} data-column-id={column.id}>
    <div className="settings-column-summary"><button type="button" className="settings-column-title" aria-label={`Editar coluna ${column.nome}`} aria-expanded={expanded} disabled={disabled} onClick={onToggle}><i style={{ background: column.cor ?? '#6b7280' }}/><span>{column.nome}<small>{column.cards.length} {column.cards.length === 1 ? 'processo' : 'processos'}</small></span><ChevronDown size={15}/></button><div className="settings-column-actions"><button type="button" className="icon-button" aria-label={`Mover ${column.nome} para a esquerda`} disabled={disabled || index === 0} onClick={() => onMove(index - 1)}><ArrowUp size={16}/></button><button type="button" className="icon-button" aria-label={`Mover ${column.nome} para a direita`} disabled={disabled || index === total - 1} onClick={() => onMove(index + 1)}><ArrowDown size={16}/></button><button type="button" className="icon-button" aria-label={`Excluir coluna ${column.nome}`} disabled={disabled || column.cards.length > 0} title={column.cards.length ? 'Mova os processos antes de excluir esta coluna' : 'Excluir coluna vazia'} onClick={onDelete}><Trash2 size={16}/></button></div></div>
    {expanded && <form onSubmit={event => { event.preventDefault(); onSave(value) }} noValidate><fieldset disabled={disabled}><ColumnFields value={value} onChange={setValue} usedStatuses={usedStatuses}/></fieldset><footer><button type="button" className="secondary-button" disabled={disabled} onClick={onToggle}>Cancelar</button><button type="submit" className="primary-button" disabled={disabled}><Pencil size={15}/> Salvar coluna</button></footer></form>}
  </section>
}

function ColumnFields({ value, onChange, usedStatuses }: { value: BoardColumnInput; onChange: (value: BoardColumnInput) => void; usedStatuses: string[] }) {
  return <div className="column-fields"><label>Nome da coluna<input value={value.nome} onChange={event => onChange({ ...value, nome: event.target.value })} maxLength={60} placeholder="Ex.: Em análise"/></label><div className="column-color-field"><label>Cor da bolinha<span className="column-custom-color"><input type="color" value={value.cor} onChange={event => onChange({ ...value, cor: event.target.value })}/><span>{value.cor}</span></span></label><div className="column-color-swatches" aria-label="Cores sugeridas">{colors.map(color => <button type="button" key={color.value} className="color-swatch" style={{ background: color.value }} aria-label={color.name} aria-pressed={value.cor === color.value} onClick={() => onChange({ ...value, cor: color.value })}>{value.cor === color.value && <Check size={13}/>}</button>)}</div></div><label>Etapa do processo<select value={value.status ?? ''} onChange={event => onChange({ ...value, status: event.target.value || null })}><option value="">Sem vínculo com etapa</option>{Object.entries(statuses).map(([status, name]) => <option key={status} value={status} disabled={usedStatuses.includes(status)}>{name}{usedStatuses.includes(status) ? ' (já vinculada)' : ''}</option>)}</select><small>Ao mover um card para esta coluna, a etapa vinculada será aplicada ao processo.</small></label></div>
}
