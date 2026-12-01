import { useEffect, useState, type FormEvent } from 'react'
import { buscarCardapioConfig, criarCategoria, editarCategoria, removerCategoria } from '../../api/cardapio-config'
import { navegar } from '../../rotas'
import { mensagemDe } from '../textos'
import './cardapio.css'

export default function TelaCategoria({ id }: { id: string }) {
  const nova = id === 'novo'
  const [carregou, setCarregou] = useState(nova)
  const [estacoes, setEstacoes] = useState<string[]>(['Cozinha', 'Bar'])
  const [nome, setNome] = useState('')
  const [estacao, setEstacao] = useState('Cozinha')
  const [tempo, setTempo] = useState('')
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null)

  useEffect(() => {
    buscarCardapioConfig(true)
      .then((lista) => {
        setEstacoes([...new Set(['Cozinha', 'Bar', ...lista.map((c) => c.estacao)])])
        const atual = lista.find((c) => c.id === id)
        if (atual) {
          setNome(atual.nome)
          setEstacao(atual.estacao)
          setTempo(atual.tempoPreparoMin ? String(atual.tempoPreparoMin) : '')
        }
        setCarregou(true)
      })
      .catch((e: unknown) => setAviso({ ok: false, texto: mensagemDe(e) }))
  }, [id])

  if (!carregou) {
    return aviso
      ? <p className="config-erro" role="alert">{aviso.texto}</p>
      : <p className="carregando" role="status">Carregando categoria</p>
  }

  const dados = () => ({
    nome: nome.trim(),
    estacao: estacao.trim(),
    tempoPreparoMin: tempo.trim() ? Number(tempo) : null,
  })

  const salvar = async (e: FormEvent) => {
    e.preventDefault()
    setAviso(null)
    try {
      if (nova) {
        await criarCategoria(dados())
        navegar('/config/cardapio')
      } else {
        await editarCategoria(id, dados())
        setAviso({ ok: true, texto: 'Categoria atualizada.' })
      }
    } catch (err) {
      setAviso({ ok: false, texto: mensagemDe(err) })
    }
  }

  const remover = async () => {
    if (!window.confirm(`Remover a categoria ${nome}?`)) return
    setAviso(null)
    try {
      await removerCategoria(id)
      navegar('/config/cardapio')
    } catch (err) {
      setAviso({ ok: false, texto: mensagemDe(err) })
    }
  }

  return (
    <main className="config">
      <div className="barra-titulo">
        <h2>{nova ? 'Nova categoria' : nome || 'Categoria'}</h2>
      </div>
      <form className="config-form" onSubmit={(e) => void salvar(e)}>
        <label>
          Nome
          <input value={nome} onChange={(e) => setNome(e.target.value)} required maxLength={40} />
        </label>
        <label>
          Estação
          <input
            value={estacao}
            onChange={(e) => setEstacao(e.target.value)}
            list="estacoes"
            required
            maxLength={30}
          />
          <datalist id="estacoes">
            {estacoes.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </label>
        <label>
          Preparo padrão (min)
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={240}
            placeholder="15"
            value={tempo}
            onChange={(e) => setTempo(e.target.value)}
          />
        </label>
        {aviso && (
          <p className={aviso.ok ? 'config-ok' : 'config-erro'} role="status">
            {aviso.texto}
          </p>
        )}
        <div className="config-acoes">
          <button type="submit" className="botao botao--primario">
            {nova ? 'Criar categoria' : 'Salvar'}
          </button>
          {!nova && (
            <button type="button" className="botao botao--secundario" onClick={() => void remover()}>
              Remover categoria
            </button>
          )}
        </div>
      </form>
    </main>
  )
}
