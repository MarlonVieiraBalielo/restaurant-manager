import { CircleCheck, Clock, HandPlatter, Users, type LucideIcon } from 'lucide-react'
import type { MesaResumo } from '../api/tipos'

export type EstadoMesa = 'livre' | 'aguardando' | 'pronto' | 'ocupada'

/** O que mais pede ação primeiro: aguardando garçom > prato pronto > ocupada. */
export function estadoMesa(m: MesaResumo): EstadoMesa {
  if (!m.aberta) return 'livre'
  if (m.pendentes > 0) return 'aguardando'
  if (m.prontos > 0) return 'pronto'
  return 'ocupada'
}

const ICONE: Record<EstadoMesa, LucideIcon> = {
  livre: CircleCheck,
  aguardando: Clock,
  pronto: HandPlatter,
  ocupada: Users,
}

/** Selo redondo: ícone e cor mudam juntos com o estado da mesa. */
export default function StatusMesa({ mesa }: { mesa: MesaResumo }) {
  const estado = estadoMesa(mesa)
  const Icone = ICONE[estado]
  return (
    <span className={`status-mesa status-mesa--${estado}`} aria-hidden="true">
      <Icone size={20} />
    </span>
  )
}
