import { Printer } from 'lucide-react'
import QRCode from 'qrcode'
import { useEffect, useState } from 'react'
import { buscarMesasConfig, buscarRestaurante, linkDaMesa } from '../api/config'

type Etiqueta = { numero: number; qr: string }

/** QR em SVG: nítido na impressão e sem precisar de canvas. */
async function qrDe(link: string): Promise<string> {
  const svg = await QRCode.toString(link, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' })
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}

export default function TelaEtiquetas() {
  const [nome, setNome] = useState('')
  const [logo, setLogo] = useState<string | null>(null)
  const [etiquetas, setEtiquetas] = useState<Etiqueta[] | null>(null)

  useEffect(() => {
    buscarRestaurante()
      .then((r) => {
        setNome(r.nome)
        setLogo(r.logoUrl)
      })
      .catch(() => undefined)
    buscarMesasConfig()
      .then((mesas) =>
        Promise.all(
          mesas.filter((m) => m.ativa).map(async (m) => ({ numero: m.numero, qr: await qrDe(linkDaMesa(m.token)) })),
        ),
      )
      .then(setEtiquetas)
      .catch(() => setEtiquetas([]))
  }, [])

  return (
    <main className="config">
      <div className="barra-titulo">
        <h2>Etiquetas das mesas</h2>
      </div>
      <div className="config-acoes nao-imprimir" style={{ marginBottom: 'var(--e-4)' }}>
        <button type="button" className="botao botao--primario" onClick={() => window.print()}>
          <Printer size={16} className="icone" aria-hidden="true" />
          Imprimir
        </button>
      </div>
      {etiquetas === null ? (
        <p className="carregando">Gerando…</p>
      ) : etiquetas.length === 0 ? (
        <p className="vazio">Nenhuma mesa ativa.</p>
      ) : (
        <div className="etiquetas">
          {etiquetas.map((e) => (
            <article key={e.numero} className="etiqueta">
              {logo && <img className="etiqueta-logo" src={logo} alt="" />}
              <span className="etiqueta-nome">{nome}</span>
              <span className="etiqueta-mesa">{`Mesa ${e.numero}`}</span>
              <img className="qr" src={e.qr} alt={`QR da mesa ${e.numero}`} />
              <small>Aponte a câmera do celular para ver o cardápio</small>
            </article>
          ))}
        </div>
      )}
    </main>
  )
}
