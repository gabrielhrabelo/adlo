import { clearSession, readSession, saveSession, type StoredSession } from './authSession'

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3333').replace(/\/+$/, '')

export interface UserProfile {
  id: string
  nome: string
  email: string
  papel: 'ADVOGADO' | 'ESTAGIARIO' | 'ADMINISTRATIVO'
}

export interface BoardSummary {
  id: string
  nome: string
  totalColunas: number
  totalCards: number
}

export interface BoardCard {
  id: string
  colunaId: string
  titulo: string
  ordem: number
  processo: {
    id: string
    numeroProcesso: string | null
    titulo: string
    area: 'INSS' | 'DPVAT'
    status: string
    cliente: { id: string; nome: string }
    proximoAgendamento: { id: string; titulo: string; tipo: string; dataHora: string } | null
  }
}

export interface BoardDetail {
  id: string
  nome: string
  colunas: BoardColumn[]
}

export interface BoardColumn {
  id: string
  nome: string
  cor: string
  ordem: number
  status: string | null
  cards: BoardCard[]
}

export interface BoardColumnInput {
  nome: string
  cor: string
  status: string | null
}

export interface ProcessoResumo {
  id: string
  clienteId: string
  numeroProcesso: string | null
  titulo: string
  area: 'INSS' | 'DPVAT'
  status: string
}

export interface ClienteResumo {
  id: string
  nome: string
  cpfCnpj?: string | null
  email?: string | null
  telefonePrincipal?: string | null
  totalProcessos?: number
  ativo: boolean
}

export interface ProcessoListItem extends ProcessoResumo {
  cliente: { id: string; nome: string }
  tribunal?: string | null
  dataAbertura?: string
  createdAt?: string
}

export interface ClienteDetalhe extends ClienteResumo {
  createdAt: string
  observacoes: string | null
  telefones: { tipo: 'CELULAR' | 'RESIDENCIAL' | 'COMERCIAL'; numero: string }[]
}

export interface DocumentoItem {
  id: string
  nomeArquivo: string
  tipo: string
  tamanhoBytes: number
  dataUpload: string
  enviadoPor: { id: string; nome: string } | null
}

export type CanalAtendimento = 'PRESENCIAL' | 'TELEFONE' | 'WHATSAPP' | 'EMAIL'

export interface NotaItem {
  id: string
  assunto: string
  conteudo: string
  canal: CanalAtendimento
  ocorridoEm: string
  createdAt: string
  usuario: { id: string; nome: string } | null
  processo: { id: string; titulo: string } | null
}

export interface ProcessoEdicao {
  titulo: string
  numeroProcesso: string | null
  area: 'INSS' | 'DPVAT'
  dataAbertura: string
  tribunal: string | null
}

export type AgendamentoStatus = 'PENDENTE' | 'CONFIRMADO' | 'CONCLUIDO' | 'CANCELADO'

export interface AgendamentoInput {
  processoId: string | null
  titulo: string
  tipo: 'AUDIENCIA' | 'COMPROMISSO' | 'PRAZO'
  dataHora?: string
}

export interface AgendamentoItem {
  id: string
  processoId?: string | null
  titulo: string
  tipo: 'AUDIENCIA' | 'COMPROMISSO' | 'PRAZO'
  status: AgendamentoStatus
  dataHora: string
  createdAt: string
  cliente: { id: string; nome: string }
  processo: { id: string; titulo: string; area?: 'INSS' | 'DPVAT' } | null
}

interface Page<T> { items: T[]; total: number }

async function allPages<T>(path: string, token: string): Promise<T[]> {
  const items: T[] = []
  for (let page = 1; ; page++) {
    const result = await request<Page<T>>(`${path}${path.includes('?') ? '&' : '?'}page=${page}&pageSize=100`, token)
    items.push(...result.items)
    if (items.length >= result.total || !result.items.length) return items
  }
}

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message)
    this.name = 'ApiError'
  }
}

let refreshing: Promise<string> | null = null

async function renewAccessToken(): Promise<string> {
  if (refreshing) return refreshing
  const session = readSession()
  if (!session?.refreshToken) throw new ApiError('Entre novamente para continuar.', 401)
  refreshing = (async () => {
    try {
      const result = await request<{ token: string }>('/auth/refresh', undefined, { method: 'POST', body: JSON.stringify({ refreshToken: session.refreshToken }) })
      if (readSession()?.refreshToken !== session.refreshToken) throw new ApiError('A sessão foi encerrada.', 401)
      saveSession({ token: result.token, refreshToken: session.refreshToken! })
      return result.token
    } catch (error) {
      if (error instanceof ApiError && error.status === 401 && readSession()?.refreshToken === session.refreshToken) clearSession()
      throw error
    } finally { refreshing = null }
  })()
  return refreshing
}

