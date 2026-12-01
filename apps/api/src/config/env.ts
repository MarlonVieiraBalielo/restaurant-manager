import { z } from 'zod';

// Variável opcional: vazia no .env (ex.: copiada do .env.example) = ausente.
const opcional = z.preprocess(
  (v) => (v === '' ? undefined : v),
  z.string().min(1).optional(),
);

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  PORT: z.coerce.number().int().positive().default(3000),
  JWT_SEGREDO: z.string().min(32),
  // Intervalo da verificação de chamados sem resposta; 0 desliga (testes).
  CHAMADOS_VERIFICAR_MS: z.coerce.number().int().min(0).default(5000),
  CENTRAL_VERIFICAR_MS: z.coerce.number().int().min(0).default(30000),
  // Web Push (gerar com `pnpm vapid`). Sem as três, o push fica desligado.
  VAPID_PUBLICA: opcional,
  VAPID_PRIVADA: opcional,
  VAPID_CONTATO: opcional,
  // Cookies só por HTTPS. Sem valor: true quando NODE_ENV=production.
  COOKIE_SEGURO: z.preprocess(
    (v) => (v === '' || v === undefined ? undefined : v === 'true'),
    z.boolean().optional(),
  ),
  // Tentativas por minuto por IP; 0 desliga (testes e2e).
  LIMITE_LOGIN_POR_MIN: z.coerce.number().int().min(0).default(10),
  LIMITE_PUBLICO_POR_MIN: z.coerce.number().int().min(0).default(120),
  // Pasta dos arquivos enviados (logo, fotos). Em produção: volume Docker.
  ARQUIVOS_DIR: z.string().min(1).default('./arquivos'),
});

export type Env = Omit<z.infer<typeof envSchema>, 'COOKIE_SEGURO'> & {
  COOKIE_SEGURO: boolean;
};

export function validarEnv(raw: Record<string, unknown>): Env {
  const resultado = envSchema.safeParse(raw);
  if (!resultado.success) {
    const variaveis = resultado.error.issues
      .map((issue) => issue.path.join('.'))
      .join(', ');
    throw new Error(`Variáveis de ambiente inválidas: ${variaveis}`);
  }
  return {
    ...resultado.data,
    COOKIE_SEGURO:
      resultado.data.COOKIE_SEGURO ?? raw.NODE_ENV === 'production',
  };
}
