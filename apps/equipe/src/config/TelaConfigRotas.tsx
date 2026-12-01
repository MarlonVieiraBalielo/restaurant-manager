import type { Rota } from '../rotas'
import TelaCardapio from './cardapio/TelaCardapio'
import TelaCategoria from './cardapio/TelaCategoria'
import TelaPrato from './cardapio/TelaPrato'
import TelaCamera from './TelaCamera'
import TelaConfig from './TelaConfig'
import TelaEquipeConfig from './TelaEquipeConfig'
import TelaEtiquetas from './TelaEtiquetas'
import TelaMesasConfig from './TelaMesasConfig'
import TelaPessoa from './TelaPessoa'
import TelaRestauranteConfig from './TelaRestauranteConfig'
import './config.css'

/** Telas da configuração da casa (só o dono). */
export default function TelaConfigRotas({ rota, usuarioId }: { rota: Rota; usuarioId: string }) {
  switch (rota.nome) {
    case 'config-restaurante':
      return <TelaRestauranteConfig />
    case 'config-mesas':
      return <TelaMesasConfig />
    case 'config-etiquetas':
      return <TelaEtiquetas />
    case 'config-equipe':
      return <TelaEquipeConfig />
    case 'config-pessoa':
      return <TelaPessoa key={rota.id} id={rota.id} eu={rota.id === usuarioId} />
    case 'config-cardapio':
      return <TelaCardapio />
    case 'config-camera':
      return <TelaCamera />
    case 'config-categoria':
      return <TelaCategoria key={rota.id} id={rota.id} />
    case 'config-prato':
      return <TelaPrato key={rota.id} id={rota.id} categoriaId={rota.categoriaId} />
    default:
      return <TelaConfig />
  }
}
