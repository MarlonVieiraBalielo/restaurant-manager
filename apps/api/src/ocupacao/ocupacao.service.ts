import { Injectable } from '@nestjs/common';

export type OcupacaoInformada = {
  mesa: number;
  pessoas: number;
  tempoSeg: number;
};

export type OcupacaoMesa = {
  pessoas: number;
  /** Desde quando a câmera vê gente na mesa (ISO). */
  desde: string;
};

type Leitura = { pessoas: number; desde: number };

/** Sem sincronia por este tempo, a ocupação da câmera deixa de valer. */
export const VALIDADE_MS = 30_000;
/** Diferença no início da ocupação que já conta como mudança. */
const MUDANCA_DESDE_MS = 60_000;

/**
 * Quantas pessoas a câmera vê em cada mesa e desde quando. Fica em memória:
 * a câmera reenvia tudo a cada poucos segundos, então reiniciar a API só
 * deixa o salão sem esse dado por um instante.
 */
@Injectable()
export class OcupacaoService {
  private readonly porRestaurante = new Map<
    string,
    { vistaEm: number; mesas: Map<number, Leitura> }
  >();

  /** Grava a foto atual. Devolve true se mudou o número de pessoas de alguma mesa. */
  gravar(
    restauranteId: string,
    lista: OcupacaoInformada[],
    agora = Date.now(),
  ): boolean {
    const anterior = this.porRestaurante.get(restauranteId)?.mesas;
    const mesas = new Map<number, Leitura>();
    for (const o of lista) {
      if (o.pessoas <= 0) continue;
      mesas.set(o.mesa, {
        pessoas: o.pessoas,
        desde: agora - Math.round(o.tempoSeg * 1000),
      });
    }
    this.porRestaurante.set(restauranteId, { vistaEm: agora, mesas });
    if (!anterior || anterior.size !== mesas.size) return true;
    for (const [numero, l] of mesas) {
      const antes = anterior.get(numero);
      if (antes?.pessoas !== l.pessoas) return true;
      // O início mudou de verdade (não só arredondamento): a tela precisa recalcular.
      if (Math.abs(antes.desde - l.desde) > MUDANCA_DESDE_MS) return true;
    }
    return false;
  }

  ler(restauranteId: string, agora = Date.now()): Map<number, OcupacaoMesa> {
    const r = this.porRestaurante.get(restauranteId);
    const saida = new Map<number, OcupacaoMesa>();
    if (!r || agora - r.vistaEm > VALIDADE_MS) return saida;
    for (const [numero, l] of r.mesas) {
      saida.set(numero, {
        pessoas: l.pessoas,
        desde: new Date(l.desde).toISOString(),
      });
    }
    return saida;
  }
}
