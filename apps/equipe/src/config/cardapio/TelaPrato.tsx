import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  buscarCardapioConfig,
  buscarPratoConfig,
  criarPrato,
  editarPrato,
  removerPrato,
  restaurarPrato,
  salvarOpcoes,
} from '../../api/cardapio-config'
import type { CategoriaConfig, DadosPratoConfig, GrupoConfig, PratoConfig } from '../../api/tipos'
import { navegar } from '../../rotas'
import { useEquipeAoVivo } from '../../tempo-real/useEquipeAoVivo'
import { paraCentavos, paraCentavosOuNulo, paraReais } from '../reais'
import { mensagemDe } from '../textos'
import EditorOpcoes from './EditorOpcoes'
import MidiaPrato from './MidiaPrato'
import './cardapio.css'

type Aviso = { ok: boolean; texto: string } | null
type Campos = {
  categoriaId: string
  nome: string
  descricao: string
  preco: string
  promo: string
  destaque: boolean
  esgotado: boolean
  exigeConfirmacao: boolean
}

const VAZIO: Campos = {
  categoriaId: '',
  nome: '',
  descricao: '',
  preco: '',
  promo: '',
  destaque: false,
  esgotado: false,
  exigeConfirmacao: false,
}

const camposDe = (p: PratoConfig): Campos => ({
  categoriaId: p.categoriaId,
  nome: p.nome,
  descricao: p.descricao,
  preco: p.precoCentavos ? paraReais(p.precoCentavos) : '',
  promo: p.precoPromocionalCentavos === null ? '' : paraReais(p.precoPromocionalCentavos),
  destaque: p.destaque,
  esgotado: p.esgotado,
  exigeConfirmacao: p.exigeConfirmacao,
})

const dadosDe = (c: Campos): DadosPratoConfig => ({
  categoriaId: c.categoriaId,
  nome: c.nome.trim(),
  descricao: c.descricao.trim(),
  precoCentavos: paraCentavos(c.preco),
  precoPromocionalCentavos: paraCentavosOuNulo(c.promo),
  destaque: c.destaque,
  esgotado: c.esgotado,
  exigeConfirmacao: c.exigeConfirmacao,
})

