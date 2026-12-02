import { useEffect, useRef, useState } from 'react'
import { FileText, History, MoreHorizontal, StickyNote } from 'lucide-react'
import { clientHref } from './clientNavigation'

export function ClientActions({ id, name }: { id: string; name: string }) {
  const menu = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [position, setPosition] = useState({ top: 0, left: 0 })

  useEffect(() => {
    if (!open) return
    const close = () => menu.current?.hidePopover()
    window.addEventListener('resize', close)
    window.addEventListener('scroll', close, true)
    return () => { window.removeEventListener('resize', close); window.removeEventListener('scroll', close, true) }
  }, [open])

  return <>
    <button ref={button} type="button" className="icon-button" title="Mais opções" aria-label={`Mais opções de ${name}`} aria-expanded={open} aria-controls={`client-menu-${id}`} onClick={() => {
      if (open) { menu.current?.hidePopover(); return }
      const rect = button.current?.getBoundingClientRect()
      if (rect) setPosition({ top: rect.bottom + 180 > window.innerHeight ? Math.max(8, rect.top - 164) : rect.bottom + 6, left: Math.max(8, Math.min(rect.right - 220, window.innerWidth - 228)) })
      menu.current?.showPopover()
      menu.current?.querySelector<HTMLAnchorElement>('a')?.focus()
    }}><MoreHorizontal size={18}/></button>
    <div ref={menu} id={`client-menu-${id}`} popover="auto" className="client-actions-menu" style={position} aria-label={`Opções de ${name}`} onToggle={event => setOpen(event.newState === 'open')} onKeyDown={event => {
      if (event.key === 'Escape') button.current?.focus()
    }}>
      <a href={clientHref(id, 'documentos')} onClick={() => menu.current?.hidePopover()}><FileText size={16}/> Documentos e anexos</a>
      <a href={clientHref(id, 'notas')} onClick={() => menu.current?.hidePopover()}><StickyNote size={16}/> Notas do cliente</a>
      <a href={clientHref(id, 'historico')} onClick={() => menu.current?.hidePopover()}><History size={16}/> Ver histórico</a>
    </div>
  </>
}
