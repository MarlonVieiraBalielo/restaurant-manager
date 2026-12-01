import { formatarReais } from '@cardapio/opcoes'
import { ChevronDown, ChevronUp, ImageOff, Pencil, Plus } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { buscarCardapioConfig, moverCategoria, moverPrato, type Direcao } from '../../api/cardapio-config'
import type { CategoriaConfig, PratoResumoConfig } from '../../api/tipos'
import { navegar } from '../../rotas'
import { useEquipeAoVivo } from '../../tempo-real/useEquipeAoVivo'
import { urlMidia } from '../link-mesa'
import { mensagemDe } from '../textos'
import './cardapio.css'

export default function TelaCardapio() {
  const [categorias, setCategorias] = useState<CategoriaConfig[] | null>(null)
  const [arquivados, setArquivados] = useState(false)
  const [erro, setErro] = useState('')

  const recarregar = useCallback(() => {
    buscarCardapioConfig(arquivados)
      .then(setCategorias)
      .catch((e: unknown) => setErro(mensagemDe(e)))
  }, [arquivados])
  useEffect(recarregar, [recarregar])
  useEquipeAoVivo({ cardapio: recarregar })

  const mover = (acao: () => Promise<unknown>) => {
    setErro('')
    acao()
      .then(recarregar)
      .catch((e: unknown) => setErro(mensagemDe(e)))
  }

  return (
    <main className="config">
      <div className="barra-titulo">
        <h2>Cardápio</h2>
      </div>
      <div className="config-acoes cardapio-topo">
        <button
          type="button"
          className="botao botao--primario"
          onClick={() => navegar('/config/cardapio/categoria/novo')}
        >
          <Plus size={16} className="icone" aria-hidden="true" />
          Nova categoria
        </button>
        <label className="config-check">
          <input type="checkbox" checked={arquivados} onChange={(e) => setArquivados(e.target.checked)} />
          Mostrar arquivados
        </label>
      </div>
      {erro && (
        <p className="config-erro" role="alert">
          {erro}
        </p>
      )}
      {categorias === null ? (
        !erro && <p className="carregando" role="status">Carregando cardápio</p>
      ) : categorias.length === 0 ? (
        <p className="vazio">Nenhuma categoria. Use Nova categoria para começar.</p>
      ) : (
        categorias.map((c, i) => (
          <section
            key={c.id}
            className={`cardapio-secao${c.arquivada ? ' cardapio-secao--arquivada' : ''}`}
            aria-label={c.nome}
          >
            <header className="cardapio-secao-topo">
              <div className="config-cartao-texto">
                <h3>{c.nome}</h3>
                <small>
                  {c.estacao}
                  {c.tempoPreparoMin ? `, ${c.tempoPreparoMin} min` : ''}
                  {c.arquivada ? ' (arquivada)' : ''}
                </small>
              </div>
              <Mover
                nome={c.nome}
                primeiro={i === 0}
                ultimo={i === categorias.length - 1}
                onMover={(d) => mover(() => moverCategoria(c.id, d))}
              />
              <button
                type="button"
                className="botao-icone"
                aria-label={`Editar categoria ${c.nome}`}
                onClick={() => navegar(`/config/cardapio/categoria/${encodeURIComponent(c.id)}`)}
              >
                <Pencil size={16} aria-hidden="true" />
              </button>
            </header>
            {c.pratos.length === 0 ? (
              <p className="cardapio-vazio">Nenhum prato</p>
            ) : (
              <ul className="cardapio-pratos">
                {c.pratos.map((p, j) => (
                  <li key={p.id}>
                    <LinhaPrato
                      prato={p}
                      primeiro={j === 0}
                      ultimo={j === c.pratos.length - 1}
                      onMover={(d) => mover(() => moverPrato(p.id, d))}
                    />
                  </li>
                ))}
              </ul>
            )}
            <button
              type="button"
              className="botao botao--secundario cardapio-novo-prato"
              onClick={() => navegar(`/config/cardapio/prato/novo?categoria=${encodeURIComponent(c.id)}`)}
            >
              <Plus size={16} className="icone" aria-hidden="true" />
              Novo prato
            </button>
          </section>
        ))
      )}
    </main>
  )
}

function LinhaPrato({
  prato: p,
  primeiro,
  ultimo,
  onMover,
}: {
  prato: PratoResumoConfig
  primeiro: boolean
  ultimo: boolean
  onMover: (d: Direcao) => void
}) {
  const promo = p.precoPromocionalCentavos
  return (
    <div className={`cardapio-prato${p.arquivado ? ' cardapio-prato--arquivado' : ''}`}>
      <button
        type="button"
        className="cardapio-prato-abrir"
        onClick={() => navegar(`/config/cardapio/prato/${encodeURIComponent(p.id)}`)}
      >
        {p.posterUrl ? (
          <img className="cardapio-miniatura" src={urlMidia(p.posterUrl)} alt="" />
        ) : (
          <span className="cardapio-miniatura cardapio-miniatura--vazia" aria-hidden="true">
            <ImageOff size={18} />
          </span>
        )}
        <span className="config-cartao-texto">
          <strong>{p.nome}</strong>
          <span className="cardapio-preco">
            {promo !== null ? (
              <>
                <s>{formatarReais(p.precoCentavos)}</s> <span>{formatarReais(promo)}</span>
              </>
            ) : p.precoCentavos > 0 ? (
              formatarReais(p.precoCentavos)
            ) : (
              'Preço por opção'
            )}
          </span>
          <span className="cardapio-selos">
            {p.destaque && <span className="selo">Destaque</span>}
            {p.esgotado && <span className="selo selo--alerta">Esgotado</span>}
            {p.midiaStatus === 'PROCESSANDO' && <span className="selo selo--info">Processando vídeo</span>}
            {p.midiaStatus === 'ERRO' && <span className="selo selo--perigo">Erro no vídeo</span>}
            {p.arquivado && <span className="selo">Arquivado</span>}
          </span>
        </span>
      </button>
      {!p.arquivado && <Mover nome={p.nome} primeiro={primeiro} ultimo={ultimo} onMover={onMover} />}
    </div>
  )
}

function Mover({
  nome,
  primeiro,
  ultimo,
  onMover,
}: {
  nome: string
  primeiro: boolean
  ultimo: boolean
  onMover: (d: Direcao) => void
}) {
  return (
    <span className="cardapio-mover">
      <button
        type="button"
        className="botao-icone"
        aria-label={`Subir ${nome}`}
        disabled={primeiro}
        onClick={() => onMover('cima')}
      >
        <ChevronUp size={16} aria-hidden="true" />
      </button>
      <button
        type="button"
        className="botao-icone"
        aria-label={`Descer ${nome}`}
        disabled={ultimo}
        onClick={() => onMover('baixo')}
      >
        <ChevronDown size={16} aria-hidden="true" />
      </button>
    </span>
  )
}
