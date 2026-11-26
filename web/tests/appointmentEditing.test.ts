import assert from 'node:assert/strict'
import { test } from 'node:test'
import { appointmentWasRescheduled, localAppointmentDateTime } from '../src/appointmentEditing.ts'

test('preenche a data e hora locais ao editar um agendamento salvo em UTC', () => {
  const original = new Date(2026, 11, 1, 9, 45, 32).toISOString()
  assert.deepEqual(localAppointmentDateTime(original), { date: '2026-12-01', time: '09:45' })
})

test('editar outros campos não altera os segundos ou exige remarcar um horário antigo', () => {
  const original = new Date(2020, 0, 1, 9, 45, 32).toISOString()
  assert.equal(appointmentWasRescheduled(original, '2020-01-01', '09:45'), false)
  assert.equal(appointmentWasRescheduled(original, '2020-01-01', '10:00'), true)
  assert.equal(appointmentWasRescheduled(original, '2026-12-01', '09:45'), true)
})
