import { Limitador } from './limitador';

describe('Limitador', () => {
  it('deixa passar até o máximo na janela e barra o seguinte', () => {
    const l = new Limitador(3, 60_000, () => 0);
    expect([l.permitir('a'), l.permitir('a'), l.permitir('a')]).toEqual([
      true,
      true,
      true,
    ]);
    expect(l.permitir('a')).toBe(false);
  });

  it('cada chave tem a sua conta', () => {
    const l = new Limitador(1, 60_000, () => 0);
    expect(l.permitir('a')).toBe(true);
    expect(l.permitir('b')).toBe(true);
    expect(l.permitir('a')).toBe(false);
  });

  it('libera de novo quando a janela passa', () => {
    let agora = 0;
    const l = new Limitador(1, 60_000, () => agora);
    expect(l.permitir('a')).toBe(true);
    expect(l.permitir('a')).toBe(false);
    agora = 60_001;
    expect(l.permitir('a')).toBe(true);
  });

  it('informa em quantos segundos libera', () => {
    let agora = 0;
    const l = new Limitador(1, 60_000, () => agora);
    l.permitir('a');
    agora = 15_000;
    expect(l.segundosParaLiberar('a')).toBe(45);
  });

  it('máximo 0 desliga o limite', () => {
    const l = new Limitador(0, 60_000, () => 0);
    for (let i = 0; i < 100; i++) expect(l.permitir('a')).toBe(true);
  });
});
