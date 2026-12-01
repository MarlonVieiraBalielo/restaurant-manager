import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import TelaConfig from './TelaConfig'

const resposta = (corpo: unknown) => Promise.resolve(new Response(JSON.stringify(corpo), { status: 200 }))

describe('Configurações', () => {
  beforeEach(() => {
    window.history.pushState({}, '', '/config')
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        url.endsWith('/mesas')
          ? resposta([
              { numero: 1, token: 't1', ativa: true, temHistorico: false, contaAberta: false },
              { numero: 2, token: 't2', ativa: false, temHistorico: true, contaAberta: false },
            ])
          : url.endsWith('/cardapio')
            ? resposta([
                { id: 'c1', nome: 'Pizzas', pratos: [{ id: 'p1' }, { id: 'p2' }] },
                { id: 'c2', nome: 'Bebidas', pratos: [{ id: 'p3' }] },
              ])
            : resposta([{ id: 'a', nome: 'Ana', email: 'a@x', papel: 'GARCOM', ativo: true, emTurno: false }]),
      ),
    )
  })

  it('mostra os resumos e navega', async () => {
    render(<TelaConfig />)
    expect(await screen.findByText('1 mesa, 1 desativada')).toBeInTheDocument()
    expect(await screen.findByText('1 pessoa')).toBeInTheDocument()
    expect(await screen.findByText('3 pratos em 2 categorias')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Equipe/ }))
    expect(window.location.pathname).toBe('/config/equipe')
  })
})
