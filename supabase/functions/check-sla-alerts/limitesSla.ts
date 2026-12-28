/**
 * Limites de SLA por empresa (`sla_config`, gravada pela tela de Configuracoes de SLA).
 */
// deno-lint-ignore no-explicit-any
type Db = any;

export interface LimitesSla {
  atencao: number;
  critico: number;
}

export interface LinhaSlaConfig {
  tenant_id: string;
  warning_days: number;
  critical_days: number;
}

/** Empresa sem configuracao: atencao com 2 dias e critico so no vencimento ou depois. */
export const LIMITES_PADRAO: LimitesSla = { atencao: 2, critico: 0 };

export interface LimitesPorEmpresa {
  de(tenantId: string | null | undefined): LimitesSla;
  /** Maiores janelas entre as empresas: servem para o filtro unico no banco. */
  maiorAtencao: number;
  maiorCritico: number;
}

export function limitesPorEmpresa(linhas: LinhaSlaConfig[]): LimitesPorEmpresa {
  const porEmpresa = new Map<string, LimitesSla>(
    linhas.map((l) => [l.tenant_id, { atencao: l.warning_days, critico: l.critical_days }]),
  );
  const todos = [LIMITES_PADRAO, ...porEmpresa.values()];
  return {
    de: (tenantId) => porEmpresa.get(tenantId ?? "") ?? LIMITES_PADRAO,
    maiorAtencao: Math.max(...todos.map((l) => l.atencao)),
    maiorCritico: Math.max(...todos.map((l) => l.critico)),
  };
}

/** Falha de leitura nao derruba o cron: registra e usa o padrao. */
export async function carregarLimitesSla(
  supabase: Db,
  logger: { error(message: string, context?: Record<string, unknown>): void },
): Promise<LimitesPorEmpresa> {
  const { data, error } = await supabase
    .from("sla_config")
    .select("tenant_id, warning_days, critical_days");
  if (error) logger.error("Configuracao de SLA ilegivel: usando o prazo padrao", { error });
  return limitesPorEmpresa((data ?? []) as LinhaSlaConfig[]);
}

/** `agora` + N dias no formato de `pedidos.data_previsao` (AAAA-MM-DD, UTC). */
export function somarDias(agora: Date, dias: number): string {
  return new Date(agora.getTime() + dias * 86_400_000).toISOString().slice(0, 10);
}

/** Em que faixa a previsao cai para a empresa do pedido; `null` = fora das janelas. */
export function faixaDoPrazo(
  dataPrevisao: string,
  agora: Date,
  limites: LimitesSla,
): "critico" | "atencao" | null {
  const dia = dataPrevisao.slice(0, 10);
  if (dia <= somarDias(agora, limites.critico)) return "critico";
  if (dia <= somarDias(agora, limites.atencao)) return "atencao";
  return null;
}
