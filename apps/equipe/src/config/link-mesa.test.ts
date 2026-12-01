import { describe, expect, it } from 'vitest'
import { urlCardapio, urlMidia } from './link-mesa'

const loc = (protocol: string, hostname: string, port = '') => ({ protocol, hostname, port })

describe('urlCardapio', () => {
  it('dev: 5174 → 5173 no mesmo host', () => {
    expect(urlCardapio(loc('http:', '192.168.1.9', '5174'), undefined)).toBe('http://192.168.1.9:5173')
  })

  it('Tailscale HTTPS: 8443 → porta padrão', () => {
    expect(urlCardapio(loc('https:', 'pc.tail.ts.net', '8443'), undefined)).toBe('https://pc.tail.ts.net')
  })

  it('produção: cardapio-gerente.dominio → cardapio.dominio', () => {
    expect(urlCardapio(loc('https:', 'cardapio-gerente.devyank.com.br'), undefined)).toBe(
      'https://cardapio.devyank.com.br',
    )
  })

  it('VITE_CARDAPIO_URL vence', () => {
    expect(urlCardapio(loc('https:', 'x'), 'https://menu.casa.com/')).toBe('https://menu.casa.com')
  })

  it('urlMidia: /arquivos fica; /demo vai para o cardápio; null some', () => {
    expect(urlMidia('/arquivos/pratos/x.webp')).toBe('/arquivos/pratos/x.webp')
    expect(urlMidia('/demo/videos/x.jpg')).toBe(`${urlCardapio(window.location)}/demo/videos/x.jpg`)
    expect(urlMidia(null)).toBeUndefined()
  })
})
