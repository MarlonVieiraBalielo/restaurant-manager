import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import TelaRestauranteConfig from './TelaRestauranteConfig'

const base = {
  nome: 'Cantina Demo',
  logoUrl: null,
  wifiSsid: null,
  wifiSenha: null,
  googleAvaliacaoUrl: null,
  servicoHabilitado: true,
  servicoPadrao: true,
  couvertHabilitado: false,
  couvertPadrao: false,
  couvertCentavos: 0,
}
const ok = (corpo: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(corpo), { status }))

describe('Restaurante', () => {
  let fetch: ReturnType<typeof vi.fn>

  beforeEach(() => {
    fetch = vi.fn((url: string, init?: RequestInit) => {
      if (url.endsWith('/logo')) return ok({}, 413)
      if (init?.method === 'PATCH') return ok({ ...base, ...(JSON.parse(String(init.body)) as object) })
      return ok(base)
    })
    vi.stubGlobal('fetch', fetch)
  })

  it('salva nome e couvert em reais como centavos', async () => {
    render(<TelaRestauranteConfig />)
    const nome = await screen.findByLabelText('Nome da casa')
    await userEvent.clear(nome)
    await userEvent.type(nome, 'Cantina Nova')
    await userEvent.click(screen.getByLabelText('Cobrar couvert'))
    await userEvent.type(screen.getByLabelText('Couvert por pessoa (R$)'), '15,00')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(await screen.findByText('Dados da casa atualizados.')).toBeInTheDocument()
    const patch = fetch.mock.calls.find(([, i]) => (i as RequestInit | undefined)?.method === 'PATCH')!
    expect(JSON.parse(String((patch[1] as RequestInit).body))).toMatchObject({
      nome: 'Cantina Nova',
      couvertHabilitado: true,
      couvertCentavos: 1500,
    })
  })

  it('logo grande mostra a mensagem de limite', async () => {
    render(<TelaRestauranteConfig />)
    const input = await screen.findByLabelText('Trocar logo')
    await userEvent.upload(input, new File(['x'], 'logo.png', { type: 'image/png' }))
    expect(await screen.findByText('Envie uma imagem PNG, JPG ou WebP de até 5 MB')).toBeInTheDocument()
  })
})
