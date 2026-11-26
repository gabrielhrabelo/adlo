import type { AgendamentoItem, ProcessoListItem } from './api'

type Area = ProcessoListItem['area']

export function appointmentProcessTypes(appointment: AgendamentoItem, processes: ProcessoListItem[]): {
  areas: Area[]; fromClient: boolean; emptyLabel: string
} {
  const processId = appointment.processo?.id ?? appointment.processoId
  if (processId) {
    const linked = processes.find(process => process.id === processId && process.clienteId === appointment.cliente.id)
    const area = isArea(appointment.processo?.area) ? appointment.processo.area : linked?.area
    return { areas: isArea(area) ? [area] : [], fromClient: false, emptyLabel: 'Área não informada' }
  }

  const areas = [...new Set(processes.filter(process => process.clienteId === appointment.cliente.id).map(process => process.area).filter(isArea))].sort()
  return { areas, fromClient: areas.length > 0, emptyLabel: 'Sem processo vinculado' }
}

function isArea(value: unknown): value is Area {
  return value === 'INSS' || value === 'DPVAT'
}
