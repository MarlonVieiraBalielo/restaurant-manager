import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import TelaEquipeConfig from './TelaEquipeConfig'
import TelaPessoa from './TelaPessoa'

const ana = { id: 'a', nome: 'Ana', email: 'ana@demo.com', papel: 'GARCOM', ativo: true, emTurno: false }
const carla = { id: 'c', nome: 'Carla', email: 'dono@demo.com', papel: 'DONO', ativo: true, emTurno: false }

const ok = (corpo: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(corpo), { status }))

describe('Equipe', () => {
  let fetch: ReturnType<typeof vi.fn>

  beforeEach(() => {
    fetch = vi.fn((url: string, init?: RequestInit) => {
      if (init?.method === 'POST' && url.endsWith('/config/equipe')) {
        return ok({ mensagem: 'Esse e-mail já está em uso' }, 409)
      }
      if (url.endsWith('/desativar')) return ok({ ...ana, ativo: false })
      return ok([carla, ana])
    })
    vi.stubGlobal('fetch', fetch)
  })

  it('lista com o papel e mostra o erro do servidor ao adicionar', async () => {
    render(<TelaEquipeConfig />)
    expect(await screen.findByText('Ana')).toBeInTheDocument()
    expect(screen.getByText('Garçom (ana@demo.com)')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Adicionar pessoa' }))
    await userEvent.type(screen.getByLabelText('Nome'), 'Duda')
    await userEvent.type(screen.getByLabelText('E-mail'), 'ana@demo.com')
    await userEvent.type(screen.getByLabelText('Senha'), '12345678')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar pessoa' }))
    expect(await screen.findByText('Esse e-mail já está em uso')).toBeInTheDocument()
    const post = fetch.mock.calls.find(([, i]) => (i as RequestInit | undefined)?.method === 'POST')!
    expect(JSON.parse(String((post[1] as RequestInit).body))).toEqual({
      nome: 'Duda',
      email: 'ana@demo.com',
      papel: 'GARCOM',
      senha: '12345678',
    })
  })

  it('desativa uma pessoa', async () => {
    render(<TelaPessoa id="a" eu={false} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Desativar' }))
    expect(await screen.findByText('Acesso desativado.')).toBeInTheDocument()
  })

  it('o dono não vê "Desativar" em si mesmo', async () => {
    render(<TelaPessoa id="c" eu />)
    await screen.findByDisplayValue('Carla')
    expect(screen.queryByRole('button', { name: 'Desativar' })).not.toBeInTheDocument()
  })
})
