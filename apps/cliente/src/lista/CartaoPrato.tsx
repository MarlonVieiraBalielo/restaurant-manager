import type { PratoPublico } from '../api/tipos'
import { Play } from 'lucide-react'
import PrecoPrato from './PrecoPrato'

export default function CartaoPrato({ prato, onAbrir }: { prato: PratoPublico; onAbrir: () => void }) {
  return (
    <button
      type="button"
      className={`cartao${prato.esgotado ? ' cartao--esgotado' : ''}`}
      aria-disabled={prato.esgotado ? 'true' : undefined}
      onClick={onAbrir}
    >
      {(prato.posterUrl || prato.videoUrl) && (
        <span className="cartao-miniatura">
          {prato.posterUrl && <img src={prato.posterUrl} alt="" loading="lazy" />}
          {prato.videoUrl && (
            <span className="cartao-play" aria-hidden="true">
              <Play size={10} fill="currentColor" strokeWidth={0} />
            </span>
          )}
        </span>
      )}
      <span className="cartao-info">
        <span className="cartao-nome">
          {prato.nome}
          {prato.destaque && <span className="selo">Destaque</span>}
        </span>
        <span className="cartao-descricao">{prato.esgotado ? 'Esgotado' : prato.descricao}</span>
        <PrecoPrato prato={prato} />
      </span>
    </button>
  )
}