export default function TelaPrato({ id, categoriaId }: { id: string; categoriaId?: string }) {
  const novo = id === 'novo'
  const [categorias, setCategorias] = useState<CategoriaConfig[]>([])
  const [prato, setPrato] = useState<PratoConfig | null>(null)
  const [campos, setCampos] = useState<Campos>({ ...VAZIO, categoriaId: categoriaId ?? '' })
  const [aviso, setAviso] = useState<Aviso>(null)
  const [avisoOpcoes, setAvisoOpcoes] = useState<Aviso>(null)
  // Muda quando as opções vêm do servidor: recria o editor com os ids novos.
  const [versaoOpcoes, setVersaoOpcoes] = useState(0)

  const carregarPrato = useCallback(() => {
    if (novo) return
    buscarPratoConfig(id)
      .then((p) => {
        setPrato(p)
        setCampos(camposDe(p))
      })
      .catch((e: unknown) => setAviso({ ok: false, texto: mensagemDe(e) }))
  }, [id, novo])

  useEffect(() => {
    buscarCardapioConfig()
      .then((lista) => {
        setCategorias(lista)
        if (novo && !categoriaId && lista[0]) setCampos((c) => ({ ...c, categoriaId: lista[0].id }))
      })
      .catch(() => undefined)
    carregarPrato()
  }, [carregarPrato, novo, categoriaId])

  // Vídeo convertendo: confere a cada 3 s (o tempo real também avisa).
  const processando = prato?.midiaStatus === 'PROCESSANDO'
  useEffect(() => {
    if (!processando) return
    const intervalo = setInterval(() => {
      buscarPratoConfig(id)
        .then((p) => setPrato((atual) => (atual ? { ...atual, ...p, grupos: atual.grupos } : p)))
        .catch(() => undefined)
    }, 3000)
    return () => clearInterval(intervalo)
  }, [processando, id])
  useEquipeAoVivo({
    cardapio: () => {
      if (!processando) return
      buscarPratoConfig(id)
        .then((p) => setPrato((atual) => (atual ? { ...atual, ...p, grupos: atual.grupos } : p)))
        .catch(() => undefined)
    },
  })

  if (!novo && !prato) {
    return aviso ? <p className="config-erro">{aviso.texto}</p> : <p className="carregando">Carregando…</p>
  }

  const muda = <K extends keyof Campos>(campo: K, valor: Campos[K]) => setCampos((c) => ({ ...c, [campo]: valor }))

  const salvar = async (e: FormEvent) => {
    e.preventDefault()
    setAviso(null)
    try {
      if (novo) {
        const { id: novoId } = await criarPrato(dadosDe(campos))
        navegar(`/config/cardapio/prato/${encodeURIComponent(novoId)}`)
      } else {
        const salvo = await editarPrato(id, dadosDe(campos))
        setPrato((atual) => (atual ? { ...atual, ...salvo, grupos: atual.grupos } : salvo))
        setAviso({ ok: true, texto: 'Prato atualizado.' })
      }
    } catch (err) {
      setAviso({ ok: false, texto: mensagemDe(err) })
    }
  }

  const gravarOpcoes = async (grupos: GrupoConfig[]) => {
    setAvisoOpcoes(null)
    try {
      const salvo = await salvarOpcoes(id, grupos)
      setPrato(salvo)
      setVersaoOpcoes((v) => v + 1)
      setAvisoOpcoes({ ok: true, texto: 'Opções salvas.' })
    } catch (err) {
      setAvisoOpcoes({ ok: false, texto: mensagemDe(err) })
    }
  }

  const tirar = async () => {
    if (!prato || !window.confirm(`Tirar ${prato.nome} do cardápio?`)) return
    try {
      const { apagado } = await removerPrato(id)
      if (apagado) navegar('/config/cardapio')
      else carregarPrato()
    } catch (err) {
      setAviso({ ok: false, texto: mensagemDe(err) })
    }
  }

  const restaurar = async () => {
    try {
      await restaurarPrato(id)
      carregarPrato()
    } catch (err) {
      setAviso({ ok: false, texto: mensagemDe(err) })
    }
  }

  return (
    <main className="config">
      <div className="barra-titulo">
        <h2>{novo ? 'Novo prato' : prato?.nome}</h2>
        {prato?.arquivado && <small>Arquivado</small>}
      </div>

      <form className="config-form" onSubmit={(e) => void salvar(e)}>
        <label>
          Nome
          <input value={campos.nome} onChange={(e) => muda('nome', e.target.value)} required maxLength={60} />
        </label>
        <label>
          Descrição
          <textarea
            value={campos.descricao}
            onChange={(e) => muda('descricao', e.target.value)}
            maxLength={300}
            rows={3}
          />
        </label>
        <label>
          Categoria
          <select value={campos.categoriaId} onChange={(e) => muda('categoriaId', e.target.value)} required>
            {categorias.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>
        </label>
        <div className="cardapio-precos">
          <label>
            Preço (R$)
            <input
              inputMode="decimal"
              placeholder="0,00"
              value={campos.preco}
              onChange={(e) => muda('preco', e.target.value)}
            />
          </label>
          <label>
            Preço promocional (R$)
            <input
              inputMode="decimal"
              placeholder="Sem promoção"
              value={campos.promo}
              onChange={(e) => muda('promo', e.target.value)}
            />
          </label>
        </div>
        <small className="cardapio-dica">Para cobrar por opção, deixe o prato em R$ 0 e preencha os preços nas opções.</small>
        <label className="config-check">
          <input type="checkbox" checked={campos.destaque} onChange={(e) => muda('destaque', e.target.checked)} />
          Destaque (aparece primeiro)
        </label>
        <label className="config-check">
          <input type="checkbox" checked={campos.esgotado} onChange={(e) => muda('esgotado', e.target.checked)} />
          Esgotado
        </label>
        <label className="config-check">
          <input
            type="checkbox"
            checked={campos.exigeConfirmacao}
            onChange={(e) => muda('exigeConfirmacao', e.target.checked)}
          />
          Pede confirmação do garçom
        </label>
        {aviso && (
          <p className={aviso.ok ? 'config-ok' : 'config-erro'} role="status">
            {aviso.texto}
          </p>
        )}
        <div className="config-acoes">
          <button type="submit" className="botao botao--primario">
            {novo ? 'Criar prato' : 'Salvar'}
          </button>
          {prato && !prato.arquivado && (
            <button type="button" className="botao botao--secundario" onClick={() => void tirar()}>
              Tirar do cardápio
            </button>
          )}
          {prato?.arquivado && (
            <button type="button" className="botao botao--secundario" onClick={() => void restaurar()}>
              Restaurar
            </button>
          )}
        </div>
      </form>

      {prato && <MidiaPrato prato={prato} onMudou={(p) => setPrato((atual) => ({ ...p, grupos: atual?.grupos ?? p.grupos }))} />}

      {prato && (
        <>
          <EditorOpcoes key={`${prato.id}-${versaoOpcoes}`} prato={prato} onSalvar={gravarOpcoes} />
          {avisoOpcoes && (
            <p className={avisoOpcoes.ok ? 'config-ok' : 'config-erro'} role="status">
              {avisoOpcoes.texto}
            </p>
          )}
        </>
      )}
    </main>
  )
}
