import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import TelaEtiquetas from './TelaEtiquetas'

describe('Etiquetas', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        Promise.resolve(
          new Response(
            JSON.stringify(
              url.endsWith('/mesas')
                ? [
                    { numero: 1, token: 'tok1', ativa: true, temHistorico: false, contaAberta: false },
                    { numero: 2, token: 'tok2', ativa: false, temHistorico: true, contaAberta: false },
                  ]
                : { nome: 'Cantina', logoUrl: null },
            ),
          ),
        ),
      ),
    )
  })

  it('gera uma etiqueta com QR por mesa ativa e imprime', async () => {
    const imprimir = vi.spyOn(window, 'print').mockImplementation(() => undefined)
    render(<TelaEtiquetas />)
    const qr = await screen.findByAltText('QR da mesa 1')
    expect(qr.getAttribute('src')).toMatch(/^data:image\/svg\+xml/)
    expect(screen.queryByAltText('QR da mesa 2')).not.toBeInTheDocument()
    expect(screen.getByText('Cantina')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Imprimir' }))
    expect(imprimir).toHaveBeenCalled()
  })
})
