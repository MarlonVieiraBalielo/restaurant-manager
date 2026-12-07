import { useEffect, useState } from 'react'
import { buscarMesas } from '../api/equipe'
import type { MesaResumo } from '../api/tipos'
import { navegar } from '../rotas'
import { useEquipeAoVivo } from '../tempo-real/useEquipeAoVivo'
import { useMaisRecente } from '../tempo-real/useMaisRecente'
import StatusMesa from './StatusMesa'
import { textoCamera } from './camera'

export default function TodasMesas() {
  const [mesas, setMesas] = useState<MesaResumo[] | null>(null)

  const recarregar = useMaisRecente(buscarMesas, setMesas)
  useEffect(() => {
    void recarregar()
  }, [recarregar])
  useEquipeAoVivo({ mesas: recarregar })
  // O tempo da câmera anda sozinho: redesenha a cada 30 s.
  const [agora, setAgora] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setAgora(Date.now()), 30_000)
    return () => window.clearInterval(id)
  }, [])

  return (
    <main className="todas-mesas">
      <div className="barra-titulo">
        <h2>Todas as mesas</h2>
      </div>
      {mesas === null ? (
        <p className="vazio">Buscando as mesas</p>
      ) : (
        <ul className="grade-mesas">
          {mesas.map((m) => (
            <li key={m.token}>
              <button
                type="button"
                className={`mesa-quadro${m.aberta ? '' : ' mesa-quadro--livre'}`}
                onClick={() => navegar(`/mesa/${encodeURIComponent(m.token)}`)}
              >
                <StatusMesa mesa={m} />
                <span className="mesa-texto">
                  <span className="mesa-numero">{`Mesa ${m.numero}`}</span>
                  <span className="mesa-quem">{m.aberta ? (m.garcomNome ?? 'Sem garçom') : 'Livre'}</span>
                  {(() => {
                    const cam = textoCamera(m, agora)
                    return cam && <span className={`mesa-camera${cam.alerta ? ' mesa-camera--alerta' : ''}`}>{cam.texto}</span>
                  })()}
                </span>
                {m.pendentes > 0 && <span className="selo selo--alerta">{`${m.pendentes} aguardando`}</span>}

              </button>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