async function authorizedResponse(path: string, token?: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers)
  if (init.body && !(init.body instanceof FormData)) headers.set('Content-Type', 'application/json')
  const session = token ? readSession() : null
  const accessToken = session?.token ?? token
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)

  const send = async () => {
    try { return await fetch(`${API_URL}${path}`, { ...init, headers }) }
    catch { throw new ApiError(`Não foi possível acessar a API em ${API_URL}. Confira se o backend está em execução e se VITE_API_URL está correto.`, 0) }
  }
  let response = await send()
  if (response.status === 401 && token && session?.refreshToken) {
    const current = readSession()
    if (current?.refreshToken === session.refreshToken) {
      const renewedToken = current.token !== accessToken ? current.token : await renewAccessToken()
      headers.set('Authorization', `Bearer ${renewedToken}`)
      response = await send()
    }
  }

  if (!response.ok) {
    const payload = await response.json().catch(() => null) as { message?: string } | null
    throw new ApiError(payload?.message ?? `A API respondeu com erro ${response.status}.`, response.status)
  }
  return response
}

async function request<T>(path: string, token?: string, init: RequestInit = {}): Promise<T> {
  const response = await authorizedResponse(path, token, init)
  return response.status === 204 ? undefined as T : response.json() as Promise<T>
}

