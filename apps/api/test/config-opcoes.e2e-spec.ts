import request from 'supertest';
import { AppTeste, criarAppTeste, loginComo } from './app-teste';
import { venderPrato } from './vendas';

type Opcao = {
  id: string;
  nome: string;
  precoCentavos: number;
  precoPromocionalCentavos: number | null;
};
type Grupo = {
  id: string;
  nome: string;
  tipo: string;
  obrigatorio: boolean;
  min: number;
  max: number;
  opcoes: Opcao[];
};
type Prato = { id: string; grupos: Grupo[] };

describe('cardápio: opções', () => {
  let t: AppTeste;
  let dono: string;
  let pratoId: string;
  let token: string;
  const http = () => request(t.app.getHttpServer());
  const C = '/equipe/config/cardapio/pratos';

  const salvar = (corpo: object, esperado = 200) =>
    http()
      .put(`${C}/${pratoId}/opcoes`)
      .set('Cookie', dono)
      .send(corpo)
      .expect(esperado);

  beforeAll(async () => {
    t = await criarAppTeste();
    dono = await loginComo(t.app, 'dono@demo.com');
    token = (
      await t.prisma.mesa.findFirstOrThrow({
        where: { restauranteId: t.restauranteId, numero: 5 },
      })
    ).token;
    const sobremesas = await t.prisma.categoria.findFirstOrThrow({
      where: { restauranteId: t.restauranteId, nome: 'Sobremesas' },
    });
    const criado = await http()
      .post(C)
      .set('Cookie', dono)
      .send({
        categoriaId: sobremesas.id,
        nome: 'Açaí',
        descricao: '',
        precoCentavos: 0,
      })
      .expect(201);
    pratoId = (criado.body as { id: string }).id;
  });

  afterAll(async () => {
    await t.fechar();
  });

  const tamanho = {
    nome: 'Tamanho',
    tipo: 'UNICA',
    obrigatorio: true,
    min: 1,
    max: 1,
    opcoes: [
      { nome: '300 ml', precoCentavos: 1800, precoPromocionalCentavos: null },
      { nome: '500 ml', precoCentavos: 2500, precoPromocionalCentavos: 2200 },
    ],
  };
  const adicionais = {
    nome: 'Adicionais',
    tipo: 'MULTIPLA',
    obrigatorio: false,
    min: 0,
    max: 2,
    opcoes: [
      { nome: 'Granola', precoCentavos: 300, precoPromocionalCentavos: null },
      {
        nome: 'Leite ninho',
        precoCentavos: 400,
        precoPromocionalCentavos: null,
      },
      { nome: 'Banana', precoCentavos: 200, precoPromocionalCentavos: null },
    ],
  };

  it('cria grupos e o público mostra na ordem', async () => {
    const res = await salvar([tamanho, adicionais]);
    const prato = res.body as Prato;
    expect(prato.grupos.map((g) => g.nome)).toEqual(['Tamanho', 'Adicionais']);
    const pub = await http().get(`/publico/mesas/${token}/cardapio`);
    const acai = (
      pub.body as {
        categorias: { pratos: { nome: string; grupos: Grupo[] }[] }[];
      }
    ).categorias
      .flatMap((c) => c.pratos)
      .find((p) => p.nome === 'Açaí')!;
    expect(acai.grupos[0].opcoes.map((o) => o.nome)).toEqual([
      '300 ml',
      '500 ml',
    ]);
  });

  it('edita mantendo o id; remove opção nunca vendida (apaga)', async () => {
    const atual = (
      await http().get(`${C}/${pratoId}`).set('Cookie', dono).expect(200)
    ).body as Prato;
    const [t1, a1] = atual.grupos;
    const banana = a1.opcoes.find((o) => o.nome === 'Banana')!;
    const res = await salvar([
      {
        ...t1,
        opcoes: t1.opcoes.map((o) => ({ ...o, nome: o.nome.toUpperCase() })),
      },
      { ...a1, opcoes: a1.opcoes.filter((o) => o.id !== banana.id) },
    ]);
    const depois = res.body as Prato;
    expect(depois.grupos[0].opcoes.map((o) => o.id)).toEqual(
      t1.opcoes.map((o) => o.id),
    );
    expect(depois.grupos[0].opcoes[0].nome).toBe('300 ML');
    expect(
      await t.prisma.opcao.findUnique({ where: { id: banana.id } }),
    ).toBeNull();
  });

  it('remover opção já vendida arquiva (o histórico continua)', async () => {
    const atual = (
      await http().get(`${C}/${pratoId}`).set('Cookie', dono).expect(200)
    ).body as Prato;
    const [t1, a1] = atual.grupos;
    const granola = a1.opcoes.find((o) => o.nome === 'Granola')!;
    await venderPrato(t, pratoId, {
      [t1.id]: [t1.opcoes[0].id],
      [a1.id]: [granola.id],
    });
    const res = await salvar([
      t1,
      { ...a1, max: 1, opcoes: a1.opcoes.filter((o) => o.id !== granola.id) },
    ]);
    const visiveis = (res.body as Prato).grupos[1].opcoes.map((o) => o.id);
    expect(visiveis).not.toContain(granola.id);
    const guardada = await t.prisma.opcao.findUniqueOrThrow({
      where: { id: granola.id },
    });
    expect(guardada.arquivada).toBe(true);
  });

  it('grupo inteiro removido: vendido arquiva, não vendido apaga', async () => {
    const atual = (
      await http().get(`${C}/${pratoId}`).set('Cookie', dono).expect(200)
    ).body as Prato;
    const [t1, a1] = atual.grupos;
    await salvar([a1]);
    const tg = await t.prisma.grupoOpcao.findUniqueOrThrow({
      where: { id: t1.id },
    });
    expect(tg.arquivado).toBe(true);
    const novo = await salvar([
      a1,
      {
        nome: 'Calda',
        tipo: 'UNICA',
        obrigatorio: false,
        min: 0,
        max: 1,
        opcoes: [
          { nome: 'Mel', precoCentavos: 0, precoPromocionalCentavos: null },
        ],
      },
    ]);
    const calda = (novo.body as Prato).grupos[1];
    await salvar([a1]);
    expect(
      await t.prisma.grupoOpcao.findUnique({ where: { id: calda.id } }),
    ).toBeNull();
  });

  it('grupo inválido dá 422 com a mensagem', async () => {
    const res = await salvar([{ ...tamanho, max: 2 }], 422);
    expect(res.body).toEqual({
      mensagem: 'Tamanho: escolha única aceita só 1',
    });
  });

  it('id de grupo ou opção alheio dá 422', async () => {
    const outro = await t.prisma.grupoOpcao.findFirstOrThrow({
      where: { pratoId: { not: pratoId } },
    });
    const res = await salvar([{ ...tamanho, id: outro.id }], 422);
    expect(res.body).toEqual({ mensagem: 'Opção inválida' });
  });

  it('garçom não acessa (403)', async () => {
    const ana = await loginComo(t.app, 'ana@demo.com');
    await http()
      .put(`${C}/${pratoId}/opcoes`)
      .set('Cookie', ana)
      .send([])
      .expect(403);
  });
});
