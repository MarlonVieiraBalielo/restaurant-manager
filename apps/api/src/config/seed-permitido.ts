/**
 * O seed da demo cria logins com a senha pública `demo1234` e APAGA o
 * restaurante "demo" antes de recriar. Em produção só roda com
 * SEED_DEMO_EM_PRODUCAO=sim (de propósito, uma vez, em banco vazio).
 */
export function seedPermitido(
  env: Record<string, string | undefined>,
): boolean {
  if (env.NODE_ENV !== 'production') return true;
  return env.SEED_DEMO_EM_PRODUCAO === 'sim';
}
