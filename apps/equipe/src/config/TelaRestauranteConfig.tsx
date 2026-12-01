import { useEffect, useState, type FormEvent } from 'react'
import { buscarRestaurante, enviarLogo, removerLogo, salvarRestaurante } from '../api/config'
import type { RestauranteConfig } from '../api/tipos'
import { paraCentavos, paraReais } from './reais'
import { mensagemDe } from './textos'


type Aviso = { ok: boolean; texto: string } | null

export default function TelaRestauranteConfig() {
  const [r, setR] = useState<RestauranteConfig | null>(null)
  const [couvert, setCouvert] = useState('')
  const [aviso, setAviso] = useState<Aviso>(null)
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    buscarRestaurante()
      .then((dados) => {
        setR(dados)
        setCouvert(dados.couvertCentavos ? paraReais(dados.couvertCentavos) : '')
      })
      .catch(() => setAviso({ ok: false, texto: 'Recarregue a página para ver os dados da casa.' }))
  }, [])

  if (!r) {
    return aviso ? <p className="config-erro">{aviso.texto}</p> : <p className="carregando">Carregando…</p>
  }

  const muda = <K extends keyof RestauranteConfig>(campo: K, valor: RestauranteConfig[K]) => setR({ ...r, [campo]: valor })

  const salvar = async (e: FormEvent) => {
    e.preventDefault()
    setAviso(null)
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { logoUrl, ...dados } = r
    try {
      setR(await salvarRestaurante({ ...dados, couvertCentavos: paraCentavos(couvert) }))
      setAviso({ ok: true, texto: 'Dados da casa atualizados.' })
    } catch (err) {
      setAviso({ ok: false, texto: mensagemDe(err) })
    }
  }

  const trocarLogo = async (arquivo: File | undefined) => {
    if (!arquivo) return
    setAviso(null)
    setEnviando(true)
    try {
      const novo = await enviarLogo(arquivo)
      setR({ ...r, logoUrl: novo.logoUrl })
    } catch (err) {
      setAviso({ ok: false, texto: mensagemDe(err) })
    } finally {
      setEnviando(false)
    }
  }

  const tirarLogo = async () => {
    setAviso(null)
    try {
      await removerLogo()
      setR({ ...r, logoUrl: null })
    } catch (err) {
      setAviso({ ok: false, texto: mensagemDe(err) })
    }
  }

  return (
    <main className="config">
      <div className="barra-titulo">
        <h2>Dados da casa</h2>
      </div>
      <form className="config-form" onSubmit={(e) => void salvar(e)}>
        <div className="config-logo">
          {r.logoUrl ? (
            <img src={r.logoUrl} alt="Logo atual" />
          ) : (
            <span className="config-logo-vazio" aria-hidden="true">
              {r.nome.charAt(0)}
            </span>
          )}
          <label className="botao botao--secundario">
            {enviando ? 'Enviando…' : 'Trocar logo'}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              hidden
              aria-label="Trocar logo"
              disabled={enviando}
              onChange={(e) => {
                void trocarLogo(e.target.files?.[0])
                e.target.value = ''
              }}
            />
          </label>
          {r.logoUrl && (
            <button type="button" className="botao botao--secundario" onClick={() => void tirarLogo()}>
              Remover
            </button>
          )}
        </div>

        <label>
          Nome da casa
          <input autoComplete="organization" value={r.nome} onChange={(e) => muda('nome', e.target.value)} required maxLength={80} />
        </label>
        <label>
          Rede Wi-Fi
          <input autoComplete="off" autoCapitalize="none" value={r.wifiSsid ?? ''} onChange={(e) => muda('wifiSsid', e.target.value)} maxLength={64} />
        </label>
        <label>
          Senha do Wi-Fi
          <input autoComplete="off" autoCapitalize="none" value={r.wifiSenha ?? ''} onChange={(e) => muda('wifiSenha', e.target.value)} maxLength={64} />
        </label>
        <label>
          Link de avaliação no Google
          <input
            type="url"
            autoComplete="off"
            value={r.googleAvaliacaoUrl ?? ''}
            onChange={(e) => muda('googleAvaliacaoUrl', e.target.value)}
          />
        </label>

        <div className="config-secao">
          <h3>Conta</h3>
          <label className="config-check">
            <input
              type="checkbox"
              checked={r.servicoHabilitado}
              onChange={(e) => muda('servicoHabilitado', e.target.checked)}
            />
            Cobrar 10% de serviço
          </label>
          {r.servicoHabilitado && (
            <label className="config-check">
              <input type="checkbox" checked={r.servicoPadrao} onChange={(e) => muda('servicoPadrao', e.target.checked)} />
              Incluir 10% por padrão
            </label>
          )}
          <label className="config-check">
            <input
              type="checkbox"
              checked={r.couvertHabilitado}
              onChange={(e) => muda('couvertHabilitado', e.target.checked)}
            />
            Cobrar couvert
          </label>
          {r.couvertHabilitado && (
            <>
              <label>
                Couvert por pessoa (R$)
                <input inputMode="decimal" placeholder="0,00" value={couvert} onChange={(e) => setCouvert(e.target.value)} />
              </label>
              <label className="config-check">
                <input
                  type="checkbox"
                  checked={r.couvertPadrao}
                  onChange={(e) => muda('couvertPadrao', e.target.checked)}
                />
                Incluir couvert por padrão
              </label>
            </>
          )}
        </div>

        {aviso && (
          <p className={aviso.ok ? 'config-ok' : 'config-erro'} role="status">
            {aviso.texto}
          </p>
        )}
        <div className="config-acoes">
          <button type="submit" className="botao botao--primario">
            Salvar
          </button>
        </div>
      </form>
    </main>
  )
}
