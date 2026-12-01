import { Copy, Video } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { chamar, json } from '../api/equipe'
import { mensagemDe } from './textos'

type EstadoCamera = { ligada: boolean; vistaEm: string | null }

const buscarEstado = () => chamar<EstadoCamera>('/api/equipe/config/camera')
const gerarChave = () => chamar<{ chave: string }>('/api/equipe/config/camera/chave', json('POST'))

/** Conectada se sincronizou no último minuto (a câmera sincroniza a cada 3 s). */
export function textoConexao(e: EstadoCamera, agora = Date.now()): string {
  if (!e.ligada) return 'Chave ainda não gerada'
  if (!e.vistaEm) return 'Aguardando conexão'
  const segundos = (agora - new Date(e.vistaEm).getTime()) / 1000
  if (segundos < 60) return 'Conectada'
  const minutos = Math.round(segundos / 60)
  return minutos < 120 ? `Sem sinal há ${minutos} min` : `Sem sinal há ${Math.round(minutos / 60)} h`
}

export default function TelaCamera() {
  const [estado, setEstado] = useState<EstadoCamera | null>(null)
  const [chave, setChave] = useState<string | null>(null)
  const [erro, setErro] = useState('')

  const recarregar = useCallback(() => {
    buscarEstado()
      .then(setEstado)
      .catch((e: unknown) => setErro(mensagemDe(e)))
  }, [])
  useEffect(() => {
    recarregar()
    const intervalo = setInterval(recarregar, 5000)
    return () => clearInterval(intervalo)
  }, [recarregar])

  const gerar = async () => {
    if (estado?.ligada && !window.confirm('Gerar outra chave? A câmera fica offline até receber a nova.')) {
      return
    }
    setErro('')
    try {
      setChave((await gerarChave()).chave)
      recarregar()
    } catch (e) {
      setErro(mensagemDe(e))
    }
  }

  const linhas = chave ? `INTEGRACAO_URL=${urlApi()}\nINTEGRACAO_CHAVE=${chave}` : ''

  return (
    <main className="config">
      <div className="barra-titulo">
        <h2>Câmera</h2>
      </div>
      <p className="config-cartao-texto">
        <span>
          A câmera avisa o garçom quando uma mesa precisa de atendimento.
        </span>
      </p>
      {estado && (
        <p className={textoConexao(estado) === 'Conectada' ? 'config-ok' : 'config-erro'} role="status">
          <Video size={14} className="icone" aria-hidden="true" /> {textoConexao(estado)}
        </p>
      )}
      <div className="config-acoes" style={{ marginTop: 'var(--e-3)' }}>
        <button type="button" className="botao botao--primario" onClick={() => void gerar()}>
          {estado?.ligada ? 'Gerar chave nova' : 'Gerar chave'}
        </button>
      </div>
      {erro && (
        <p className="config-erro" role="alert">
          {erro}
        </p>
      )}
      {chave && (
        <section className="config-secao">
          <h3>Chave da câmera</h3>
          <pre className="camera-env">{linhas}</pre>
          <div className="config-acoes">
            <button
              type="button"
              className="botao botao--secundario"
              onClick={() => void navigator.clipboard?.writeText(linhas)}
            >
              <Copy size={16} className="icone" aria-hidden="true" /> Copiar
            </button>
          </div>
          <small className="cardapio-dica">
            Copie a chave agora. Cole no arquivo .env da câmera e reinicie o sistema.
          </small>
        </section>
      )}
    </main>
  )
}

/**
 * Endereço da API para a câmera. Em produção é o mesmo do app (/api passa pelo
 * nginx); em dev o app roda no Vite (5174), e a câmera fala direto com a API.
 */
function urlApi(): string {
  const { protocol, hostname, port, origin } = window.location
  return port === '5174' ? `${protocol}//${hostname}:3000` : `${origin}/api`
}
