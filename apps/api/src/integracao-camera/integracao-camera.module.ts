import { Module } from '@nestjs/common';
import { ChamadosModule } from '../chamados/chamados.module';
import { EquipeModule } from '../equipe/equipe.module';
import { OcupacaoModule } from '../ocupacao/ocupacao.module';
import { CameraGuard } from './camera.guard';
import {
  CameraConfigController,
  IntegracaoCameraController,
} from './integracao-camera.controller';
import { IntegracaoCameraService } from './integracao-camera.service';

/** Câmera (ai-cam-map) → chamados da equipe, e o "Atendido" de volta. */
@Module({
  imports: [EquipeModule, ChamadosModule, OcupacaoModule],
  controllers: [IntegracaoCameraController, CameraConfigController],
  providers: [IntegracaoCameraService, CameraGuard],
})
export class IntegracaoCameraModule {}
