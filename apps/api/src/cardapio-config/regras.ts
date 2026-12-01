import type { TipoGrupoOpcao } from '@prisma/client';

export type OpcaoEnviada = {
  id?: string;
  nome: string;
  precoCentavos: number;
  precoPromocionalCentavos: number | null;
};

export type GrupoEnviado = {
  id?: string;
  nome: string;
  tipo: TipoGrupoOpcao;
  obrigatorio: boolean;
  min: number;
  max: number;
  opcoes: OpcaoEnviada[];
};

/**
 * Mesmas regras que o seletor do cliente (`@cardapio/opcoes`) aplica, para o
 * cadastro nunca aceitar um grupo que o cliente não consegue escolher.
 * Devolve as mensagens de erro (vazio = ok).
 */
export function validarGrupos(grupos: GrupoEnviado[]): string[] {
  const erros: string[] = [];
  for (const g of grupos) {
    const nome = g.nome.trim();
    if (!nome) {
      erros.push('Todo grupo precisa de um nome');
      continue;
    }
    const n = g.opcoes.length;
    if (n === 0) erros.push(`${nome}: adicione ao menos uma opção`);
    else if (g.tipo === 'UNICA' && g.max !== 1) {
      erros.push(`${nome}: escolha única aceita só 1`);
    } else if (g.min > g.max) {
      erros.push(`${nome}: o mínimo não pode passar do máximo`);
    } else if (g.max > n) {
      erros.push(`${nome}: o máximo não pode passar do número de opções`);
    } else if (g.obrigatorio && g.min < 1) {
      erros.push(`${nome}: grupo obrigatório pede no mínimo 1`);
    }
    for (const o of g.opcoes) {
      if (!o.nome.trim()) erros.push(`${nome}: toda opção precisa de um nome`);
      if (
        o.precoPromocionalCentavos !== null &&
        o.precoPromocionalCentavos >= o.precoCentavos
      ) {
        erros.push(
          `${nome}: a promoção de ${o.nome} precisa ser menor que o preço`,
        );
      }
    }
  }
  return erros;
}

export type Ordenavel = { id: string; ordem: number };

/**
 * Troca o item com o vizinho. Devolve só os itens a regravar, já com a ordem
 * nova pela posição (corrige ordens repetidas de dados antigos). Vazio no
 * limite ou com id desconhecido.
 */
export function trocarOrdem(
  lista: Ordenavel[],
  id: string,
  direcao: 'cima' | 'baixo',
): Ordenavel[] {
  const ordenada = [...lista].sort((a, b) => a.ordem - b.ordem);
  const i = ordenada.findIndex((x) => x.id === id);
  const j = direcao === 'cima' ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= ordenada.length) return [];
  return [
    { id: ordenada[i].id, ordem: j },
    { id: ordenada[j].id, ordem: i },
  ];
}
