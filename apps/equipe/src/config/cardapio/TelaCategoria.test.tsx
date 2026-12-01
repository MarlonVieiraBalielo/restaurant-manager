import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import TelaCategoria from './TelaCategoria'

const cardapio = [
  { id: 'c1', nome: 'Pizzas', estacao: 'Cozinha', tempoPreparoMin: 12, arquivada: false, pratos: [] },
  { id: 'c2', nome: 'Bebidas', estacao: 'Bar', tempoPreparoMin: null, arquivada: false, pratos: [] },
]
const ok = (corpo: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(corpo), { status }))

describe('Categoria', () => {
  let fetch: ReturnType<typeof vi.fn>

  beforeEach(() => {
    fetch = vi.fn((_url: string, init?: RequestInit) => {
      if (init?.method === 'POST') return ok({ id: 'nova' }, 201)
      if (init?.method === 'DELETE') return ok({ mensagem: 'Tire ou mova os pratos da categoria antes de removê-la' }, 409)
      if (init?.method === 'PATCH') return ok({ ok: true })
      return ok(cardapio)
    })
    vi.stubGlobal('fetch', fetch)
  })

  const corpo = (metodo: string) => {
    const chamada = fetch.mock.calls.find(([, i]) => (i as RequestInit | undefined)?.method === metodo)!
    return JSON.parse(String((chamada[1] as RequestInit).body)) as unknown
  }

  it('cria categoria nova com estação e tempo', async () => {
    render(<TelaCategoria id="novo" />)
    await userEvent.type(await screen.findByLabelText('Nome'), 'Porções')
    await userEvent.clear(screen.getByLabelText('Estação'))
    await userEvent.type(screen.getByLabelText('Estação'), 'Bar')
    await userEvent.type(screen.getByLabelText('Preparo padrão (min)'), '20')
    await userEvent.click(screen.getByRole('button', { name: 'Criar categoria' }))
    expect(corpo('POST')).toEqual({ nome: 'Porções', estacao: 'Bar', tempoPreparoMin: 20 })
  })

  it('edita a existente e mostra o 409 ao remover', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<TelaCategoria id="c1" />)
    expect(await screen.findByDisplayValue('Pizzas')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Remover categoria' }))
    expect(await screen.findByText('Tire ou mova os pratos da categoria antes de removê-la')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(corpo('PATCH')).toEqual({ nome: 'Pizzas', estacao: 'Cozinha', tempoPreparoMin: 12 })
  })
})
