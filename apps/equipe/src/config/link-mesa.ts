type Local = { protocol: string; hostname: string; port: string }

/**
 * Endereço do cardápio do cliente a partir de onde o app da equipe está aberto
 * (o inverso de `urlEquipe` do cliente): dev 5174 → 5173; Tailscale 8443 →
 * porta padrão; produção `cardapio-<papel>.` → `cardapio.`.
 * `VITE_CARDAPIO_URL` sobrepõe.
 */
export function urlCardapio(
  loc: Local,
  sobrepor: string | undefined = import.meta.env.VITE_CARDAPIO_URL as string | undefined,
): string {
  if (sobrepor) return sobrepor.replace(/\/+$/, '')
  const host = loc.hostname.replace(/^cardapio-(equipe|cozinha|garcom|gerente)\./, 'cardapio.')
  if (loc.port === '5174') return `${loc.protocol}//${host}:5173`
  return `${loc.protocol}//${host}`
}

/**
 * Endereço de uma mídia do cardápio. `/arquivos/…` (enviados pelo dono) é
 * servido nos dois apps; os vídeos de demonstração (`/demo/…`) só existem no
 * app do cliente, então apontam para ele.
 */
export function urlMidia(url: string | null): string | undefined {
  if (!url) return undefined
  if (url.startsWith('/') && !url.startsWith('/arquivos/')) return `${urlCardapio(window.location)}${url}`
  return url
}

/** Link público da mesa (o que vai no QR). */
export function linkDaMesa(token: string): string {
  return `${urlCardapio(window.location)}/m/${encodeURIComponent(token)}`
}
