import { copyFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import request from 'supertest';
import { CONVERSOR, type Conversor } from '../src/cardapio-config/conversor';
import { AppTeste, criarAppTeste, loginComo } from './app-teste';

type Prato = {
  posterUrl: string | null;
  videoUrl: string | null;
  midiaStatus: string;
};

/** Conversor de mentira: "converte" copiando o arquivo e gera um poster PNG. */
class ConversorFalso implements Conversor {
  ligado = true;
  falhar = false;
  disponivel() {
    return Promise.resolve(this.ligado);
  }
  async converter(entrada: string, saidaVideo: string, saidaPoster: string) {
    if (this.falhar) throw new Error('ffmpeg falhou');
    await copyFile(entrada, saidaVideo);
    await writeFile(
      saidaPoster,
      await sharp({
        create: { width: 720, height: 1280, channels: 3, background: '#000' },
      })
        .png()
        .toBuffer(),
    );
  }
}

const binario = (r: request.Response) => r.body as Buffer;
const comoBuffer = (r: request.Test) =>
  r.buffer(true).parse((res, pronto) => {
    const partes: Buffer[] = [];
    res.on('data', (p: Buffer) => partes.push(p));
    res.on('end', () => pronto(null, Buffer.concat(partes)));
  });

describe('cardápio: foto e vídeo', () => {
  let t: AppTeste;
  let dono: string;
  let pratoId: string;
  const conversor = new ConversorFalso();
  const http = () => request(t.app.getHttpServer());
  const P = () => `/equipe/config/cardapio/pratos/${pratoId}`;
  const ler = async () =>
    (await http().get(P()).set('Cookie', dono).expect(200)).body as Prato;
  /** Espera a fila de vídeo terminar (até 5 s). */
  const esperarFila = async () => {
    for (let i = 0; i < 50; i++) {
      const p = await ler();
      if (p.midiaStatus !== 'PROCESSANDO') return p;
      await new Promise((ok) => setTimeout(ok, 100));
    }
    throw new Error('fila não terminou');
  };

  beforeAll(async () => {
    t = await criarAppTeste((m) =>
      m.overrideProvider(CONVERSOR).useValue(conversor),
    );
    dono = await loginComo(t.app, 'dono@demo.com');
    pratoId = (
      await t.prisma.prato.findFirstOrThrow({ where: { nome: 'Petit Gâteau' } })
    ).id;
  });

  afterAll(async () => {
    await t.fechar();
  });

  it('foto: PNG grande vira WebP de até 1080 px servido em /arquivos', async () => {
    const png = await sharp({
      create: { width: 2000, height: 1500, channels: 3, background: '#b5562a' },
    })
      .png()
      .toBuffer();
    const res = await http()
      .post(`${P()}/foto`)
      .set('Cookie', dono)
      .attach('arquivo', png, 'foto.png')
      .expect(201);
    const { posterUrl } = res.body as Prato;
    expect(posterUrl).toMatch(/^\/arquivos\/pratos\/[\w-]+\.webp$/);
    const arquivo = await comoBuffer(http().get(posterUrl!)).expect(200);
    expect(await sharp(binario(arquivo)).metadata()).toMatchObject({
      format: 'webp',
      width: 1080,
      height: 810,
    });
  });

  it('foto: arquivo que não é imagem dá 422', async () => {
    await http()
      .post(`${P()}/foto`)
      .set('Cookie', dono)
      .attach('arquivo', Buffer.from('texto'), 'foto.png')
      .expect(422);
  });

  it('vídeo: 202 PROCESSANDO e depois PRONTO com vídeo e poster', async () => {
    await http().delete(`${P()}/foto`).set('Cookie', dono).expect(200);
    const res = await http()
      .post(`${P()}/video`)
      .set('Cookie', dono)
      .attach('arquivo', Buffer.from('video-de-mentira'), 'video.mp4')
      .expect(202);
    expect((res.body as Prato).midiaStatus).toBe('PROCESSANDO');
    const pronto = await esperarFila();
    expect(pronto.midiaStatus).toBe('PRONTO');
    expect(pronto.videoUrl).toMatch(/^\/arquivos\/pratos\/[\w-]+\.mp4$/);
    expect(pronto.posterUrl).toMatch(/^\/arquivos\/pratos\/[\w-]+\.webp$/);
    await http().get(pronto.videoUrl!).expect(200);
  });

  it('vídeo: falha na conversão marca ERRO e mantém o vídeo anterior', async () => {
    const antes = await ler();
    conversor.falhar = true;
    await http()
      .post(`${P()}/video`)
      .set('Cookie', dono)
      .attach('arquivo', Buffer.from('outro'), 'video.mp4')
      .expect(202);
    const depois = await esperarFila();
    conversor.falhar = false;
    expect(depois.midiaStatus).toBe('ERRO');
    expect(depois.videoUrl).toBe(antes.videoUrl);
  });

  it('vídeo: sem conversor no servidor dá 503; vazio dá 422', async () => {
    conversor.ligado = false;
    await http()
      .post(`${P()}/video`)
      .set('Cookie', dono)
      .attach('arquivo', Buffer.from('x'), 'video.mp4')
      .expect(503);
    conversor.ligado = true;
    await http()
      .post(`${P()}/video`)
      .set('Cookie', dono)
      .attach('arquivo', Buffer.alloc(0), 'video.mp4')
      .expect(422);
  });

  it('remover vídeo limpa a URL', async () => {
    await http().delete(`${P()}/video`).set('Cookie', dono).expect(200);
    const p = await ler();
    expect(p.videoUrl).toBeNull();
    expect(p.midiaStatus).toBe('PRONTO');
  });

  it('garçom não envia (403)', async () => {
    const ana = await loginComo(t.app, 'ana@demo.com');
    await http()
      .post(`${P()}/foto`)
      .set('Cookie', ana)
      .attach('arquivo', Buffer.from('x'), 'foto.png')
      .expect(403);
  });
});
