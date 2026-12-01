import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { hashChave } from './chave';

export type RequisicaoCamera = Request & { restauranteId: string };

/** Autentica a câmera pela chave em `Authorization: Bearer cam_...`. */
@Injectable()
export class CameraGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    const req = contexto.switchToHttp().getRequest<RequisicaoCamera>();
    const chave = /^Bearer (cam_[A-Za-z0-9_-]{20,100})$/.exec(
      req.headers.authorization ?? '',
    )?.[1];
    const restaurante = chave
      ? await this.prisma.restaurante.findUnique({
          where: { cameraChaveHash: hashChave(chave) },
          select: { id: true },
        })
      : null;
    if (!restaurante) {
      throw new UnauthorizedException({ mensagem: 'Chave da câmera inválida' });
    }
    req.restauranteId = restaurante.id;
    return true;
  }
}
