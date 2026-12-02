import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { BriefcaseBusiness, CalendarDays, GripVertical, LayoutGrid, LogOut, Menu, PanelLeftClose, PanelLeftOpen, Users, X } from 'lucide-react'
import type { UserProfile } from './api'

type Page = 'kanban' | 'processes' | 'clients' | 'appointments'
const links = [
  { page: 'kanban', hash: 'kanban', label: 'Quadro', icon: LayoutGrid },
  { page: 'processes', hash: 'processos', label: 'Processos', icon: BriefcaseBusiness },
  { page: 'clients', hash: 'clientes', label: 'Clientes', icon: Users },
  { page: 'appointments', hash: 'agendamentos', label: 'Agendamentos', icon: CalendarDays },
] as const
const clampWidth = (width: number) => Math.max(220, Math.min(340, width))

export function WorkspaceLayout({ page, profile, onLogout, children }: {
  page: Page
  profile: UserProfile | null
  onLogout: () => void
  children: ReactNode
}) {
  const [mobile, setMobile] = useState(() => window.matchMedia('(max-width:760px)').matches)
  const [open, setOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const [width, setWidth] = useState(252)
  const sidebar = useRef<HTMLElement>(null)
  const main = useRef<HTMLElement>(null)
  const opener = useRef<HTMLButtonElement>(null)
  const stopResize = useRef<(() => void) | null>(null)

  useEffect(() => {
    const media = window.matchMedia('(max-width:760px)')
    const changed = () => { stopResize.current?.(); setMobile(media.matches); setOpen(false) }
    media.addEventListener('change', changed)
    return () => { media.removeEventListener('change', changed); stopResize.current?.() }
  }, [])

  useEffect(() => {
    const close = () => setOpen(false)
    window.addEventListener('hashchange', close)
    return () => window.removeEventListener('hashchange', close)
  }, [])

  useEffect(() => {
    if (!mobile || !open) return
    const element = sidebar.current
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    element?.querySelector<HTMLButtonElement>('[aria-current="page"]')?.focus()
    const keydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); setOpen(false) }
      if (event.key !== 'Tab' || !element) return
      const controls = [...element.querySelectorAll<HTMLElement>('a[href],button:not([disabled])')].filter(control => control.getClientRects().length > 0)
      const first = controls[0], last = controls.at(-1)
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
    }
    window.addEventListener('keydown', keydown)
    return () => {
      window.removeEventListener('keydown', keydown)
      document.body.style.overflow = overflow
      if (window.matchMedia('(max-width:760px)').matches) opener.current?.focus()
    }
  }, [mobile, open])

  function startResize(event: ReactPointerEvent<HTMLButtonElement>) {
    if (event.button !== 0 || mobile) return
    event.preventDefault()
    stopResize.current?.()
    const handle = event.currentTarget
    handle.setPointerCapture(event.pointerId)
    const startX = event.clientX
    const startWidth = width
    let pendingWidth = width
    let frame = 0
    // Update only the two layout surfaces per frame. React commits once on release.
    const paint = () => {
      frame = 0
      if (sidebar.current) sidebar.current.style.width = `${pendingWidth}px`
      if (main.current) main.current.style.marginLeft = `${pendingWidth}px`
    }
    const move = (pointer: PointerEvent) => {
      if (pointer.pointerId !== event.pointerId) return
      pendingWidth = clampWidth(startWidth + pointer.clientX - startX)
      if (!frame) frame = requestAnimationFrame(paint)
    }
    const stop = () => {
      cancelAnimationFrame(frame)
      paint()
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      handle.removeEventListener('lostpointercapture', stop)
      if (handle.hasPointerCapture(event.pointerId)) handle.releasePointerCapture(event.pointerId)
      setWidth(pendingWidth)
      stopResize.current = null
    }
    const end = (pointer: PointerEvent) => { if (pointer.pointerId === event.pointerId) stop() }
    stopResize.current = stop
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
    handle.addEventListener('lostpointercapture', stop)
  }

  const initials = profile?.nome.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toLocaleUpperCase('pt-BR') || '?'
  const effectiveWidth = collapsed && !mobile ? 72 : width
  return <div className="app-shell">
    <aside ref={sidebar} className={`sidebar ${open ? 'sidebar-open' : ''} ${collapsed && !mobile ? 'sidebar-collapsed' : ''}`}
      style={{ width: effectiveWidth }} inert={mobile && !open} role={mobile ? 'dialog' : undefined}
      aria-modal={mobile && open ? true : undefined} aria-label={mobile ? 'Navegação do escritório' : undefined}>
      <div className="sidebar-header">
        <a className="brand" href="#kanban" aria-label="ADLO, início"><span>adlo<span className="brand-dot">.</span></span></a>
        {mobile ? <button className="sidebar-toggle" aria-label="Fechar navegação" onClick={() => setOpen(false)}><X size={18}/></button>
          : <button className="sidebar-toggle" aria-label={collapsed ? 'Expandir menu lateral' : 'Recolher menu lateral'} onClick={() => setCollapsed(value => !value)}>{collapsed ? <PanelLeftOpen size={18}/> : <PanelLeftClose size={18}/>}</button>}
      </div>
      <div className="nav-label">ESCRITÓRIO</div>
      <nav className="side-nav" aria-label="Navegação principal">{links.map(link => <button key={link.page}
        className={`nav-item ${page === link.page ? 'active' : ''}`} title={collapsed && !mobile ? link.label : undefined}
        aria-label={link.label} aria-current={page === link.page ? 'page' : undefined}
        onClick={() => { window.location.hash = link.hash; setOpen(false) }}><link.icon size={18}/><span>{link.label}</span></button>)}</nav>
      <div className="sidebar-bottom"><button className="nav-item nav-logout" aria-label="Sair da conta" onClick={onLogout}><LogOut size={18}/><span>Sair da conta</span></button>
        <div className="profile"><div className="avatar avatar-profile">{initials}</div><div className="profile-copy"><strong>{profile?.nome}</strong><span>{profile?.email}</span></div></div>
      </div>
      {!collapsed && !mobile && <button className="sidebar-resizer" role="separator" aria-orientation="vertical" aria-label="Redimensionar menu lateral"
        aria-valuemin={220} aria-valuemax={340} aria-valuenow={width} title="Arraste para redimensionar"
        onKeyDown={event => {
          if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); setWidth(value => clampWidth(value + (event.key === 'ArrowLeft' ? -12 : 12))) }
        }} onPointerDown={startResize}><GripVertical size={14}/></button>}
    </aside>
    {mobile && open && <div className="nav-scrim" aria-hidden="true" onClick={() => setOpen(false)}/>}
    <main ref={main} className="main-area" id="kanban" style={{ marginLeft: effectiveWidth }} inert={mobile && open}>
      <button ref={opener} className="icon-button mobile-menu mobile-menu-floating" aria-label="Abrir navegação" aria-expanded={open} onClick={() => setOpen(true)}><Menu size={20}/></button>
      {children}
    </main>
  </div>
}
