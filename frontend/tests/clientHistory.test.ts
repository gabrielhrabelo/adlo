import { test } from 'node:test'
import assert from 'node:assert/strict'
import { clientHistory } from '../src/clientHistory.ts'
import type { AgendamentoItem, ClienteDetalhe, DocumentoItem, NotaItem, ProcessoListItem } from '../src/api.ts'

const client: ClienteDetalhe = { id: 'c1', nome: 'Maria', ativo: true, createdAt: '2026-01-01T10:00:00Z', observacoes: null, telefones: [] }
const document: DocumentoItem = { id: '1', nomeArquivo: 'laudo.pdf', tipo: 'application/pdf', tamanhoBytes: 100, dataUpload: '2026-01-03T10:00:00Z', enviadoPor: { id: 'u1', nome: 'Ana' } }
const note: NotaItem = { id: '1', assunto: 'Contato inicial', conteudo: 'Informações recebidas', canal: 'TELEFONE', ocorridoEm: '2026-01-02T10:00:00Z', createdAt: '2026-01-04T10:00:00Z', usuario: { id: 'u1', nome: 'Ana' }, processo: null }
const process: ProcessoListItem = { id: '1', clienteId: 'c1', titulo: 'Benefício', area: 'INSS', numeroProcesso: null, status: 'TRIAGEM', cliente: { id: 'c1', nome: 'Maria' }, createdAt: '2026-01-04T10:00:00Z' }
const appointment: AgendamentoItem = { id: '1', titulo: 'Reunião', tipo: 'COMPROMISSO', status: 'PENDENTE', dataHora: '2026-02-01T10:00:00Z', createdAt: '2026-01-05T10:00:00Z', cliente: { id: 'c1', nome: 'Maria' }, processo: null }

test('combina atividades em ordem decrescente, usando a ocorrência da nota e a criação do agendamento', () => {
  const result = clientHistory(client, [document], [note], [process], [appointment])
  assert.deepEqual(result.map(event => event.kind), ['agendamento', 'processo', 'documento', 'nota', 'cliente'])
  assert.equal(result[0]?.date, appointment.createdAt)
  assert.equal(result[3]?.date, note.ocorridoEm)
  assert.equal(new Set(result.map(event => event.id)).size, 5)
  assert.match(result[2]?.description ?? '', /laudo\.pdf · Ana/)
})

test('um cliente sem atividades mostra o cadastro e não inventa eventos', () => {
  const result = clientHistory(client, [], [], [], [])
  assert.equal(result.length, 1)
  assert.equal(result[0]?.title, 'Cliente cadastrado')
})

test('descarta datas inválidas e mantém processo legado com data de abertura', () => {
  const legacy = { ...process, createdAt: '', dataAbertura: '2026-01-06' }
  delete (legacy as Partial<ProcessoListItem>).createdAt
  const result = clientHistory(client, [{ ...document, dataUpload: 'inválida' }], [], [legacy], [])
  assert.deepEqual(result.map(event => event.kind), ['processo', 'cliente'])
})
