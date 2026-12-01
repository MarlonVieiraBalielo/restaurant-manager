import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import TelaMesasConfig from './TelaMesasConfig'

const mesas = [
  { numero: 1, token: 't1', ativa: true, temHistorico: true, contaAberta: true },
  { numero: 2, token: 't2', ativa: true, temHistorico: false, contaAberta: false },
  { numero: 3, token: 't3', ativa: false, temHistorico: true, contaAberta: false },
]
const ok = (corpo: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(corpo), { status }))

describe('Mesas', () => {
  let fetch: ReturnType<typeof vi.fn>

  beforeEach(() => {
    fetch = vi.fn((url: string, init?: RequestInit) => {
      if (init?.method === 'POST' && url.endsWith('/config/mesas')) return ok({ criadas: 2 }, 201)
      if (url.endsWith('/trocar-link')) return ok({ mensagem: 'A mesa está com a conta aberta' }, 409)
      return ok(mesas)
    })
    vi.stubGlobal('fetch', fetch)
    vi.spyOn(window, 'confirm').mockReturnValue(true)
  })

  it('sugere o próximo número e cria o intervalo', async () => {
    render(<TelaMesasConfig />)
    await userEvent.click(await screen.findByRole('button', { name: 'Adicionar mesas' }))
    expect(screen.getByLabelText('Da mesa')).toHaveValue(4)
    await userEvent.clear(screen.getByLabelText('Até a mesa'))
    await userEvent.type(screen.getByLabelText('Até a mesa'), '5')
    await userEvent.click(screen.getByRole('button', { name: 'Criar' }))
    expect(await screen.findByText('2 mesas criadas.')).toBeInTheDocument()
    const post = fetch.mock.calls.find(([, i]) => (i as RequestInit | undefined)?.method === 'POST')!
    expect(JSON.parse(String((post[1] as RequestInit).body))).toEqual({ de: 4, ate: 5 })
  })

  it('mostra o motivo quando não dá para trocar o link', async () => {
    render(<TelaMesasConfig />)
    await userEvent.click(await screen.findByRole('button', { name: /Mesa 1/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Trocar link' }))
    expect(await screen.findByText('A mesa está com a conta aberta')).toBeInTheDocument()
  })

  it('sem histórico oferece Remover; desativada oferece Reativar', async () => {
    render(<TelaMesasConfig />)
    await userEvent.click(await screen.findByRole('button', { name: /Mesa 2/ }))
    expect(screen.getByRole('button', { name: 'Remover' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Mesa 3/ }))
    expect(screen.getByRole('button', { name: 'Reativar' })).toBeInTheDocument()
  })
})
