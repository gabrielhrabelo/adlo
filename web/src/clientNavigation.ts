export type ClientTab = 'documentos' | 'notas' | 'historico'

export function clientHref(id: string, tab: ClientTab = 'documentos') {
  return `#clientes/${encodeURIComponent(id)}/${tab}`
}

export function readClientRoute() {
  const match = /^#clientes\/([^/]+)(?:\/(documentos|notas|historico))?$/.exec(window.location.hash)
  if (!match?.[1]) return null
  try {
    return { id: decodeURIComponent(match[1]), tab: (match[2] ?? 'documentos') as ClientTab }
  } catch { return null }
}

export function readPage(): 'kanban' | 'clients' | 'processes' | 'appointments' {
  const hash = window.location.hash
  if (hash === '#clientes' || readClientRoute()) return 'clients'
  if (hash === '#processos') return 'processes'
  if (hash === '#agendamentos') return 'appointments'
  return 'kanban'
}
