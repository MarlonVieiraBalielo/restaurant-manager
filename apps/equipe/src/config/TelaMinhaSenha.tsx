import { useState, type FormEvent } from 'react'
import { trocarMinhaSenha } from '../api/config'
import { mensagemDe } from './textos'
import './config.css'

export default function TelaMinhaSenha() {
  const [atual, setAtual] = useState('')
  const [nova, setNova] = useState('')
  const [repete, setRepete] = useState('')
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null)

  const trocar = async (e: FormEvent) => {
    e.preventDefault()
    if (nova !== repete) {
      setAviso({ ok: false, texto: 'As duas senhas novas não são iguais' })
      return
    }
    setAviso(null)
    try {
      await trocarMinhaSenha(atual, nova)
      setAtual('')
      setNova('')
      setRepete('')
      setAviso({ ok: true, texto: 'Senha trocada.' })
    } catch (err) {
      setAviso({ ok: false, texto: mensagemDe(err) })
    }
  }

  return (
    <main className="config">
      <div className="barra-titulo">
        <h2>Minha senha</h2>
      </div>
      <form className="config-form" onSubmit={(e) => void trocar(e)}>
        <label>
          Senha atual
          <input
            type="password"
            value={atual}
            onChange={(e) => setAtual(e.target.value)}
            required
            autoComplete="current-password"
          />
        </label>
        <label>
          Senha nova
          <input
            type="password"
            value={nova}
            onChange={(e) => setNova(e.target.value)}
            required
            minLength={8}
            autoComplete="new-password"
          />
        </label>
        <label>
          Repita a senha nova
          <input
            type="password"
            value={repete}
            onChange={(e) => setRepete(e.target.value)}
            required
            minLength={8}
            autoComplete="new-password"
          />
        </label>
        {aviso && (
          <p className={aviso.ok ? 'config-ok' : 'config-erro'} role="status">
            {aviso.texto}
          </p>
        )}
        <div className="config-acoes">
          <button type="submit" className="botao botao--primario">
            Trocar senha
          </button>
        </div>
      </form>
    </main>
  )
}
