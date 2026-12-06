/**
 * Varredura do inventario de funcoes SECURITY DEFINER.
 *
 * public.scan_security_definer_drift() compara o schema com
 * public.security_definer_baseline, grava a execucao em health_scan_runs e, se
 * houver divergencia, abre um alerta em system_alerts com as assinaturas. A
 * funcao nao tem EXECUTE para authenticated (medido em 06/12/2026), por isso o
 * navegador nao a chama: quem chama e' esta edge, com service_role, atras de
 * requireAdmin.
 *
 * Este modulo tem so a parte pura -- interpretar o retorno da RPC e o alerta
 * recem-criado -- para poder ser testado sem banco.
 */

export interface RetornoDrift {
  added?: number | string | null;
  removed?: number | string | null;
}

export interface AlertaDrift {
  id?: string | null;
  created_at?: string | null;
  severity?: string | null;
  metadata?: { added?: unknown; removed?: unknown } | null;
}

export interface ResultadoDrift {
  scan: "security_definer";
  ran_at: string;
  /** Funcoes aprovadas no baseline. */
  approved: number;
  /** SECURITY DEFINER que existem no schema e nao estao no baseline. */
  added: number;
  /** Entradas do baseline cuja funcao nao existe mais. */
  removed: number;
  added_list: string[];
  removed_list: string[];
  /** Alerta aberto por ESTA execucao; null quando nao houve divergencia. */
  alert_id: string | null;
  alert_severity: string | null;
}

export function inteiro(valor: number | string | null | undefined): number {
  if (typeof valor === "number") return Number.isFinite(valor) ? Math.trunc(valor) : 0;
  if (typeof valor === "string") {
    const n = Number(valor);
    return Number.isFinite(n) ? Math.trunc(n) : 0;
  }
  return 0;
}

/** Aceita so array de string: metadata e' jsonb e pode vir com qualquer forma. */
export function listaDeAssinaturas(valor: unknown): string[] {
  if (!Array.isArray(valor)) return [];
  return valor.filter((v): v is string => typeof v === "string" && v.length > 0);
}

/**
 * Monta a resposta da varredura.
 *
 * O alerta so entra no resultado se for desta execucao (`inicio` e' o instante
 * imediatamente anterior a chamada da RPC): sem esse corte, um alerta antigo
 * seria devolvido como se a varredura de agora tivesse achado divergencia.
 */
export function montarResultadoDrift(args: {
  retorno: RetornoDrift | null;
  alerta: AlertaDrift | null;
  aprovadas: number | null;
  inicio: string;
  agora: string;
}): ResultadoDrift {
  const added = inteiro(args.retorno?.added);
  const removed = inteiro(args.retorno?.removed);
  const alerta = args.alerta;
  const doRun =
    alerta != null &&
    typeof alerta.created_at === "string" &&
    Date.parse(alerta.created_at) >= Date.parse(args.inicio);

  return {
    scan: "security_definer",
    ran_at: args.agora,
    approved: inteiro(args.aprovadas),
    added,
    removed,
    added_list: doRun ? listaDeAssinaturas(alerta?.metadata?.added) : [],
    removed_list: doRun ? listaDeAssinaturas(alerta?.metadata?.removed) : [],
    alert_id: doRun ? (alerta?.id ?? null) : null,
    alert_severity: doRun ? (alerta?.severity ?? null) : null,
  };
}
