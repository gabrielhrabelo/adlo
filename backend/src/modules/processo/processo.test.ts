import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { InMemoryEventBus } from "../../shared/infrastructure/InMemoryEventBus.ts";
import { AlterarStatusDoProcesso } from "./application/AlterarStatusDoProcesso.ts";
import { AtualizarProcesso } from "./application/AtualizarProcesso.ts";
import { CadastrarProcesso } from "./application/CadastrarProcesso.ts";
import { ExcluirProcesso } from "./application/ExcluirProcesso.ts";
import type { ClienteLookup } from "./application/ports.ts";
import {
  ClienteDoProcessoInvalidoError, NumeroProcessoEmUsoError, NumeroProcessoInvalidoError,
  ProcessoComVinculosError, ProcessoInvalidoError, ProcessoNotFoundError,
} from "./domain/errors.ts";
import { NumeroProcesso } from "./domain/NumeroProcesso.ts";
import { Processo } from "./domain/Processo.ts";
import type { ProcessoRepository } from "./domain/ProcessoRepository.ts";
import Fastify from 'fastify';
import { processoRoutes } from './infrastructure/http/processoRoutes.ts';
import { ConsultarProcesso } from './application/ConsultarProcesso.ts';
import { errorHandler } from '../../shared/infrastructure/http/errorHandler.ts';

const NUMERO_1 = '0000001-06.2026.4.01.0001'
const NUMERO_2 = '5001234-73.2025.8.09.0051'

class InMemoryProcessoRepository implements ProcessoRepository {
  readonly rows = new Map<string, Processo>()
  readonly comVinculos = new Set<string>()

  async save(processo: Processo) {
    this.rows.set(processo.id, processo)
    processo.markPersisted(processo.version + 1)
  }

  async findById(id: string) {
    return this.rows.get(id) ?? null
  }

  async findByNumero(numeroProcesso: string) {
    return [...this.rows.values()].find(p => p.numeroProcesso === numeroProcesso) ?? null
  }

  async possuiVinculos(id: string) {
    return this.comVinculos.has(id)
  }

  async delete(id: string) {
    this.rows.delete(id)
  }
}

const clientes: ClienteLookup = {
  situacao: async (id) => id === 'cli-ativo' ? 'ativo' : id === 'cli-inativo' ? 'inativo' : 'nao_encontrado',
}

describe('NumeroProcesso', () => {
  it('aceita número CNJ válido com ou sem máscara', () => {
    assert.equal(NumeroProcesso.create(NUMERO_1).value, NUMERO_1)
    assert.equal(NumeroProcesso.create(NUMERO_2.replace(/\D/g, '')).value, NUMERO_2)
  })

  it('aceita identificadores curtos, administrativos e CNJ sem validar o dígito', () => {
    for (const value of ['123', 'NB 123.456.789-0', 'DPVAT/2026/1234', '0000001-07.2026.4.01.0001', 'PROTOCOLO-ABC-2026']) {
      assert.equal(NumeroProcesso.create(`  ${value}  `).value, value)
    }
  })

  it('limita o tamanho e rejeita campos vazios e caracteres de controle', () => {
    assert.equal(NumeroProcesso.create('a'.repeat(100)).value.length, 100)
    for (const value of ['', '   ', 'a'.repeat(101), '123\n456', '123\u0000456']) {
      assert.throws(() => NumeroProcesso.create(value), NumeroProcessoInvalidoError)
    }
  })
})

describe('Processo', () => {
  const novo = () => Processo.create({ clienteId: 'c', titulo: ' Auxílio-doença ', area: 'INSS' })

  it('cria em TRIAGEM, normaliza título e emite evento', () => {
    const processo = novo()

    assert.equal(processo.titulo, 'Auxílio-doença')
    assert.equal(processo.status, 'TRIAGEM')
    assert.deepEqual(processo.pullEvents().map(e => e.name), ['processo.cadastrado'])
  })

  it('rejeita título curto e abertura no futuro', () => {
    assert.throws(() => Processo.create({ clienteId: 'c', titulo: 'ab', area: 'INSS' }), ProcessoInvalidoError)
    assert.throws(() => novo().atualizar({ dataAbertura: new Date(Date.now() + 86_400_000) }), ProcessoInvalidoError)
  })

  it('só emite evento de status quando o status muda; arquivar vai para ARQUIVADO', () => {
    const processo = novo()
    processo.pullEvents()

    processo.alterarStatus('TRIAGEM')
    processo.alterarStatus('PROTOCOLO')
    processo.arquivar()

    assert.equal(processo.status, 'ARQUIVADO')
    assert.deepEqual(processo.pullEvents().map(e => e.name), ['processo.status-alterado', 'processo.status-alterado'])
  })
})

