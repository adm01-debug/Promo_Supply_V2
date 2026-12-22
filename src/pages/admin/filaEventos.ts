/**
 * Regras puras do painel da fila de eventos de integração.
 *
 * Duas filas convivem em produção:
 *   * o barramento do kit (`outbox` -> `outbox_entregas` por destino), consumido pelo cron
 *     `eventos-despachante-1min`. As tabelas têm RLS sem policy (só service_role), então a
 *     tela lê pelas RPCs `admin_fila_eventos_saude` / `admin_fila_eventos_travadas`;
 *   * a `integration_outbox` legada, consumida pelo `process-outbox`, que já tem policy de
 *     leitura para admin.
 *
 * Quem julga atraso de rotina é o `cron_watchdog()`; esta tela julga a FILA: entrega morta
 * é entrega que ninguém vai tentar de novo sem alguém mandar.
 */

export interface FilaSaudeRow {
  destino: string;
  ativo: boolean | null;
  pendentes: number | string | null;
  com_erro: number | string | null;
  mortos: number | string | null;
  sem_destino: number | string | null;
  idade_minutos: number | string | null;
}

export interface FilaTravadaRow {
  evento_id: string;
  tipo: string | null;
  origem: string | null;
  destino: string;
  status: string | null;
  tentativas: number | string | null;
  proxima_tentativa_em: string | null;
  ultimo_erro: string | null;
  ocorrido_em: string | null;
}

export interface OutboxLegadaRow {
  id: string;
  target: string | null;
  endpoint: string | null;
  status: string | null;
  retries: number | string | null;
  next_attempt_at: string | null;
  last_error: string | null;
  created_at: string | null;
}

export type EstadoDestino = 'ok' | 'atencao' | 'alerta';

/** Minutos que uma entrega pode ficar esperando antes de a tela chamar de atraso. */
export const ATRASO_MINUTOS = 15;

export function numero(valor: number | string | null | undefined): number {
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : 0;
  if (typeof valor === 'string') {
    const n = Number(valor);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

export function estadoDoDestino(row: FilaSaudeRow): EstadoDestino {
  if (numero(row.mortos) > 0) return 'alerta';
  if (row.ativo === false && numero(row.pendentes) > 0) return 'alerta';
  if (numero(row.com_erro) > 0) return 'atencao';
  if (numero(row.pendentes) > 0 && numero(row.idade_minutos) > ATRASO_MINUTOS) return 'atencao';
  return 'ok';
}

export interface ResumoFila {
  destinos: number;
  pendentes: number;
  comErro: number;
  mortos: number;
  semDestino: number;
  idadeMaxima: number;
  estados: Record<EstadoDestino, number>;
  /** Destino com a entrega mais antiga parada, quando há alguma. */
  maisAntigo: string | null;
}

export function resumoFila(linhas: FilaSaudeRow[]): ResumoFila {
  const resumo: ResumoFila = {
    destinos: linhas.length,
    pendentes: 0,
    comErro: 0,
    mortos: 0,
    semDestino: 0,
    idadeMaxima: 0,
    estados: { ok: 0, atencao: 0, alerta: 0 },
    maisAntigo: null,
  };
  for (const row of linhas) {
    resumo.pendentes += numero(row.pendentes);
    resumo.comErro += numero(row.com_erro);
    resumo.mortos += numero(row.mortos);
    // `sem_destino` é um total da fila inteira, repetido em cada linha da view: o maior vale.
    resumo.semDestino = Math.max(resumo.semDestino, numero(row.sem_destino));
    const idade = numero(row.idade_minutos);
    if (idade > resumo.idadeMaxima) {
      resumo.idadeMaxima = idade;
      resumo.maisAntigo = row.destino;
    }
    resumo.estados[estadoDoDestino(row)] += 1;
  }
  return resumo;
}

export interface ResumoLegado {
  total: number;
  pendentes: number;
  retentando: number;
  entregues: number;
  mortos: number;
}

export function resumoLegado(linhas: OutboxLegadaRow[]): ResumoLegado {
  const resumo: ResumoLegado = { total: linhas.length, pendentes: 0, retentando: 0, entregues: 0, mortos: 0 };
  for (const row of linhas) {
    if (row.status === 'pending') resumo.pendentes += 1;
    else if (row.status === 'retrying') resumo.retentando += 1;
    else if (row.status === 'delivered') resumo.entregues += 1;
    else if (row.status === 'dead') resumo.mortos += 1;
  }
  return resumo;
}

/** Só evento que o worker não vai tentar de novo sozinho pede botão de reenfileirar. */
export function podeReenfileirarLegado(row: OutboxLegadaRow): boolean {
  return row.status === 'dead';
}

export function podeReenfileirarEntrega(row: FilaTravadaRow): boolean {
  return row.status !== 'entregue';
}

export function idadeCurta(minutos: number | null): string {
  if (minutos == null || !Number.isFinite(minutos) || minutos <= 0) return '—';
  if (minutos < 60) return `${Math.round(minutos)} min`;
  const horas = minutos / 60;
  if (horas < 48) return `${Math.round(horas)} h`;
  return `${Math.round(horas / 24)} d`;
}
