import { ErroEquipe } from '../api/equipe'
import type { Papel } from '../api/tipos'

export const NOME_PAPEL: Record<Papel, string> = {
  DONO: 'Gerente',
  GARCOM: 'Garçom',
  COZINHA: 'Cozinha e bar',
}

export const PAPEIS: Papel[] = ['GARCOM', 'COZINHA', 'DONO']

/** Mensagem do servidor (409, 422…) ou a genérica de falha de conexão. */
export function mensagemDe(erro: unknown): string {
  return erro instanceof ErroEquipe ? erro.message : 'Não foi possível concluir. Tente de novo.'
}

export const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`