describe('casos de uso de processo', () => {
  let processos: InMemoryProcessoRepository
  let events: InMemoryEventBus

  beforeEach(() => {
    processos = new InMemoryProcessoRepository()
    events = new InMemoryEventBus()
  })

  const cadastrar = (input: Partial<Parameters<CadastrarProcesso['execute']>[0]> = {}) =>
    new CadastrarProcesso(processos, clientes, events).execute({
      clienteId: 'cli-ativo', titulo: 'Pensão por morte', area: 'INSS', ...input,
    })

  it('cadastra apenas para cliente ativo e existente', async () => {
    const dto = await cadastrar({ numeroProcesso: NUMERO_1.replace(/\D/g, '') })

    assert.equal(dto.numeroProcesso, NUMERO_1)
    await assert.rejects(cadastrar({ clienteId: 'cli-inativo' }), ClienteDoProcessoInvalidoError)
    await assert.rejects(cadastrar({ clienteId: 'x' }), ClienteDoProcessoInvalidoError)
  })

  it('bloqueia número de processo duplicado no cadastro e na edição', async () => {
    await cadastrar({ numeroProcesso: NUMERO_1 })
    const outro = await cadastrar({ numeroProcesso: NUMERO_2 })

    await assert.rejects(cadastrar({ numeroProcesso: NUMERO_1 }), NumeroProcessoEmUsoError)
    await assert.rejects(
      new AtualizarProcesso(processos, events).execute({ id: outro.id, numeroProcesso: NUMERO_1 }),
      NumeroProcessoEmUsoError,
    )
  })

  it('aceita formatos flexíveis na API de cadastro e edição mantendo a unicidade', async () => {
    const app = Fastify()
    app.setErrorHandler(errorHandler)
    await app.register(processoRoutes({
      cadastrarProcesso: new CadastrarProcesso(processos, clientes, events),
      atualizarProcesso: new AtualizarProcesso(processos, events),
      alterarStatus: new AlterarStatusDoProcesso(processos, events),
      excluirProcesso: new ExcluirProcesso(processos, events),
      consultarProcesso: new ConsultarProcesso({ listar: async () => ({ items: [], total: 0, page: 1, pageSize: 100 }), detalhar: async () => null }),
    }))
    try {
      const payload = { clienteId: 'cli-ativo', titulo: 'Benefício', area: 'INSS', numeroProcesso: '123' }
      const created = await app.inject({ method: 'POST', url: '/processos', payload })
      assert.equal(created.statusCode, 201)
      assert.equal(created.json().numeroProcesso, '123')
      assert.equal((await app.inject({ method: 'POST', url: '/processos', payload })).statusCode, 409)
      const url = `/processos/${created.json().id}`
      for (const numeroProcesso of ['NB 123.456.789-0', 'PROTOCOLO/2026/IDENTIFICADOR-ADMINISTRATIVO-123456', '0000001-07.2026.4.01.0001', 'a'.repeat(100)]) {
        const updated = await app.inject({ method: 'PATCH', url, payload: { numeroProcesso } })
        assert.equal(updated.statusCode, 200)
        assert.equal(updated.json().numeroProcesso, numeroProcesso)
      }
      assert.equal((await app.inject({ method: 'PATCH', url, payload: { numeroProcesso: 'a'.repeat(101) } })).statusCode, 400)
      const cleared = await app.inject({ method: 'PATCH', url, payload: { numeroProcesso: null } })
      assert.equal(cleared.statusCode, 200)
      assert.equal(cleared.json().numeroProcesso, null)
    } finally { await app.close() }
  })

  it('altera status e falha para processo inexistente', async () => {
    const { id } = await cadastrar()
    const alterar = new AlterarStatusDoProcesso(processos, events)

    assert.equal((await alterar.execute({ id, status: 'EM_ANDAMENTO' })).status, 'EM_ANDAMENTO')
    await assert.rejects(alterar.execute({ id: 'x', status: 'CONCLUIDO' }), ProcessoNotFoundError)
  })

  it('exclui somente processos sem agendamentos ou atendimentos', async () => {
    const excluir = new ExcluirProcesso(processos, events)
    const comHistorico = await cadastrar()
    const semHistorico = await cadastrar()
    processos.comVinculos.add(comHistorico.id)

    await assert.rejects(excluir.execute(comHistorico.id), ProcessoComVinculosError)
    await excluir.execute(semHistorico.id)

    assert.equal(processos.rows.has(semHistorico.id), false)
    assert.equal(processos.rows.has(comHistorico.id), true)
  })
})
