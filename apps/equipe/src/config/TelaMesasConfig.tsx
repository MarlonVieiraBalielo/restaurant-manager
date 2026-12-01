import { Copy, Plus, Printer } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { buscarMesasConfig, criarMesas, linkDaMesa, reativarMesa, removerMesa, trocarLinkMesa } from '../api/config'
import type { MesaConfig } from '../api/tipos'
import { navegar } from '../rotas'
import { mensagemDe, plural } from './textos'

type Aviso = { ok: boolean; texto: string } | null

export default function TelaMesasConfig() {
  const [mesas, setMesas] = useState<MesaConfig[] | null>(null)
  const [aberta, setAberta] = useState<number | null>(null)
  const [adicionando, setAdicionando] = useState(false)
  const [aviso, setAviso] = useState<Aviso>(null)

  const recarregar = () => {
    buscarMesasConfig()
      .then(setMesas)
      .catch(() => setMesas([]))
  }
  useEffect(recarregar, [])

  const proximo = (mesas ?? []).reduce((maior, m) => Math.max(maior, m.numero), 0) + 1
  const selecionada = mesas?.find((m) => m.numero === aberta) ?? null

  const tentar = async (acao: () => Promise<unknown>, sucesso: string) => {
    setAviso(null)
    try {
      await acao()
      setAviso({ ok: true, texto: sucesso })
      recarregar()
    } catch (err) {
      setAviso({ ok: false, texto: mensagemDe(err) })
    }
  }

  return (
    <main className="config">
      <div className="barra-titulo">
        <h2>Mesas</h2>
      </div>

      <div className="config-acoes">
        <button type="button" className="botao botao--primario" onClick={() => setAdicionando(true)}>
          <Plus size={16} className="icone" aria-hidden="true" />
          Adicionar mesas
        </button>
        <button type="button" className="botao botao--secundario" onClick={() => navegar('/config/mesas/etiquetas')}>
          <Printer size={16} className="icone" aria-hidden="true" />
          Imprimir etiquetas
        </button>
      </div>

      {adicionando && (
        <Intervalo
          inicio={proximo}
          onCancelar={() => setAdicionando(false)}
          onCriou={(n) => {
            setAdicionando(false)
            setAviso({ ok: true, texto: `${plural(n, 'mesa criada', 'mesas criadas')}.` })
            recarregar()
          }}
        />
      )}

      {aviso && (
        <p className={aviso.ok ? 'config-ok' : 'config-erro'} role="status">
          {aviso.texto}
        </p>
      )}

      {mesas === null ? (
        <p className="carregando">Carregando…</p>
      ) : (
        <ul className="config-grade-mesas">
          {mesas.map((m) => (
            <li key={m.numero}>
              <button
                type="button"
                className={`config-linha${m.ativa ? '' : ' config-linha--inativa'}${
                  m.numero === aberta ? ' config-linha--aberta' : ''
                }`}
                aria-expanded={m.numero === aberta}
                onClick={() => setAberta(m.numero === aberta ? null : m.numero)}
              >
                <span className="config-cartao-texto">
                  <strong>{`Mesa ${m.numero}`}</strong>
                  <small>{!m.ativa ? 'Desativada' : m.contaAberta ? 'Conta aberta' : 'Livre'}</small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {selecionada && (
        <section className="config-form config-secao" aria-label={`Ações da mesa ${selecionada.numero}`}>
          <h3>{`Mesa ${selecionada.numero}`}</h3>
          <small className="config-cartao-texto">{linkDaMesa(selecionada.token)}</small>
          <div className="config-acoes">
            <button
              type="button"
              className="botao botao--secundario"
              onClick={() =>
                void navigator.clipboard
                  ?.writeText(linkDaMesa(selecionada.token))
                  .then(() => setAviso({ ok: true, texto: 'Link copiado.' }))
              }
            >
              <Copy size={16} className="icone" aria-hidden="true" />
              Copiar link
            </button>
            {selecionada.ativa && (
              <button
                type="button"
                className="botao botao--secundario"
                onClick={() => {
                  if (window.confirm('Trocar o link? O QR atual vai deixar de funcionar.')) {
                    void tentar(() => trocarLinkMesa(selecionada.numero), 'Link novo criado. Imprima outra etiqueta.')
                  }
                }}
              >
                Trocar link
              </button>
            )}
            {selecionada.ativa ? (
              <button
                type="button"
                className="botao botao--secundario"
                onClick={() => {
                  const desativa = selecionada.temHistorico
                  if (window.confirm(`${desativa ? 'Desativar' : 'Remover'} a mesa ${selecionada.numero}?`)) {
                    void tentar(async () => {
                      await removerMesa(selecionada.numero)
                      if (!desativa) setAberta(null)
                    }, desativa ? 'Mesa desativada.' : 'Mesa removida.')
                  }
                }}
              >
                {selecionada.temHistorico ? 'Desativar' : 'Remover'}
              </button>
            ) : (
              <button
                type="button"
                className="botao botao--secundario"
                onClick={() => void tentar(() => reativarMesa(selecionada.numero), 'Mesa reativada.')}
              >
                Reativar
              </button>
            )}
          </div>
        </section>
      )}
    </main>
  )
}

function Intervalo({
  inicio,
  onCancelar,
  onCriou,
}: {
  inicio: number
  onCancelar: () => void
  onCriou: (n: number) => void
}) {
  const [de, setDe] = useState(inicio)
  const [ate, setAte] = useState(inicio)
  const [erro, setErro] = useState('')

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    setErro('')
    try {
      const { criadas } = await criarMesas(de, ate)
      onCriou(criadas)
    } catch (err) {
      setErro(mensagemDe(err))
    }
  }

  return (
    <form className="config-form" onSubmit={(e) => void enviar(e)}>
      <label>
        Da mesa
        <input type="number" inputMode="numeric" min={1} max={999} value={de} onChange={(e) => setDe(Number(e.target.value))} />
      </label>
      <label>
        Até a mesa
        <input type="number" inputMode="numeric" min={1} max={999} value={ate} onChange={(e) => setAte(Number(e.target.value))} />
      </label>
      {erro && (
        <p className="config-erro" role="alert">
          {erro}
        </p>
      )}
      <div className="config-acoes">
        <button type="submit" className="botao botao--primario">
          Criar
        </button>
        <button type="button" className="botao botao--secundario" onClick={onCancelar}>
          Cancelar
        </button>
      </div>
    </form>
  )
}
