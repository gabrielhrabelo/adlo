import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isValidNumeroProcesso } from '../src/validation.ts'

test('aceita número opcional, curto, administrativo ou CNJ sem verificar dígitos', () => {
  for (const value of ['', '   ', '123', 'NB 123.456.789-0', 'DPVAT/2026/1234', 'PROTOCOLO-ABC-2026', '0000001-07.2026.4.01.0001', 'a'.repeat(100)]) {
    assert.equal(isValidNumeroProcesso(value), true, value)
  }
})

test('mantém os limites de tamanho e caracteres de controle', () => {
  for (const value of ['a'.repeat(101), '123\n456', '123\u0000456']) assert.equal(isValidNumeroProcesso(value), false)
})
