import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PapelUsuario, Prisma } from '@prisma/client';
import { exigirDono } from '../equipe/papel';
import type { UsuarioToken } from '../equipe/equipe.types';
import { hashSenha } from '../equipe/senha';
import { PrismaService } from '../prisma/prisma.service';
import { sobraDono } from './regras';

export type PessoaConfig = {
  id: string;
  nome: string;
  email: string;
  papel: PapelUsuario;
  ativo: boolean;
  emTurno: boolean;
};

const CAMPOS = {
  id: true,
  nome: true,
  email: true,
  papel: true,
  ativo: true,
  emTurno: true,
} as const;

export const PESSOA_NAO_ENCONTRADA = () =>
  new NotFoundException({ mensagem: 'Pessoa não encontrada' });
const SEM_DONO = () =>
  new ConflictException({
    mensagem: 'O restaurante precisa ter ao menos um gerente ativo',
  });

@Injectable()
export class EquipeConfigService {
  constructor(private readonly prisma: PrismaService) {}

  listar(usuario: UsuarioToken): Promise<PessoaConfig[]> {
    exigirDono(usuario);
    return this.prisma.usuario.findMany({
      where: { restauranteId: usuario.restauranteId },
      orderBy: [{ ativo: 'desc' }, { nome: 'asc' }],
      select: CAMPOS,
    });
  }

  async criar(
    dados: { nome: string; email: string; papel: PapelUsuario; senha: string },
    usuario: UsuarioToken,
  ): Promise<PessoaConfig> {
    exigirDono(usuario);
    try {
      return await this.prisma.usuario.create({
        data: {
          restauranteId: usuario.restauranteId,
          nome: dados.nome,
          email: dados.email.trim().toLowerCase(),
          papel: dados.papel,
          senhaHash: await hashSenha(dados.senha),
        },
        select: CAMPOS,
      });
    } catch (erro) {
      if (
        erro instanceof Prisma.PrismaClientKnownRequestError &&
        erro.code === 'P2002'
      ) {
        throw new ConflictException({ mensagem: 'Esse e-mail já está em uso' });
      }
      throw erro;
    }
  }

  async editar(
    id: string,
    dados: { nome?: string; papel?: PapelUsuario },
    usuario: UsuarioToken,
  ): Promise<PessoaConfig> {
    exigirDono(usuario);
    await this.conferirDono(id, { papel: dados.papel }, usuario);
    return this.prisma.usuario.update({
      where: { id },
      data: dados,
      select: CAMPOS,
    });
  }

  async definirSenha(
    id: string,
    senha: string,
    usuario: UsuarioToken,
  ): Promise<void> {
    exigirDono(usuario);
    const pessoa = await this.prisma.usuario.findFirst({
      where: { id, restauranteId: usuario.restauranteId },
      select: { id: true },
    });
    if (!pessoa) throw PESSOA_NAO_ENCONTRADA();
    await this.prisma.usuario.update({
      where: { id },
      data: { senhaHash: await hashSenha(senha) },
    });
  }

  async mudarAtivo(
    id: string,
    ativo: boolean,
    usuario: UsuarioToken,
  ): Promise<PessoaConfig> {
    exigirDono(usuario);
    await this.conferirDono(id, { ativo }, usuario);
    return this.prisma.$transaction(async (tx) => {
      if (!ativo) {
        await tx.turnoEquipe.updateMany({
          where: { usuarioId: id, fim: null },
          data: { fim: new Date() },
        });
      }
      return tx.usuario.update({
        where: { id },
        data: ativo ? { ativo } : { ativo, emTurno: false, emTurnoDesde: null },
        select: CAMPOS,
      });
    });
  }

  /** 404 se não é do restaurante; 409 se a mudança deixa a casa sem dono. */
  private async conferirDono(
    id: string,
    mudanca: { papel?: PapelUsuario; ativo?: boolean },
    usuario: UsuarioToken,
  ): Promise<void> {
    const equipe = await this.prisma.usuario.findMany({
      where: { restauranteId: usuario.restauranteId },
      select: { id: true, papel: true, ativo: true },
    });
    if (!equipe.some((p) => p.id === id)) throw PESSOA_NAO_ENCONTRADA();
    const valida = Object.fromEntries(
      Object.entries(mudanca).filter(([, v]) => v !== undefined),
    );
    if (!sobraDono(equipe, id, valida)) throw SEM_DONO();
  }
}
