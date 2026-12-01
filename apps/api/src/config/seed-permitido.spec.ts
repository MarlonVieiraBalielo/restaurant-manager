import { seedPermitido } from './seed-permitido';

describe('seedPermitido', () => {
  it('fora de produção pode', () => {
    expect(seedPermitido({})).toBe(true);
    expect(seedPermitido({ NODE_ENV: 'development' })).toBe(true);
  });

  it('em produção não pode sem a confirmação explícita', () => {
    expect(seedPermitido({ NODE_ENV: 'production' })).toBe(false);
    expect(
      seedPermitido({
        NODE_ENV: 'production',
        SEED_DEMO_EM_PRODUCAO: 'talvez',
      }),
    ).toBe(false);
  });

  it('em produção pode só com SEED_DEMO_EM_PRODUCAO=sim', () => {
    expect(
      seedPermitido({ NODE_ENV: 'production', SEED_DEMO_EM_PRODUCAO: 'sim' }),
    ).toBe(true);
  });
});
