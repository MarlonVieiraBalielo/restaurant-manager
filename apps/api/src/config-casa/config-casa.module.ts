import { Module } from '@nestjs/common';
import { EquipeModule } from '../equipe/equipe.module';
import { EquipeConfigController } from './equipe-config.controller';
import { EquipeConfigService } from './equipe-config.service';
import { MesasConfigController } from './mesas-config.controller';
import { MesasConfigService } from './mesas-config.service';
import {
  LogoConfigController,
  RestauranteConfigController,
} from './restaurante-config.controller';
import { RestauranteConfigService } from './restaurante-config.service';

/** Configuração da casa pelo dono: equipe, mesas e restaurante. */
@Module({
  imports: [EquipeModule],
  controllers: [
    EquipeConfigController,
    MesasConfigController,
    RestauranteConfigController,
    LogoConfigController,
  ],
  providers: [
    EquipeConfigService,
    MesasConfigService,
    RestauranteConfigService,
  ],
})
export class ConfigCasaModule {}
