import { formatarReais, precoExibicao, type PratoPublico } from '@cardapio/opcoes'
import { ChevronDown, ChevronUp, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import type { GrupoConfig, OpcaoConfig, PratoConfig, TipoGrupo } from '../../api/tipos'
import { paraCentavos, paraCentavosOuNulo, paraReais } from '../reais'

/** Opção na tela: preços como texto (o dono digita "39,90"). */
type OpcaoTela = { chave: string; id?: string; nome: string; preco: string; promo: string }
type GrupoTela = Omit<GrupoConfig, 'opcoes'> & { chave: string; opcoes: OpcaoTela[] }

const NOME_TIPO: Record<TipoGrupo, string> = {
  UNICA: 'Escolha uma',
  MULTIPLA: 'Adicionais (soma)',
  SABORES: 'Sabores (cobra o mais caro)',
}

let contador = 0
const chave = () => `n${++contador}`

const paraTela = (grupos: GrupoConfig[]): GrupoTela[] =>
  grupos.map((g) => ({
    ...g,
    chave: g.id ?? chave(),
    opcoes: g.opcoes.map((o) => ({
      chave: o.id ?? chave(),
      id: o.id,
      nome: o.nome,
      preco: o.precoCentavos ? paraReais(o.precoCentavos) : '',
      promo: o.precoPromocionalCentavos === null ? '' : paraReais(o.precoPromocionalCentavos),
    })),
  }))

const paraApi = (grupos: GrupoTela[]): GrupoConfig[] =>
  grupos.map(({ chave: _c, opcoes, ...g }) => ({
    ...g,
    opcoes: opcoes.map(
      (o): OpcaoConfig => ({
        ...(o.id ? { id: o.id } : {}),
        nome: o.nome,
        precoCentavos: paraCentavos(o.preco),
        precoPromocionalCentavos: paraCentavosOuNulo(o.promo),
      }),
    ),
  }))

function trocar<T>(lista: T[], i: number, j: number): T[] {
  if (j < 0 || j >= lista.length) return lista
  const nova = [...lista]
  ;[nova[i], nova[j]] = [nova[j], nova[i]]
  return nova
}

/** Texto que o cliente vê no preço, com as opções como estão na tela. */
function previa(prato: PratoConfig, grupos: GrupoConfig[]): string {
  const publico: PratoPublico = {
    ...prato,
    grupos: grupos.map((g, i) => ({
      ...g,
      id: g.id ?? `g${i}`,
      opcoes: g.opcoes.map((o, j) => ({ ...o, id: o.id ?? `o${i}-${j}` })),
    })),
  }
  const p = precoExibicao(publico)
  return `${p.aPartirDe ? 'a partir de ' : ''}${formatarReais(p.centavos)}`
}

export default function EditorOpcoes({
  prato,
  onSalvar,
}: {
  prato: PratoConfig
  onSalvar: (grupos: GrupoConfig[]) => Promise<void>
}) {
  const [grupos, setGrupos] = useState<GrupoTela[]>(() => paraTela(prato.grupos))
  const [salvando, setSalvando] = useState(false)

  const mudarGrupo = (i: number, mudanca: Partial<GrupoTela>) =>
    setGrupos((gs) =>
      gs.map((g, k) => {
        if (k !== i) return g
        const novo = { ...g, ...mudanca }
        // Escolha única aceita uma só; obrigatório pede ao menos uma.
        if (novo.tipo === 'UNICA') novo.max = 1
        if (novo.obrigatorio && novo.min < 1) novo.min = 1
        return novo
      }),
    )
  const mudarOpcao = (i: number, j: number, mudanca: Partial<OpcaoTela>) =>
    setGrupos((gs) =>
      gs.map((g, k) => (k === i ? { ...g, opcoes: g.opcoes.map((o, m) => (m === j ? { ...o, ...mudanca } : o)) } : g)),
    )

  const salvar = async () => {
    setSalvando(true)
    try {
      await onSalvar(paraApi(grupos))
    } finally {
      setSalvando(false)
    }
  }

  return (
    <section className="config-secao" aria-label="Opções">
      <h3>Opções</h3>
      <p className="cardapio-previa">{`Preço no cardápio: ${previa(prato, paraApi(grupos))}`}</p>
      {grupos.map((g, i) => (
        <fieldset key={g.chave} className="cardapio-grupo">
          <legend className="sr-only">{g.nome || 'Grupo novo'}</legend>
          <div className="cardapio-grupo-topo">
            <label>
              Nome do grupo
              <input
                value={g.nome}
                maxLength={40}
                placeholder="Tamanho ou extras"
                onChange={(e) => mudarGrupo(i, { nome: e.target.value })}
              />
            </label>
            <label>
              Tipo
              <select value={g.tipo} onChange={(e) => mudarGrupo(i, { tipo: e.target.value as TipoGrupo })}>
                {(Object.keys(NOME_TIPO) as TipoGrupo[]).map((t) => (
                  <option key={t} value={t}>
                    {NOME_TIPO[t]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="cardapio-grupo-regras">
            <label className="config-check">
              <input
                type="checkbox"
                checked={g.obrigatorio}
                onChange={(e) => mudarGrupo(i, { obrigatorio: e.target.checked, min: e.target.checked ? 1 : 0 })}
              />
              Obrigatório
            </label>
            {g.tipo !== 'UNICA' && (
              <>
                <label>
                  Mínimo
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={50}
                    value={g.min}
                    onChange={(e) => mudarGrupo(i, { min: Number(e.target.value) })}
                  />
                </label>
                <label>
                  Máximo
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={50}
                    value={g.max}
                    onChange={(e) => mudarGrupo(i, { max: Number(e.target.value) })}
                  />
                </label>
              </>
            )}
            <span className="cardapio-mover">
              <button
                type="button"
                className="botao-icone"
                aria-label={`Subir grupo ${g.nome}`}
                onClick={() => setGrupos((gs) => trocar(gs, i, i - 1))}
              >
                <ChevronUp size={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="botao-icone"
                aria-label={`Descer grupo ${g.nome}`}
                onClick={() => setGrupos((gs) => trocar(gs, i, i + 1))}
              >
                <ChevronDown size={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="botao-icone"
                aria-label={`Remover grupo ${g.nome}`}
                onClick={() => setGrupos((gs) => gs.filter((_, k) => k !== i))}
              >
                <Trash2 size={16} aria-hidden="true" />
              </button>
            </span>
          </div>

          <ul className="cardapio-opcoes">
            {g.opcoes.map((o, j) => (
              <li key={o.chave} className="cardapio-opcao">
                <input
                  aria-label="Nome da opção"
                  value={o.nome}
                  maxLength={40}
                  placeholder="Nome"
                  onChange={(e) => mudarOpcao(i, j, { nome: e.target.value })}
                />
                <input
                  aria-label="Preço da opção (R$)"
                  inputMode="decimal"
                  placeholder="0,00"
                  value={o.preco}
                  onChange={(e) => mudarOpcao(i, j, { preco: e.target.value })}
                />
                <input
                  aria-label="Promoção da opção (R$)"
                  inputMode="decimal"
                  placeholder="Promo"
                  value={o.promo}
                  onChange={(e) => mudarOpcao(i, j, { promo: e.target.value })}
                />
                <button
                  type="button"
                  className="botao-icone"
                  aria-label={`Subir ${o.nome}`}
                  onClick={() => mudarGrupo(i, { opcoes: trocar(g.opcoes, j, j - 1) })}
                >
                  <ChevronUp size={14} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="botao-icone"
                  aria-label={`Remover ${o.nome}`}
                  onClick={() => mudarGrupo(i, { opcoes: g.opcoes.filter((_, m) => m !== j) })}
                >
                  <Trash2 size={14} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="botao botao--secundario"
            aria-label={`Adicionar opção em ${g.nome}`}
            onClick={() =>
              mudarGrupo(i, { opcoes: [...g.opcoes, { chave: chave(), nome: '', preco: '', promo: '' }] })
            }
          >
            <Plus size={14} className="icone" aria-hidden="true" />
            Opção
          </button>
        </fieldset>
      ))}
      <div className="config-acoes">
        <button
          type="button"
          className="botao botao--secundario"
          onClick={() =>
            setGrupos((gs) => [
              ...gs,
              { chave: chave(), nome: '', tipo: 'UNICA', obrigatorio: false, min: 0, max: 1, opcoes: [] },
            ])
          }
        >
          <Plus size={16} className="icone" aria-hidden="true" />
          Adicionar grupo
        </button>
        <button type="button" className="botao botao--primario" disabled={salvando} onClick={() => void salvar()}>
          Salvar opções
        </button>
      </div>
    </section>
  )
}
