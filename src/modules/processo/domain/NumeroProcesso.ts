import { NumeroProcessoInvalidoError } from "./errors.ts"

// Aceita identificadores judiciais e administrativos. Números com 20 dígitos
// continuam normalizados para a máscara CNJ, sem exigir o dígito verificador.
export class NumeroProcesso {
  private constructor(public readonly value: string) {

  }

  static create(raw: string): NumeroProcesso {
    const value = raw.trim()
    if (!value || value.length > 100 || /[\u0000-\u001f\u007f]/.test(value)) throw new NumeroProcessoInvalidoError(raw)
    const digits = value.replace(/[.\-\s]/g, '')
    if (!/^\d{20}$/.test(digits)) return new NumeroProcesso(value)

    const n = digits.slice(0, 7)
    const dd = digits.slice(7, 9)
    const aaaa = digits.slice(9, 13)
    const j = digits.slice(13, 14)
    const tr = digits.slice(14, 16)
    const oooo = digits.slice(16, 20)

    return new NumeroProcesso(`${n}-${dd}.${aaaa}.${j}.${tr}.${oooo}`)
  }
}
