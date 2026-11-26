import type { AgendamentoItem, ClienteDetalhe, DocumentoItem, NotaItem, ProcessoListItem } from './api'

export interface ClientHistoryEvent {
  id: string
  date: string
  kind: 'cliente' | 'documento' | 'nota' | 'processo' | 'agendamento'
  title: string
  description: string
}

export function clientHistory(client: ClienteDetalhe, documents: DocumentoItem[], notes: NotaItem[], processes: ProcessoListItem[], appointments: AgendamentoItem[]): ClientHistoryEvent[] {
  return [
    { id: `client-${client.id}`, date: client.createdAt, kind: 'cliente' as const, title: 'Cliente cadastrado', description: client.nome },
    ...documents.map(item => ({ id: `document-${item.id}`, date: item.dataUpload, kind: 'documento' as const, title: 'Documento adicionado', description: `${item.nomeArquivo}${item.enviadoPor ? ` · ${item.enviadoPor.nome}` : ''}` })),
    ...notes.map(item => ({ id: `note-${item.id}`, date: item.ocorridoEm, kind: 'nota' as const, title: item.assunto, description: `Nota de atendimento${item.usuario ? ` · ${item.usuario.nome}` : ''}` })),
    ...processes.map(item => ({ id: `process-${item.id}`, date: item.createdAt ?? item.dataAbertura ?? '', kind: 'processo' as const, title: 'Processo cadastrado', description: `${item.area} · ${item.titulo}` })),
    ...appointments.map(item => ({ id: `appointment-${item.id}`, date: item.createdAt, kind: 'agendamento' as const, title: 'Agendamento criado', description: `${item.titulo} · ${new Date(item.dataHora).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}` })),
  ].filter(item => Number.isFinite(Date.parse(item.date))).sort((a, b) => Date.parse(b.date) - Date.parse(a.date) || a.id.localeCompare(b.id))
}
