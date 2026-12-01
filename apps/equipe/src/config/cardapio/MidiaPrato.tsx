import { Loader2 } from 'lucide-react'
import { useState } from 'react'
import { enviarFoto, enviarVideo, removerFoto, removerVideo } from '../../api/cardapio-config'
import type { PratoConfig } from '../../api/tipos'
import { urlMidia } from '../link-mesa'
import { mensagemDe } from '../textos'

/** Foto e vídeo do prato. O vídeo é convertido no servidor (fila). */
export default function MidiaPrato({ prato, onMudou }: { prato: PratoConfig; onMudou: (p: PratoConfig) => void }) {
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState<'foto' | 'video' | null>(null)

  const tentar = async (tipo: 'foto' | 'video' | null, acao: () => Promise<PratoConfig>) => {
    setErro('')
    setEnviando(tipo)
    try {
      onMudou(await acao())
    } catch (e) {
      setErro(mensagemDe(e))
    } finally {
      setEnviando(null)
    }
  }

  const escolher = (tipo: 'foto' | 'video', arquivo: File | undefined) => {
    if (!arquivo) return
    void tentar(tipo, () => (tipo === 'foto' ? enviarFoto(prato.id, arquivo) : enviarVideo(prato.id, arquivo)))
  }

  return (
    <section className="config-secao" aria-label="Foto e vídeo">
      <h3>Foto e vídeo</h3>
      <div className="cardapio-midia">
        {prato.videoUrl ? (
          <video className="cardapio-midia-previa" src={urlMidia(prato.videoUrl)} poster={urlMidia(prato.posterUrl)} muted controls playsInline />
        ) : prato.posterUrl ? (
          <img className="cardapio-midia-previa" src={urlMidia(prato.posterUrl)} alt={`Foto de ${prato.nome}`} />
        ) : (
          <span className="cardapio-midia-previa cardapio-miniatura--vazia">Sem foto</span>
        )}
        <div className="cardapio-midia-acoes">
          {prato.midiaStatus === 'PROCESSANDO' && (
            <p className="config-ok" role="status">
              <Loader2 size={14} className="icone girando" aria-hidden="true" /> Preparando vídeo
            </p>
          )}
          {prato.midiaStatus === 'ERRO' && (
            <p className="config-erro" role="status">
              Não conseguimos preparar o vídeo. Envie outro arquivo.
            </p>
          )}
          <label className="botao botao--secundario">
            {enviando === 'foto' ? 'Enviando' : prato.posterUrl ? 'Trocar foto' : 'Enviar foto'}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              hidden
              aria-label="Enviar foto"
              disabled={enviando !== null}
              onChange={(e) => {
                escolher('foto', e.target.files?.[0])
                e.target.value = ''
              }}
            />
          </label>
          <label className="botao botao--secundario">
            {enviando === 'video' ? 'Enviando' : prato.videoUrl ? 'Trocar vídeo' : 'Enviar vídeo'}
            <input
              type="file"
              accept="video/mp4,video/quicktime,video/webm"
              hidden
              aria-label="Enviar vídeo"
              disabled={enviando !== null}
              onChange={(e) => {
                escolher('video', e.target.files?.[0])
                e.target.value = ''
              }}
            />
          </label>
          {prato.posterUrl && (
            <button type="button" className="botao botao--secundario" onClick={() => void tentar(null, () => removerFoto(prato.id))}>
              Remover foto
            </button>
          )}
          {prato.videoUrl && (
            <button type="button" className="botao botao--secundario" onClick={() => void tentar(null, () => removerVideo(prato.id))}>
              Remover vídeo
            </button>
          )}
          <small className="cardapio-dica">
          Envie até 100 MB. O vídeo fica vertical, sem som e com até 10 s.
          </small>
          {erro && (
            <p className="config-erro" role="alert">
              {erro}
            </p>
          )}
        </div>
      </div>
    </section>
  )
}
