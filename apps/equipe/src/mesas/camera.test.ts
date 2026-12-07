import { describe, expect, it } from 'vitest'
import type { MesaResumo } from '../api/tipos'
import { textoCamera } from './camera'

const base: MesaResumo = { numero: 1, token: 't', aberta: true, garcomNome: null, pendentes: 0, prontos: 0 }
const AGORA = Date.parse('2026-12-07T20:00:00Z')
const haMin = (min: number) => new Date(AGORA - min * 60_000).toISOString()

describe('textoCamera', () => {
  it('sem dado da câmera não mostra nada', () => {
    expect(textoCamera(base, AGORA)).toBeNull()
    expect(textoCamera({ ...base, camera: null }, AGORA)).toBeNull()
  })

  it('mostra pessoas e minutos', () => {
    expect(textoCamera({ ...base, camera: { pessoas: 1, desde: haMin(3) } }, AGORA)).toEqual({ texto: '1 pessoa · 3 min', alerta: false })
    expect(textoCamera({ ...base, camera: { pessoas: 4, desde: haMin(25) } }, AGORA)).toEqual({ texto: '4 pessoas · 25 min', alerta: false })
  })

  it('avisa mesa com gente e sem pedido a partir de 10 min', () => {
    const m = { ...base, semPedido: true }
    expect(textoCamera({ ...m, camera: { pessoas: 2, desde: haMin(9) } }, AGORA)?.alerta).toBe(false)
    expect(textoCamera({ ...m, camera: { pessoas: 2, desde: haMin(12) } }, AGORA)).toEqual({ texto: 'Sem pedido há 12 min', alerta: true })
  })
})
