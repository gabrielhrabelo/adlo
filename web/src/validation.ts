export function isValidNumeroProcesso(value: string) {
  const digits = value.replace(/\D/g, '')
  if (!digits) return true
  if (digits.length !== 20) return false
  const digitoInformado = digits.slice(7, 9)
  const resto = BigInt(`${digits.slice(0, 7)}${digits.slice(9)}00`) % 97n
  return String(98n - resto).padStart(2, '0') === digitoInformado
}