export const api = {
  renameBoard: (token: string, id: string, nome: string) => request<unknown>(`/boards/${encodeURIComponent(id)}`, token, { method: 'PATCH', body: JSON.stringify({ nome }) }),
  createColumn: (token: string, boardId: string, input: BoardColumnInput) => request<unknown>(`/boards/${encodeURIComponent(boardId)}/colunas`, token, { method: 'POST', body: JSON.stringify(input) }),
  updateColumn: (token: string, boardId: string, columnId: string, input: Partial<BoardColumnInput> & { posicao?: number }) => request<unknown>(`/boards/${encodeURIComponent(boardId)}/colunas/${encodeURIComponent(columnId)}`, token, { method: 'PATCH', body: JSON.stringify(input) }),
  deleteColumn: (token: string, boardId: string, columnId: string) => request<unknown>(`/boards/${encodeURIComponent(boardId)}/colunas/${encodeURIComponent(columnId)}`, token, { method: 'DELETE' }),
  clientDocuments: (token: string, id: string) => allPages<DocumentoItem>(`/clientes/${encodeURIComponent(id)}/documentos`, token),
  uploadDocument: (token: string, id: string, file: File) => {
    const body = new FormData()
    body.append('arquivo', file)
    return request<{ id: string }>(`/clientes/${encodeURIComponent(id)}/documentos`, token, { method: 'POST', body })
  },
  documentContent: async (token: string, clientId: string, documentId: string) => {
    const response = await authorizedResponse(`/clientes/${encodeURIComponent(clientId)}/documentos/${encodeURIComponent(documentId)}/conteudo?download=true`, token)
    return response.blob()
  },
  clientNotes: (token: string, id: string) => allPages<NotaItem>(`/clientes/${encodeURIComponent(id)}/atendimentos`, token),
  createNote: (token: string, id: string, input: { assunto: string; conteudo: string; canal: CanalAtendimento; processoId: string | null }) => request<{ id: string }>(`/clientes/${encodeURIComponent(id)}/atendimentos`, token, { method: 'POST', body: JSON.stringify(input) }),
  clientProcesses: (token: string, id: string) => allPages<ProcessoListItem>(`/processos?clienteId=${encodeURIComponent(id)}&incluirArquivados=true&ordenarPor=dataAbertura`, token),
  clientAppointments: (token: string, id: string) => allPages<AgendamentoItem>(`/agendamentos?clienteId=${encodeURIComponent(id)}`, token),
  client: (token: string, id: string) => request<ClienteDetalhe>(`/clientes/${encodeURIComponent(id)}`, token),
  updateClient: (token: string, id: string, input: { nome: string; cpfCnpj: string | null; email: string | null; telefones?: ClienteDetalhe['telefones'] }) => request<ClienteDetalhe>(`/clientes/${encodeURIComponent(id)}`, token, {
    method: 'PATCH', body: JSON.stringify(input),
  }),
  process: (token: string, id: string) => request<ProcessoEdicao>(`/processos/${encodeURIComponent(id)}`, token),
  updateProcess: (token: string, id: string, input: ProcessoEdicao) => request<ProcessoResumo>(`/processos/${encodeURIComponent(id)}`, token, {
    method: 'PATCH', body: JSON.stringify(input),
  }),
  appointments: (token: string, usuarioId: string) => allPages<AgendamentoItem>(`/agendamentos?usuarioId=${encodeURIComponent(usuarioId)}`, token),
  appointmentClients: (token: string, usuarioId: string) => allPages<ClienteResumo>(`/clientes?ativo=true&usuarioId=${encodeURIComponent(usuarioId)}&ordenarPor=nome`, token),
  appointmentProcesses: (token: string) => allPages<ProcessoListItem>('/processos?incluirArquivados=true&ordenarPor=dataAbertura', token),
  updateAppointment: (token: string, id: string, input: AgendamentoInput) => request<{ id: string }>(`/agendamentos/${encodeURIComponent(id)}`, token, {
    method: 'PATCH', body: JSON.stringify(input),
  }),
  completeAppointment: (token: string, id: string) => request<{ status: AgendamentoStatus }>(`/agendamentos/${encodeURIComponent(id)}/concluir`, token, { method: 'POST' }),
  createAppointment: (token: string, input: AgendamentoInput & { clienteId: string; dataHora: string }) => request<{ id: string }>('/agendamentos', token, {
    method: 'POST', body: JSON.stringify(input),
  }),
  login: (email: string, senha: string) => request<StoredSession>('/auth/login', undefined, {
    method: 'POST', body: JSON.stringify({ email, senha }),
  }),
  logout: (refreshToken: string) => request<void>('/auth/logout', undefined, { method: 'POST', body: JSON.stringify({ refreshToken }) }),
  profile: (token: string) => request<UserProfile>('/usuarios/me', token),
  boards: (token: string) => request<BoardSummary[]>('/boards', token),
  board: (token: string, id: string) => request<BoardDetail>(`/boards/${encodeURIComponent(id)}`, token),
  createBoard: (token: string, nome: string) => request<{ id: string }>('/boards', token, {
    method: 'POST', body: JSON.stringify({ nome }),
  }),
  clients: (token: string, usuarioId: string) => request<{ items: ClienteResumo[] }>(`/clientes?page=1&pageSize=100&ativo=true&usuarioId=${encodeURIComponent(usuarioId)}&ordenarPor=nome`, token),
  allClients: async (token: string, usuarioId: string, busca = '') => {
    const items = await allPages<ClienteResumo>(`/clientes?usuarioId=${encodeURIComponent(usuarioId)}&ordenarPor=nome${busca ? `&busca=${encodeURIComponent(busca)}` : ''}`, token)
    return { items, total: items.length }
  },
  createClient: (token: string, input: { nome: string; cpfCnpj?: string | null; email?: string | null; telefones?: { numero: string }[] }) => request<ClienteResumo>('/clientes', token, {
    method: 'POST', body: JSON.stringify(input),
  }),
  processes: async (token: string) => {
    const items = await allPages<ProcessoListItem>('/processos?ordenarPor=dataAbertura', token)
    return { items, total: items.length }
  },
  createProcess: (token: string, input: { clienteId: string; titulo: string; area: 'INSS' | 'DPVAT'; numeroProcesso?: string | null; dataAbertura?: string; tribunal?: string | null }) => request<ProcessoResumo>('/processos', token, {
    method: 'POST', body: JSON.stringify(input),
  }),
  addCard: (token: string, boardId: string, processoId: string) => request<unknown>(`/boards/${encodeURIComponent(boardId)}/cards`, token, {
    method: 'POST', body: JSON.stringify({ processoId }),
  }),
  moveCard: (token: string, boardId: string, cardId: string, colunaId: string, posicao: number) => request<unknown>(
    `/boards/${encodeURIComponent(boardId)}/cards/${encodeURIComponent(cardId)}/mover`, token, {
      method: 'POST', body: JSON.stringify({ colunaId, posicao }),
    }),
}

export const apiUrl = API_URL

