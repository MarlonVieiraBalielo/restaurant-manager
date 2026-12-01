import { trocarOrdem, validarGrupos, type GrupoEnviado } from './regras';

const op = (nome: string, preco = 0, promo: number | null = null) => ({
  nome,
  precoCentavos: preco,
  precoPromocionalCentavos: promo,
});
const tamanho: GrupoEnviado = {
  nome: 'Tamanho',
  tipo: 'UNICA',
  obrigatorio: true,
  min: 1,
  max: 1,
  opcoes: [op('P', 4990), op('G', 6990)],
};

describe('validarGrupos', () => {
  it('aceita grupo válido', () => {
    expect(validarGrupos([tamanho])).toEqual([]);
  });

  it('escolha única aceita só 1', () => {
    expect(validarGrupos([{ ...tamanho, max: 2 }])).toEqual([
      'Tamanho: escolha única aceita só 1',
    ]);
  });

  it('mínimo ≤ máximo ≤ número de opções', () => {
    const adicionais = { ...tamanho, tipo: 'MULTIPLA' as const };
    expect(validarGrupos([{ ...adicionais, min: 2, max: 1 }])[0]).toMatch(
      /mínimo/,
    );
    expect(validarGrupos([{ ...adicionais, max: 3 }])[0]).toMatch(/máximo/);
  });

  it('obrigatório pede mínimo 1', () => {
    expect(validarGrupos([{ ...tamanho, min: 0 }])[0]).toMatch(/obrigatório/);
  });

  it('recusa sem opção, nome vazio e promoção que não baixa o preço', () => {
    expect(validarGrupos([{ ...tamanho, opcoes: [] }])[0]).toMatch(/opção/);
    expect(validarGrupos([{ ...tamanho, nome: ' ' }])[0]).toMatch(/nome/);
    expect(
      validarGrupos([{ ...tamanho, opcoes: [op('P', 100, 100)] }])[0],
    ).toMatch(/promo/);
  });
});

describe('trocarOrdem', () => {
  const lista = [
    { id: 'a', ordem: 0 },
    { id: 'b', ordem: 1 },
    { id: 'c', ordem: 2 },
  ];

  it('troca com o vizinho', () => {
    expect(trocarOrdem(lista, 'b', 'cima')).toEqual([
      { id: 'b', ordem: 0 },
      { id: 'a', ordem: 1 },
    ]);
    expect(trocarOrdem(lista, 'b', 'baixo')).toEqual([
      { id: 'b', ordem: 2 },
      { id: 'c', ordem: 1 },
    ]);
  });

  it('no limite ou id desconhecido não faz nada', () => {
    expect(trocarOrdem(lista, 'a', 'cima')).toEqual([]);
    expect(trocarOrdem(lista, 'c', 'baixo')).toEqual([]);
    expect(trocarOrdem(lista, 'x', 'cima')).toEqual([]);
  });

  it('ordens repetidas (dados antigos) ainda trocam de lugar', () => {
    const repetida = [
      { id: 'a', ordem: 0 },
      { id: 'b', ordem: 0 },
    ];
    expect(trocarOrdem(repetida, 'b', 'cima')).toEqual([
      { id: 'b', ordem: 0 },
      { id: 'a', ordem: 1 },
    ]);
  });
});
