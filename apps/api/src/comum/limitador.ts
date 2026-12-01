/**
 * Janela fixa em memória: no máximo `maximo` chamadas por chave a cada
 * `janelaMs`. Basta para uma instância da API (o deploy roda uma só).
 * `maximo` 0 desliga (testes e2e).
 */
export class Limitador {
  private readonly contas = new Map<string, { inicio: number; usos: number }>();
  private ultimaLimpeza = 0;

  constructor(
    private readonly maximo: number,
    private readonly janelaMs: number,
    private readonly agora: () => number = Date.now,
  ) {}

  permitir(chave: string): boolean {
    if (this.maximo <= 0) return true;
    const agora = this.agora();
    this.limpar(agora);
    const conta = this.contas.get(chave);
    if (!conta || agora - conta.inicio > this.janelaMs) {
      this.contas.set(chave, { inicio: agora, usos: 1 });
      return true;
    }
    conta.usos += 1;
    return conta.usos <= this.maximo;
  }

  segundosParaLiberar(chave: string): number {
    const conta = this.contas.get(chave);
    if (!conta) return 0;
    const restante = conta.inicio + this.janelaMs - this.agora();
    return Math.max(0, Math.ceil(restante / 1000));
  }

  /** Tira as janelas vencidas de vez em quando (não deixa o mapa crescer). */
  private limpar(agora: number): void {
    if (agora - this.ultimaLimpeza < this.janelaMs) return;
    this.ultimaLimpeza = agora;
    for (const [chave, conta] of this.contas) {
      if (agora - conta.inicio > this.janelaMs) this.contas.delete(chave);
    }
  }
}
