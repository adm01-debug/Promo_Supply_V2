/**
 * Regras puras do painel de eventos de integracao recebidos (`webhook_events`).
 *
 * Medido em producao em 06/12/2026: 289 linhas (17/11 a 26/11), sendo 285
 * `receive-os-sync` em `processed` e 3 em `failed` com `error_message` -- duas
 * de `punchout` e uma de `punchout-setup`. A tabela tem policy de leitura so
 * para admin (`Admins can view webhook events`) e nenhuma tela do sistema a
 * lia: ninguem via que o punchout tinha falhado.
 */

export interface WebhookEventRow {
  id: string;
  source: string | null;
  status: string | null;
  error_message: string | null;
  idempotency_key: string | null;
  created_at: string;
}

/** `fiscal-orchestrator:<uuid>` identifica a entidade no proprio source. */
export function fonteBase(source: string | null | undefined): string {
  if (!source) return 'desconhecida';
  const corte = source.indexOf(':');
  return corte > 0 ? source.slice(0, corte) : source;
}

export type SeveridadeEvento = 'falha' | 'pendente' | 'ok';

export function severidadeEvento(status: string | null | undefined): SeveridadeEvento {
  const s = (status ?? '').toLowerCase();
  if (s === 'failed' || s === 'error' || s === 'dead') return 'falha';
  if (s === 'processed' || s === 'ok' || s === 'success') return 'ok';
  return 'pendente';
}

export interface ResumoFonte {
  fonte: string;
  total: number;
  falhas: number;
  pendentes: number;
  ultimo: string | null;
  /** Mensagem da falha mais recente, para a linha dizer o que quebrou. */
  ultimoErro: string | null;
}

export function resumoPorFonte(eventos: WebhookEventRow[]): ResumoFonte[] {
  const mapa = new Map<string, ResumoFonte>();
  for (const e of eventos) {
    const fonte = fonteBase(e.source);
    const atual = mapa.get(fonte) ?? { fonte, total: 0, falhas: 0, pendentes: 0, ultimo: null, ultimoErro: null };
    atual.total += 1;
    const sev = severidadeEvento(e.status);
    if (sev === 'falha') atual.falhas += 1;
    if (sev === 'pendente') atual.pendentes += 1;
    if (!atual.ultimo || e.created_at > atual.ultimo) atual.ultimo = e.created_at;
    if (sev === 'falha' && e.error_message) {
      atual.ultimoErro = atual.ultimoErro === null ? e.error_message : atual.ultimoErro;
    }
    mapa.set(fonte, atual);
  }
  // Fonte com falha primeiro; depois a mais movimentada.
  return [...mapa.values()].sort((a, b) => (b.falhas - a.falhas) || (b.total - a.total));
}

export type FiltroEvento = 'todos' | 'falha' | 'pendente';

export function filtrarEventos(eventos: WebhookEventRow[], filtro: FiltroEvento): WebhookEventRow[] {
  if (filtro === 'todos') return eventos;
  return eventos.filter((e) => severidadeEvento(e.status) === filtro);
}
