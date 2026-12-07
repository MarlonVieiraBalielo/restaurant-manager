import { Module } from '@nestjs/common';
import { OcupacaoService } from './ocupacao.service';

/** Ocupação das mesas vista pela câmera, compartilhada entre câmera e salão. */
@Module({
  providers: [OcupacaoService],
  exports: [OcupacaoService],
})
export class OcupacaoModule {}
