// Cadastro do cardápio (só o dono): categorias, pratos, opções e mídia.
import { chamar, enc, json } from './equipe'
import type { CategoriaConfig, DadosPratoConfig, GrupoConfig, PratoConfig } from './tipos'

const C = '/api/equipe/config/cardapio'

export type DadosCategoria = { nome: string; estacao: string; tempoPreparoMin: number | null }
export type Direcao = 'cima' | 'baixo'

export const buscarCardapioConfig = (arquivados = false) =>
  chamar<CategoriaConfig[]>(`${C}${arquivados ? '?arquivados=1' : ''}`)

// Categorias
export const criarCategoria = (dados: DadosCategoria) => chamar<{ id: string }>(`${C}/categorias`, json('POST', dados))
export const editarCategoria = (id: string, dados: Partial<DadosCategoria>) =>
  chamar<{ ok: true }>(`${C}/categorias/${enc(id)}`, json('PATCH', dados))
export const moverCategoria = (id: string, direcao: Direcao) =>
  chamar<{ ok: true }>(`${C}/categorias/${enc(id)}/mover`, json('POST', { direcao }))
export const removerCategoria = (id: string) => chamar<{ ok: true }>(`${C}/categorias/${enc(id)}`, json('DELETE'))

// Pratos
export const buscarPratoConfig = (id: string) => chamar<PratoConfig>(`${C}/pratos/${enc(id)}`)
export const criarPrato = (dados: DadosPratoConfig) => chamar<{ id: string }>(`${C}/pratos`, json('POST', dados))
export const editarPrato = (id: string, dados: Partial<DadosPratoConfig>) =>
  chamar<PratoConfig>(`${C}/pratos/${enc(id)}`, json('PATCH', dados))
export const moverPrato = (id: string, direcao: Direcao) =>
  chamar<{ ok: true }>(`${C}/pratos/${enc(id)}/mover`, json('POST', { direcao }))
export const removerPrato = (id: string) => chamar<{ apagado: boolean }>(`${C}/pratos/${enc(id)}`, json('DELETE'))
export const restaurarPrato = (id: string) => chamar<{ ok: true }>(`${C}/pratos/${enc(id)}/restaurar`, json('POST'))
export const salvarOpcoes = (id: string, grupos: GrupoConfig[]) =>
  chamar<PratoConfig>(`${C}/pratos/${enc(id)}/opcoes`, json('PUT', grupos))

// Mídia
const enviar = (url: string, arquivo: File) => {
  const corpo = new FormData()
  corpo.append('arquivo', arquivo)
  return chamar<PratoConfig>(url, { method: 'POST', body: corpo })
}
export const enviarFoto = (id: string, arquivo: File) => enviar(`${C}/pratos/${enc(id)}/foto`, arquivo)
export const removerFoto = (id: string) => chamar<PratoConfig>(`${C}/pratos/${enc(id)}/foto`, json('DELETE'))
export const enviarVideo = (id: string, arquivo: File) => enviar(`${C}/pratos/${enc(id)}/video`, arquivo)
export const removerVideo = (id: string) => chamar<PratoConfig>(`${C}/pratos/${enc(id)}/video`, json('DELETE'))
