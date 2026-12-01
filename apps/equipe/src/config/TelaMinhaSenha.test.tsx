import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import TelaMinhaSenha from './TelaMinhaSenha'

describe('Minha senha', () => {
  it('confere a repetição e mostra o erro de senha atual', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(new Response(JSON.stringify({ mensagem: 'Senha atual incorreta' }), { status: 400 })),
      ),
    )
    render(<TelaMinhaSenha />)
    await userEvent.type(screen.getByLabelText('Senha atual'), 'x')
    await userEvent.type(screen.getByLabelText('Senha nova'), 'abcdefgh')
    await userEvent.type(screen.getByLabelText('Repita a senha nova'), 'abcdefgX')
    await userEvent.click(screen.getByRole('button', { name: 'Trocar senha' }))
    expect(screen.getByText('As duas senhas novas não são iguais')).toBeInTheDocument()
    await userEvent.clear(screen.getByLabelText('Repita a senha nova'))
    await userEvent.type(screen.getByLabelText('Repita a senha nova'), 'abcdefgh')
    await userEvent.click(screen.getByRole('button', { name: 'Trocar senha' }))
    expect(await screen.findByText('Senha atual incorreta')).toBeInTheDocument()
  })
})
