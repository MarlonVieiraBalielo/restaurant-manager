import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import TelaCamera, { textoConexao } from './TelaCamera'

const ok = (corpo: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(corpo), { status }))

describe('Câmera', () => {
  afterEach(() => vi.useRealTimers())

  it('texto da conexão', () => {
    const agora = new Date('2026-11-30T12:00:00Z').getTime()
    expect(textoConexao({ ligada: false, vistaEm: null }, agora)).toBe('Chave ainda não gerada')
    expect(textoConexao({ ligada: true, vistaEm: null }, agora)).toBe('Aguardando conexão')
    expect(textoConexao({ ligada: true, vistaEm: '2026-11-30T11:59:55Z' }, agora)).toBe('Conectada')
    expect(textoConexao({ ligada: true, vistaEm: '2026-11-30T11:50:00Z' }, agora)).toBe('Sem sinal há 10 min')
  })

  it('gera a chave, mostra uma vez e explica o .env', async () => {
    const fetch = vi.fn((url: string) =>
      url.endsWith('/chave') ? ok({ chave: 'cam_abc123' }, 201) : ok({ ligada: false, vistaEm: null }),
    )
    vi.stubGlobal('fetch', fetch)
    render(<TelaCamera />)
    expect(await screen.findByText('Chave ainda não gerada')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Gerar chave' }))
    expect(await screen.findByText(/INTEGRACAO_CHAVE=cam_abc123/)).toBeInTheDocument()
    expect(screen.getByText(/INTEGRACAO_URL=http:\/\/localhost:3000\/api/)).toBeInTheDocument()
  })

  it('com chave existente pede confirmação antes de trocar', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => ok({ ligada: true, vistaEm: new Date().toISOString() })),
    )
    const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(false)
    render(<TelaCamera />)
    await userEvent.click(await screen.findByRole('button', { name: 'Gerar chave nova' }))
    expect(confirmar).toHaveBeenCalled()
  })
})
