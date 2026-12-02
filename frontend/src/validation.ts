export function isValidNumeroProcesso(value: string) {
  const normalized = value.trim()
  return normalized.length <= 100 && !/[\u0000-\u001f\u007f]/.test(normalized)
}
