import { Armchair, ChevronRight, Store, Users, UtensilsCrossed, Video } from 'lucide-react'
import { useEffect, useState } from 'react'
import { buscarCardapioConfig } from '../api/cardapio-config'
import { buscarEquipe, buscarMesasConfig } from '../api/config'
import { navegar } from '../rotas'
import { plural } from './textos'

export default function TelaConfig() {
  const [mesas, setMesas] = useState('Carregando')
  const [equipe, setEquipe] = useState('Carregando')
  const [cardapio, setCardapio] = useState('Carregando')

  useEffect(() => {
    buscarCardapioConfig()
      .then((categorias) => {
        const pratos = categorias.reduce((soma, c) => soma + c.pratos.length, 0)
        setCardapio(
          `${plural(pratos, 'prato', 'pratos')} em ${plural(categorias.length, 'categoria', 'categorias')}`,
        )
      })
      .catch(() => setCardapio(''))
    buscarMesasConfig()
      .then((lista) => {
        const ativas = lista.filter((m) => m.ativa).length
        const fora = lista.length - ativas
        setMesas(plural(ativas, 'mesa', 'mesas') + (fora ? `, ${plural(fora, 'desativada', 'desativadas')}` : ''))
      })
      .catch(() => setMesas(''))
    buscarEquipe()
      .then((lista) => setEquipe(plural(lista.filter((p) => p.ativo).length, 'pessoa', 'pessoas')))
      .catch(() => setEquipe(''))
  }, [])

  const cartoes = [
    { rotulo: 'Dados da casa', resumo: 'Logo, Wi-Fi e taxas de serviço', caminho: '/config/restaurante', Icone: Store },
    { rotulo: 'Cardápio', resumo: cardapio, caminho: '/config/cardapio', Icone: UtensilsCrossed },
    { rotulo: 'Mesas', resumo: mesas, caminho: '/config/mesas', Icone: Armchair },
    { rotulo: 'Equipe', resumo: equipe, caminho: '/config/equipe', Icone: Users },
    { rotulo: 'Câmera', resumo: 'Chamados automáticos do salão', caminho: '/config/camera', Icone: Video },
  ]

  return (
    <main className="config">
      <div className="barra-titulo">
        <h2>Configurações</h2>
      </div>
      <ul className="config-menu">
        {cartoes.map(({ rotulo, resumo, caminho, Icone }) => (
          <li key={caminho}>
            <button type="button" className="config-cartao" onClick={() => navegar(caminho)}>
              <Icone size={22} className="icone" aria-hidden="true" />
              <span className="config-cartao-texto">
                <strong>{rotulo}</strong>
                <span>{resumo}</span>
              </span>
              <ChevronRight size={18} className="icone" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </main>
  )
}
