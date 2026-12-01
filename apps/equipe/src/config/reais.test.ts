import { describe, expect, it } from 'vitest'
import { paraCentavos, paraCentavosOuNulo, paraReais } from './reais'

describe('reais', () => {
  it('converte nos dois sentidos', () => {
    expect(paraReais(4990)).toBe('49,90')
    expect(paraCentavos('49,90')).toBe(4990)
    expect(paraCentavos('1.234,5')).toBe(123450)
    expect(paraCentavos('15')).toBe(1500)
    expect(paraCentavos('abc')).toBe(0)
  })

  it('vazio vira null no campo opcional', () => {
    expect(paraCentavosOuNulo(' ')).toBeNull()
    expect(paraCentavosOuNulo('9,90')).toBe(990)
  })
})
