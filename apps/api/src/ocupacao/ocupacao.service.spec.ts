import { OcupacaoService, VALIDADE_MS } from './ocupacao.service';

describe('OcupacaoService', () => {
  const T0 = 1_000_000;

  it('guarda pessoas e calcula desde quando a mesa está ocupada', () => {
    const s = new OcupacaoService();
    expect(
      s.gravar('r1', [
        { mesa: 3, pessoas: 2, tempoSeg: 90 },
        { mesa: 4, pessoas: 0, tempoSeg: 0 },
      ], T0),
    ).toBe(true);
    const lido = s.ler('r1', T0 + 1000);
    expect([...lido.keys()]).toEqual([3]);
    expect(lido.get(3)).toEqual({
      pessoas: 2,
      desde: new Date(T0 - 90_000).toISOString(),
    });
  });

  it('só avisa mudança quando o número de pessoas muda', () => {
    const s = new OcupacaoService();
    s.gravar('r1', [{ mesa: 3, pessoas: 2, tempoSeg: 10 }], T0);
    expect(s.gravar('r1', [{ mesa: 3, pessoas: 2, tempoSeg: 13 }], T0 + 3000)).toBe(false);
    expect(s.gravar('r1', [{ mesa: 3, pessoas: 3, tempoSeg: 16 }], T0 + 6000)).toBe(true);
    // início recuou 10 min (ex.: a câmera reconheceu quem já estava): avisa
    expect(s.gravar('r1', [{ mesa: 3, pessoas: 3, tempoSeg: 619 }], T0 + 9000)).toBe(true);
    expect(s.gravar('r1', [], T0 + 12000)).toBe(true);
  });

  it('esquece tudo quando a câmera para de sincronizar', () => {
    const s = new OcupacaoService();
    s.gravar('r1', [{ mesa: 3, pessoas: 2, tempoSeg: 10 }], T0);
    expect(s.ler('r1', T0 + VALIDADE_MS + 1).size).toBe(0);
    expect(s.ler('outro', T0).size).toBe(0);
  });
});
