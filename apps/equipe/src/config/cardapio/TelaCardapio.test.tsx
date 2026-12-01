import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import TelaCardapio from './TelaCardapio'

vi.mock('../../tempo-real/useEquipeAoVivo', () => ({ useEquipeAoVivo: () => undefined }))

const prato = (id: string, nome: string, extra = {}) => ({
  id,
  nome,
  precoCentavos: 3200,
  precoPromocionalCentavos: null,
  destaque: false,
  esgotado: false,
  arquivado: false,
  posterUrl: null,
  midiaStatus: 'PRONTO',
  ...extra,
})
const cardapio = [
  {
    id: 'c1',
    nome: 'Entradas',
    estacao: 'Cozinha',
    tempoPreparoMin: null,
    arquivada: false,
    pratos: [
      prato('p1', 'Mix', { precoPromocionalCentavos: 2900, destaque: true }),
      prato('p2', 'Pastel', { midiaStatus: 'PROCESSANDO' }),
    ],
  },
  { id: 'c2', nome: 'Bebidas', estacao: 'Bar', tempoPreparoMin: 5, arquivada: false, pratos: [] },
]
const ok = (corpo: unknown) => Promise.resolve(new Response(JSON.stringify(corpo), { status: 200 }))

describe('Cardápio', () => {
  let fetch: ReturnType<typeof vi.fn>

  beforeEach(() => {
    window.history.pushState({}, '', '/config/cardapio')
    fetch = vi.fn((url: string) => ok(url.includes('/mover') ? { ok: true } : cardapio))
    vi.stubGlobal('fetch', fetch)
  })

  it('mostra categorias, pratos, preço com promoção e selos', async () => {
    render(<TelaCardapio />)
    const entradas = await screen.findByRole('region', { name: 'Entradas' })
    expect(within(entradas).getByText('Mix')).toBeInTheDocument()
    expect(within(entradas).getByText('R$ 29,00')).toBeInTheDocument()
    expect(within(entradas).getByText('Destaque')).toBeInTheDocument()
    expect(within(entradas).getByText('Processando vídeo')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Bebidas' })).toHaveTextContent('Nenhum prato')
  })

  it('move prato e abre o prato e o "novo prato" da categoria', async () => {
    render(<TelaCardapio />)
    const entradas = await screen.findByRole('region', { name: 'Entradas' })
    await userEvent.click(within(entradas).getByRole('button', { name: 'Subir Pastel' }))
    expect(fetch.mock.calls.some(([u]) => String(u).endsWith('/pratos/p2/mover'))).toBe(true)
    await userEvent.click(within(entradas).getByRole('button', { name: 'Novo prato' }))
    expect(window.location.pathname + window.location.search).toBe('/config/cardapio/prato/novo?categoria=c1')
  })

  it('"Mostrar arquivados" busca com ?arquivados=1', async () => {
    render(<TelaCardapio />)
    await screen.findByRole('region', { name: 'Entradas' })
    await userEvent.click(screen.getByLabelText('Mostrar arquivados'))
    expect(fetch.mock.calls.some(([u]) => String(u).endsWith('?arquivados=1'))).toBe(true)
  })
})
