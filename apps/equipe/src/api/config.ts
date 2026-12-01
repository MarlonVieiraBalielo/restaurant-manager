// Configuração da casa (só o dono): restaurante, mesas e equipe.
import { chamar, enc, json } from './equipe'
import type { MesaConfig, Papel, PessoaConfig, RestauranteConfig } from './tipos'

const C = '/api/equipe/config'

// Equipe
export const buscarEquipe = () => chamar<PessoaConfig[]>(`${C}/equipe`)
export const criarPessoa = (dados: { nome: string; email: string; papel: Papel; senha: string }) =>
  chamar<PessoaConfig>(`${C}/equipe`, json('POST', dados))
export const editarPessoa = (id: string, dados: { nome?: string; papel?: Papel }) =>
  chamar<PessoaConfig>(`${C}/equipe/${enc(id)}`, json('PATCH', dados))
export const definirSenha = (id: string, senha: string) =>
  chamar<null>(`${C}/equipe/${enc(id)}/senha`, json('POST', { senha }))
export const mudarAtivo = (id: string, ativo: boolean) =>
  chamar<PessoaConfig>(`${C}/equipe/${enc(id)}/${ativo ? 'reativar' : 'desativar'}`, json('POST'))
export const trocarMinhaSenha = (atual: string, nova: string) =>
  chamar<null>('/api/equipe/minha-senha', json('POST', { atual, nova }))

// Mesas
export const buscarMesasConfig = () => chamar<MesaConfig[]>(`${C}/mesas`)
export const criarMesas = (de: number, ate: number) =>
  chamar<{ criadas: number }>(`${C}/mesas`, json('POST', { de, ate }))
export const removerMesa = (numero: number) => chamar<{ ok: true }>(`${C}/mesas/${numero}`, json('DELETE'))
export const reativarMesa = (numero: number) => chamar<MesaConfig>(`${C}/mesas/${numero}/reativar`, json('POST'))
export const trocarLinkMesa = (numero: number) =>
  chamar<MesaConfig>(`${C}/mesas/${numero}/trocar-link`, json('POST'))

// Restaurante
export const buscarRestaurante = () => chamar<RestauranteConfig>(`${C}/restaurante`)
export const salvarRestaurante = (dados: Partial<Omit<RestauranteConfig, 'logoUrl'>>) =>
  chamar<RestauranteConfig>(`${C}/restaurante`, json('PATCH', dados))
export const enviarLogo = (arquivo: File) => {
  const corpo = new FormData()
  corpo.append('arquivo', arquivo)
  return chamar<RestauranteConfig>(`${C}/logo`, { method: 'POST', body: corpo })
}
export const removerLogo = () => chamar<RestauranteConfig>(`${C}/logo`, json('DELETE'))

export { linkDaMesa } from '../config/link-mesa'
