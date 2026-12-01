import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env';
import { exigirDono } from '../equipe/papel';
import type { UsuarioToken } from '../equipe/equipe.types';
import { PrismaService } from '../prisma/prisma.service';
import { apagarLogo, salvarLogo } from './logo';

export const CAMPOS_RESTAURANTE = {
  nome: true,
  logoUrl: true,
  wifiSsid: true,
  wifiSenha: true,
  googleAvaliacaoUrl: true,
  servicoHabilitado: true,
  servicoPadrao: true,
  couvertHabilitado: true,
  couvertPadrao: true,
  couvertCentavos: true,
} as const;

export type DadosRestaurante = Partial<{
  nome: string;
  wifiSsid: string | null;
  wifiSenha: string | null;
  googleAvaliacaoUrl: string | null;
  servicoHabilitado: boolean;
  servicoPadrao: boolean;
  couvertHabilitado: boolean;
  couvertPadrao: boolean;
  couvertCentavos: number;
}>;

export const LOGO_INVALIDO = () =>
  new UnprocessableEntityException({
    mensagem: 'Envie uma imagem PNG, JPG ou WebP de até 5 MB',
  });

@Injectable()
export class RestauranteConfigService {
  private readonly pasta: string;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService<Env, true>,
  ) {
    this.pasta = config.get('ARQUIVOS_DIR', { infer: true });
  }

  ler(usuario: UsuarioToken) {
    exigirDono(usuario);
    return this.prisma.restaurante.findUniqueOrThrow({
      where: { id: usuario.restauranteId },
      select: CAMPOS_RESTAURANTE,
    });
  }

  salvar(dados: DadosRestaurante, usuario: UsuarioToken) {
    exigirDono(usuario);
    return this.prisma.restaurante.update({
      where: { id: usuario.restauranteId },
      data: dados,
      select: CAMPOS_RESTAURANTE,
    });
  }

  async trocarLogo(arquivo: Buffer | undefined, usuario: UsuarioToken) {
    exigirDono(usuario);
    const url = arquivo
      ? await salvarLogo(this.pasta, usuario.restauranteId, arquivo)
      : null;
    if (!url) throw LOGO_INVALIDO();
    return this.gravarLogo(url, usuario);
  }

  removerLogo(usuario: UsuarioToken) {
    exigirDono(usuario);
    return this.gravarLogo(null, usuario);
  }

  /** Grava a URL nova e apaga do disco o arquivo do logo anterior. */
  private async gravarLogo(url: string | null, usuario: UsuarioToken) {
    const antes = await this.prisma.restaurante.findUniqueOrThrow({
      where: { id: usuario.restauranteId },
      select: { logoUrl: true },
    });
    const depois = await this.prisma.restaurante.update({
      where: { id: usuario.restauranteId },
      data: { logoUrl: url },
      select: CAMPOS_RESTAURANTE,
    });
    if (antes.logoUrl !== url) await apagarLogo(this.pasta, antes.logoUrl);
    return depois;
  }
}
