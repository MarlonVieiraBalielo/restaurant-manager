import { intervaloMesas, sobraDono } from './regras';

describe('intervaloMesas', () => {
  it('lista os números que faltam, sem repetir os existentes', () => {
    expect(intervaloMesas(3, 6, [1, 2, 4])).toEqual([3, 5, 6]);
  });

  it('recusa intervalo invertido, fora de 1..999 ou com mais de 100', () => {
    expect(() => intervaloMesas(5, 2, [])).toThrow('INTERVALO');
    expect(() => intervaloMesas(0, 2, [])).toThrow('INTERVALO');
    expect(() => intervaloMesas(1, 1000, [])).toThrow('INTERVALO');
    expect(() => intervaloMesas(1, 101, [])).toThrow('INTERVALO');
  });
});

describe('sobraDono', () => {
  const equipe = [
    { id: 'a', papel: 'DONO' as const, ativo: true },
    { id: 'b', papel: 'GARCOM' as const, ativo: true },
  ];

  it('rebaixar ou desativar o único dono ativo não pode', () => {
    expect(sobraDono(equipe, 'a', { papel: 'GARCOM' })).toBe(false);
    expect(sobraDono(equipe, 'a', { ativo: false })).toBe(false);
  });

  it('com outro dono ativo pode', () => {
    const dois = [...equipe, { id: 'c', papel: 'DONO' as const, ativo: true }];
    expect(sobraDono(dois, 'a', { ativo: false })).toBe(true);
  });

  it('mexer em quem não é dono sempre pode', () => {
    expect(sobraDono(equipe, 'b', { ativo: false })).toBe(true);
  });
});
