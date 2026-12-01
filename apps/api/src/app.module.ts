import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { LimiteGuard } from './comum/limite.guard';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { IntegracaoCameraModule } from './integracao-camera/integracao-camera.module';
import { CardapioConfigModule } from './cardapio-config/cardapio-config.module';
import { CardapioPublicoModule } from './cardapio-publico/cardapio-publico.module';
import { CarrinhoModule } from './carrinho/carrinho.module';
import { ChamadosModule } from './chamados/chamados.module';
import { ConfigCasaModule } from './config-casa/config-casa.module';
import { ContaModule } from './conta/conta.module';
import { validarEnv } from './config/env';
import { EquipeModule } from './equipe/equipe.module';
import { EstoqueModule } from './estoque/estoque.module';
import { EventosModule } from './eventos/eventos.module';
import { HealthModule } from './health/health.module';
import { PaineisModule } from './paineis/paineis.module';
import { PrismaModule } from './prisma/prisma.module';
import { ProducaoModule } from './producao/producao.module';
import { PushModule } from './push/push.module';
import { RodadasModule } from './rodadas/rodadas.module';
import { SessaoMesaModule } from './sessao-mesa/sessao-mesa.module';
import { TempoRealModule } from './tempo-real/tempo-real.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validarEnv }),
    EventEmitterModule.forRoot(),
    PrismaModule,
    EventosModule,
    PaineisModule,
    TempoRealModule,
    HealthModule,
    CardapioPublicoModule,
    EquipeModule,
    SessaoMesaModule,
    CarrinhoModule,
    ChamadosModule,
    RodadasModule,
    EstoqueModule,
    PushModule,
    ProducaoModule,
    ContaModule,
    ConfigCasaModule,
    CardapioConfigModule,
    IntegracaoCameraModule,
  ],
  // Limite por minuto nas rotas marcadas com @Limite (login e públicas).
  providers: [{ provide: APP_GUARD, useClass: LimiteGuard }],
})
export class AppModule {}
