import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('GET /health', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('responde 200 com status ok', () => {
    return request(app.getHttpServer())
      .get('/health')
      .expect(200)
      .expect({ status: 'ok', db: 'ok' });
  });

  it('responde 200 em /health/pronto sem login quando o banco responde', () => {
    return request(app.getHttpServer())
      .get('/health/pronto')
      .expect(200)
      .expect({ status: 'ok', banco: 'ok' });
  });

  it('responde 503 em /health/pronto quando a consulta falha', async () => {
    const consulta = jest
      .spyOn(app.get(PrismaService), '$queryRaw')
      .mockRejectedValueOnce(new Error('ECONNREFUSED'));
    try {
      await request(app.getHttpServer())
        .get('/health/pronto')
        .expect(503)
        .expect({ status: 'erro', banco: 'erro' });
    } finally {
      consulta.mockRestore();
    }
  });
});
