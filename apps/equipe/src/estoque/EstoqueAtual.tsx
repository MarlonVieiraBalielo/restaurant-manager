import { useEffect, useState } from 'react'
import { buscarItens } from '../api/estoque'
import type { ItemEstoque } from '../api/tipos'
import { navegar } from '../rotas'
import { useEquipeAoVivo } from '../tempo-real/useEquipeAoVivo'
import { useMaisRecente } from '../tempo-real/useMaisRecente'
import { Quantidade, SeloNivel } from './comum'
import { mensagemDe } from './textos'
import '../estilo/estoque.css'
import '../estilo/paineis.css'

const LIMITE_ESTOQUE = 6
const prioridadeEstoque = { ZERADO: 0, ACABANDO: 1, OK: 2 }

export default function EstoqueAtual() {
  const [itens, setItens] = useState<ItemEstoque[] | null>(null)
  const [erroEstoque, setErroEstoque] = useState('')

  const recarregarEstoque = useMaisRecente(
    buscarItens,
    (lista) => {
      setItens(lista)
      setErroEstoque('')
    },
    (e) => setErroEstoque(mensagemDe(e)),
  )
  useEffect(() => {
    void recarregarEstoque()
  }, [recarregarEstoque])
  useEquipeAoVivo({ estoque: recarregarEstoque })

  const itensVisiveis = [...(itens ?? [])]
    .sort((a, b) => prioridadeEstoque[a.nivel] - prioridadeEstoque[b.nivel])
    .slice(0, LIMITE_ESTOQUE)

  return (
    <section className="bloco-painel" aria-labelledby="t-estoque-atual">
      <h2 id="t-estoque-atual">Estoque atual</h2>
      {erroEstoque && (
        <div className="estoque-acoes">
          <p className="erro" role="alert">Não foi possível atualizar o estoque. {erroEstoque}</p>
          <button type="button" className="botao botao--secundario" onClick={() => void recarregarEstoque()}>
            Tentar novamente
          </button>
        </div>
      )}
      {itens === null && !erroEstoque && <p className="carregando" role="status">Buscando os saldos</p>}
      {itens?.length === 0 && <p className="vazio">Ainda não há itens cadastrados.</p>}
      {itensVisiveis.length > 0 && (
        <ul className="lista-estoque painel-estoque-itens">
          {itensVisiveis.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className="linha-estoque linha-estoque--botao"
                onClick={() => navegar(`/estoque/itens/${encodeURIComponent(item.id)}`)}
              >
                <span className="linha-estoque-topo">
                  <strong>{item.nome}</strong>
                  <Quantidade base={item.quantidade} unidade={item.unidade} />
                </span>
                <SeloNivel nivel={item.nivel} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="botao botao--secundario" onClick={() => navegar('/estoque/itens')}>
        Ver todos os itens
      </button>
    </section>
  )
}
