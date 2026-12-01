import { ChevronRight, UserPlus } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { buscarEquipe, criarPessoa } from '../api/config'
import type { Papel, PessoaConfig } from '../api/tipos'
import { navegar } from '../rotas'
import { mensagemDe, NOME_PAPEL, PAPEIS } from './textos'

export default function TelaEquipeConfig() {
  const [equipe, setEquipe] = useState<PessoaConfig[] | null>(null)
  const [novo, setNovo] = useState(false)

  const recarregar = () => {
    buscarEquipe()
      .then(setEquipe)
      .catch(() => setEquipe([]))
  }
  useEffect(recarregar, [])

  return (
    <main className="config">
      <div className="barra-titulo">
        <h2>Equipe</h2>
      </div>
      {novo ? (
        <NovaPessoa
          onCancelar={() => setNovo(false)}
          onCriou={() => {
            setNovo(false)
            recarregar()
          }}
        />
      ) : (
        <button type="button" className="botao botao--primario" onClick={() => setNovo(true)}>
          <UserPlus size={16} className="icone" aria-hidden="true" />
          Adicionar pessoa
        </button>
      )}
      {equipe === null ? (
        <p className="carregando">Carregando…</p>
      ) : (
        <ul className="config-lista">
          {equipe.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                className={`config-linha${p.ativo ? '' : ' config-linha--inativa'}`}
                onClick={() => navegar(`/config/equipe/${encodeURIComponent(p.id)}`)}
              >
                <span className="config-cartao-texto">
                  <strong>{p.nome}</strong>
                  <small>{`${NOME_PAPEL[p.papel]} (${p.email})`}</small>
                </span>
                {!p.ativo && <small>Desativada</small>}
                <ChevronRight size={18} className="icone" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}

function NovaPessoa({ onCancelar, onCriou }: { onCancelar: () => void; onCriou: () => void }) {
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [papel, setPapel] = useState<Papel>('GARCOM')
  const [senha, setSenha] = useState('')
  const [ver, setVer] = useState(false)
  const [erro, setErro] = useState('')

  const salvar = async (e: FormEvent) => {
    e.preventDefault()
    setErro('')
    try {
      await criarPessoa({ nome, email, papel, senha })
      onCriou()
    } catch (err) {
      setErro(mensagemDe(err))
    }
  }

  return (
    <form className="config-form" onSubmit={(e) => void salvar(e)}>
      <label>
        Nome
        <input autoComplete="name" value={nome} onChange={(e) => setNome(e.target.value)} required maxLength={60} />
      </label>
      <label>
        E-mail
        <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
      </label>
      <label>
        Papel
        <select value={papel} onChange={(e) => setPapel(e.target.value as Papel)}>
          {PAPEIS.map((p) => (
            <option key={p} value={p}>
              {NOME_PAPEL[p]}
            </option>
          ))}
        </select>
      </label>
      <label>
        Senha
        <input
          type={ver ? 'text' : 'password'}
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          required
          minLength={8}
          autoComplete="new-password"
        />
      </label>
      <label className="config-check">
        <input type="checkbox" checked={ver} onChange={(e) => setVer(e.target.checked)} />
        Mostrar senha
      </label>
      {erro && (
        <p className="config-erro" role="alert">
          {erro}
        </p>
      )}
      <div className="config-acoes">
        <button type="submit" className="botao botao--primario">
          Salvar pessoa
        </button>
        <button type="button" className="botao botao--secundario" onClick={onCancelar}>
          Cancelar
        </button>
      </div>
    </form>
  )
}
