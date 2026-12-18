export type StatusSaudeConexao = 'healthy' | 'degraded' | 'down' | 'checking';

export interface SaudeConexao {
  name: string;
  status: StatusSaudeConexao;
}

interface ConexaoParaSaude {
  erp_type: string;
  is_active: boolean;
  last_sync_at: string | null;
}

/** Acima disso a conexão ativa é considerada atrasada. */
export const HORAS_ATE_DEGRADAR = 24;

// Mesmo rótulo da coluna "ERP / Sistema" da tabela.
const rotulo = (conn: ConexaoParaSaude, status: StatusSaudeConexao): SaudeConexao => ({
  name: conn.erp_type.replace('_', ' ').toUpperCase(),
  status,
});

/**
 * Traduz o estado persistido da conexão em saúde exibível.
 *
 * - desligada -> `down` (não é falha, mas também não está sincronizando)
 * - ligada e nunca sincronizada -> `degraded` (configurada, mas nunca provou funcionar)
 * - ligada e última sync acima do limite -> `degraded`
 * - demais -> `healthy`
 */
export function saudeDasConexoes(
  connections: ConexaoParaSaude[] | undefined | null,
  agora: number = Date.now(),
): SaudeConexao[] {
  return (connections ?? []).map((conn) => {
    if (!conn.is_active) return rotulo(conn, 'down');
    if (!conn.last_sync_at) return rotulo(conn, 'degraded');
    const horas = (agora - new Date(conn.last_sync_at).getTime()) / 3_600_000;
    return rotulo(conn, horas > HORAS_ATE_DEGRADAR ? 'degraded' : 'healthy');
  });
}