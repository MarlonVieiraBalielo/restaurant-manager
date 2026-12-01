import type { MidiaStatus, TipoGrupoOpcao } from '@prisma/client';

export type PratoResumo = {
  id: string;
  nome: string;
  precoCentavos: number;
  precoPromocionalCentavos: number | null;
  destaque: boolean;
  esgotado: boolean;
  arquivado: boolean;
  posterUrl: string | null;
  midiaStatus: MidiaStatus;
};

export type CategoriaConfig = {
  id: string;
  nome: string;
  estacao: string;
  tempoPreparoMin: number | null;
  arquivada: boolean;
  pratos: PratoResumo[];
};

export type OpcaoConfig = {
  id: string;
  nome: string;
  precoCentavos: number;
  precoPromocionalCentavos: number | null;
};

export type GrupoConfig = {
  id: string;
  nome: string;
  tipo: TipoGrupoOpcao;
  obrigatorio: boolean;
  min: number;
  max: number;
  opcoes: OpcaoConfig[];
};

export type PratoConfig = PratoResumo & {
  categoriaId: string;
  descricao: string;
  exigeConfirmacao: boolean;
  videoUrl: string | null;
  grupos: GrupoConfig[];
};

export type DadosPrato = {
  categoriaId: string;
  nome: string;
  descricao: string;
  precoCentavos: number;
  precoPromocionalCentavos: number | null;
  destaque: boolean;
  esgotado: boolean;
  exigeConfirmacao: boolean;
};

export type DadosCategoria = {
  nome: string;
  estacao: string;
  tempoPreparoMin: number | null;
};
