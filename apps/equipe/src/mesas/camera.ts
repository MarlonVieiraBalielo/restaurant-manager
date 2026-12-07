import type { MesaResumo } from '../api/tipos'

/** A partir de quantos minutos com gente e sem pedido o garçom é avisado. */
export const MINUTOS_SEM_PEDIDO = 10

/** "2 pessoas · 12 min" ou "Sem pedido há 12 min" (alerta), vindo da câmera. */
export function textoCamera(m: MesaResumo, agora: number): { texto: string; alerta: boolean } | null {
  if (!m.camera) return null
  const minutos = Math.max(0, Math.floor((agora - Date.parse(m.camera.desde)) / 60_000))
  if (m.semPedido && minutos >= MINUTOS_SEM_PEDIDO) {
    return { texto: `Sem pedido há ${minutos} min`, alerta: true }
  }
  const pessoas = m.camera.pessoas === 1 ? '1 pessoa' : `${m.camera.pessoas} pessoas`
  return { texto: `${pessoas} · ${minutos} min`, alerta: false }
}
