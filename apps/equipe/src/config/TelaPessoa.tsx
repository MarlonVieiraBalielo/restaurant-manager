import { useEffect, useState, type FormEvent } from 'react'
import { buscarEquipe, definirSenha, editarPessoa, mudarAtivo } from '../api/config'
import type { Papel, PessoaConfig } from '../api/tipos'
import { mensagemDe, NOME_PAPEL, PAPEIS } from './textos'

type Aviso = { ok: boolean; texto: string } | null

export default function TelaPessoa({ id, eu }: { id: string; eu: boolean }) {
  const [pessoa, setPessoa] = useState<PessoaConfig | null | undefined>(undefined)
  const [nome, setNome] = useState('')
  const [papel, setPapel] = useState<Papel>('GARCOM')
  const [senha, setSenha] = useState('')
  const [aviso, setAviso] = useState<Aviso>(null)

  useEffect(() => {
    buscarEquipe()
      .then((lista) => {
        const achada = lista.find((p) => p.id === id) ?? null
        setPessoa(achada)
        if (achada) {
          setNome(achada.nome)
          setPapel(achada.papel)
        }
      })
      .catch(() => setPessoa(null))
  }, [id])

  if (pessoa === undefined) return <p className="carregando">Carregando…</p>
  if (pessoa === null) return <p className="vazio">Pessoa não encontrada.</p>

  const tentar = async (acao: () => Promise<void>, sucesso: string) => {
    setAviso(null)
    try {
      await acao()
      setAviso({ ok: true, texto: sucesso })
    } catch (err) {
      setAviso({ ok: false, texto: mensagemDe(err) })
    }
  }

  const salvar = (e: FormEvent) => {
    e.preventDefault()
    void tentar(async () => setPessoa(await editarPessoa(id, { nome, papel })), 'Cadastro atualizado.')
  }

  const novaSenha = (e: FormEvent) => {
    e.preventDefault()
    void tentar(async () => {
      await definirSenha(id, senha)
      setSenha('')
    }, 'Senha nova definida. Passe para a pessoa.')
  }

  const alternar = () =>
    void tentar(
      async () => setPessoa(await mudarAtivo(id, !pessoa.ativo)),
      pessoa.ativo ? 'Acesso desativado.' : 'Acesso liberado.',
    )

  return (
    <main className="config">
      <div className="barra-titulo">
        <h2>{pessoa.nome}</h2>
        {!pessoa.ativo && <small>Desativada</small>}
      </div>

      <form className="config-form" onSubmit={salvar}>
        <label>
          Nome
          <input autoComplete="name" value={nome} onChange={(e) => setNome(e.target.value)} required maxLength={60} />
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
        <div className="config-acoes">
          <button type="submit" className="botao botao--primario">
            Salvar
          </button>
        </div>
      </form>

      <form className="config-form config-secao" onSubmit={novaSenha}>
        <h3>Senha</h3>
        <label>
          Nova senha
          <input
            type="text"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            minLength={8}
            required
            autoComplete="new-password"
          />
        </label>
        <div className="config-acoes">
          <button type="submit" className="botao botao--secundario">
            Definir nova senha
          </button>
        </div>
      </form>

      {aviso && (
        <p className={aviso.ok ? 'config-ok' : 'config-erro'} role="status">
          {aviso.texto}
        </p>
      )}

      {!eu && (
        <div className="config-acoes config-secao">
          <button type="button" className="botao botao--secundario" onClick={alternar}>
            {pessoa.ativo ? 'Desativar' : 'Reativar'}
          </button>
        </div>
      )}
    </main>
  )
}
