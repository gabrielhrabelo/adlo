import { test } from 'node:test'
import assert from 'node:assert/strict'
import { appointmentProcessTypes } from '../src/appointmentProcessTypes.ts'
import type { AgendamentoItem, ProcessoListItem } from '../src/api.ts'

const appointment: AgendamentoItem = { id: 'a1', titulo: 'Reunião', tipo: 'COMPROMISSO', status: 'PENDENTE', dataHora: '2026-12-01T10:00:00Z', createdAt: '2026-11-26T10:00:00Z', cliente: { id: 'c1', nome: 'Maria' }, processo: { id: 'p1', titulo: 'Benefício', area: 'INSS' } }
const process: ProcessoListItem = { id: 'p1', clienteId: 'c1', titulo: 'Benefício', numeroProcesso: null, area: 'INSS', status: 'TRIAGEM', cliente: appointment.cliente }

test('prioriza a área do processo vinculado ao agendamento', () => {
  assert.deepEqual(appointmentProcessTypes(appointment, [{ ...process, id: 'p2', area: 'DPVAT' }]).areas, ['INSS'])
})

test('recupera a área pelo id quando a resposta do agendamento omite a área', () => {
  const legacy = { ...appointment, processo: { id: 'p1', titulo: 'Benefício' } }
  assert.deepEqual(appointmentProcessTypes(legacy, [process]), { areas: ['INSS'], fromClient: false, emptyLabel: 'Área não informada' })
})

test('recupera a área usando processoId mesmo sem o objeto processo', () => {
  assert.deepEqual(appointmentProcessTypes({ ...appointment, processo: null, processoId: 'p1' }, [process]).areas, ['INSS'])
})

test('inclui a área de um processo vinculado que já foi arquivado', () => {
  assert.deepEqual(appointmentProcessTypes({ ...appointment, processo: { id: 'p1', titulo: 'Benefício' } }, [{ ...process, status: 'ARQUIVADO' }]).areas, ['INSS'])
})

test('sem vínculo, mostra todas as áreas do cliente sem duplicar nem misturar outros clientes', () => {
  const result = appointmentProcessTypes({ ...appointment, processo: null }, [process, { ...process, id: 'p2' }, { ...process, id: 'p3', area: 'DPVAT' }, { ...process, id: 'p4', clienteId: 'c2' }])
  assert.deepEqual(result.areas, ['DPVAT', 'INSS'])
  assert.equal(result.fromClient, true)
})

test('não atribui outro processo quando existe um vínculo sem área conhecida', () => {
  const result = appointmentProcessTypes({ ...appointment, processo: { id: 'desconhecido', titulo: 'Outro' } }, [process])
  assert.deepEqual(result.areas, [])
  assert.equal(result.emptyLabel, 'Área não informada')
})

test('sem vínculo ou processos do cliente, apresenta um estado explícito', () => {
  const result = appointmentProcessTypes({ ...appointment, processo: null }, [{ ...process, clienteId: 'c2' }])
  assert.deepEqual(result.areas, [])
  assert.equal(result.emptyLabel, 'Sem processo vinculado')
})
