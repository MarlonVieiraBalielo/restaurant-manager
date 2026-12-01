import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import TelaPrato from './TelaPrato'

vi.mock('../../tempo-real/useEquipeAoVivo', () => ({ useEquipeAoVivo: () => undefined }))

const cardapio = [
  { id: 'c1', nome: 'Pizzas', estacao: 'Cozinha', tempoPreparoMin: 12, arquivada: false, pratos: [] },
  { id: 'c2', nome: 'Doces', estacao: 'Cozinha', tempoPreparoMin: null, arquivada: false, pratos: [] },
]
const prato = {
  id: 'p1',
  categoriaId: 'c1',
  nome: 'Margherita',
  descricao: 'Clássica',
  precoCentavos: 0,
  precoPromocionalCentavos: null,
  destaque: true,
  esgotado: false,
  exigeConfirmacao: false,
  arquivado: false,
  posterUrl: null,
  videoUrl: null,
  midiaStatus: 'PRONTO',
  grupos: [
    {
      id: 'g1',
      nome: 'Tamanho',
      tipo: 'UNICA',
      obrigatorio: true,
      min: 1,
      max: 1,
      opcoes: [
        { id: 'o1', nome: 'M', precoCentavos: 4990, precoPromocionalCentavos: null },
        { id: 'o2', nome: 'G', precoCentavos: 6990, precoPromocionalCentavos: null },
      ],
    },
  ],
}
const ok = (corpo: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(corpo), { status }))

describe('Prato', () => {
  let fetch: ReturnType<typeof vi.fn>
  let respostaPut: () => Promise<Response>

  beforeEach(() => {
    window.history.pushState({}, '', '/config/cardapio/prato/p1')
    respostaPut = () => ok(prato)
    fetch = vi.fn((url: string, init?: RequestInit) => {
      if (init?.method === 'POST' && url.endsWith('/pratos')) return ok({ id: 'novo-id' }, 201)
      if (init?.method === 'PATCH') return ok(prato)
      if (init?.method === 'PUT') return respostaPut()
      if (url.endsWith('/video')) return ok({ ...prato, midiaStatus: 'PROCESSANDO' }, 202)
      if (url.endsWith('/pratos/p1')) return ok(prato)
      return ok(cardapio)
    })
    vi.stubGlobal('fetch', fetch)
  })

  const corpo = (metodo: string) => {
    const chamada = fetch.mock.calls.find(([, i]) => (i as RequestInit | undefined)?.method === metodo)!
    return JSON.parse(String((chamada[1] as RequestInit).body)) as unknown
  }

  it('novo prato: manda em centavos e vai para a tela dele', async () => {
    window.history.pushState({}, '', '/config/cardapio/prato/novo?categoria=c2')
    render(<TelaPrato id="novo" categoriaId="c2" />)
    await userEvent.type(await screen.findByLabelText('Nome'), 'Pudim')
    await userEvent.type(screen.getByLabelText('Preço (R$)'), '18,50')
    await userEvent.type(screen.getByLabelText('Preço promocional (R$)'), '15')
    await userEvent.click(screen.getByRole('button', { name: 'Criar prato' }))
    expect(corpo('POST')).toMatchObject({
      categoriaId: 'c2',
      nome: 'Pudim',
      precoCentavos: 1850,
      precoPromocionalCentavos: 1500,
    })
    expect(window.location.pathname).toBe('/config/cardapio/prato/novo-id')
  })

  it('mostra o preço "a partir de" e salva as opções com a lista inteira', async () => {
    render(<TelaPrato id="p1" />)
    expect(await screen.findByText('Preço no cardápio: a partir de R$ 49,90')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Adicionar opção em Tamanho' }))
    const nomes = screen.getAllByLabelText('Nome da opção')
    await userEvent.type(nomes[2], 'P')
    const precos = screen.getAllByLabelText('Preço da opção (R$)')
    await userEvent.type(precos[2], '39,90')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar opções' }))
    const grupos = corpo('PUT') as { id?: string; opcoes: { id?: string; nome: string; precoCentavos: number }[] }[]
    expect(grupos[0].id).toBe('g1')
    expect(grupos[0].opcoes.map((o) => [o.id, o.nome, o.precoCentavos])).toEqual([
      ['o1', 'M', 4990],
      ['o2', 'G', 6990],
      [undefined, 'P', 3990],
    ])
  })

  it('mostra o erro do servidor ao salvar opções', async () => {
    respostaPut = () => ok({ mensagem: 'Tamanho: escolha única aceita só 1' }, 422)
    render(<TelaPrato id="p1" />)
    await userEvent.click(await screen.findByRole('button', { name: 'Salvar opções' }))
    expect(await screen.findByText('Tamanho: escolha única aceita só 1')).toBeInTheDocument()
  })

  it('enviar vídeo mostra "Preparando vídeo"', async () => {
    render(<TelaPrato id="p1" />)
    const input = await screen.findByLabelText('Enviar vídeo')
    await userEvent.upload(input, new File(['v'], 'v.mp4', { type: 'video/mp4' }))
    expect(await screen.findByText(/Preparando vídeo/)).toBeInTheDocument()
  })
})
