/** Centavos → "15,00" (para campos de texto). */
export const paraReais = (centavos: number) => (centavos / 100).toFixed(2).replace('.', ',')

/** "15,00" / "15" / "1.234,50" → centavos; vazio ou inválido = 0. */
export const paraCentavos = (texto: string) =>
  Math.round(Number(texto.trim().replace(/\./g, '').replace(',', '.')) * 100) || 0

/** Campo opcional: vazio = null; senão centavos. */
export const paraCentavosOuNulo = (texto: string) => (texto.trim() === '' ? null : paraCentavos(texto))
