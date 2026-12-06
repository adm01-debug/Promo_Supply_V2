/**
 * RB-008: destino da mensagem na `integration_outbox`.
 *
 * `endpoint` pode ser uma URL ou `env:NOME`, resolvido aqui a partir de um
 * secret da edge (ex.: `env:FINANCE_INBOX_URL` do `pagamento.solicitado`).
 * Assim o banco nunca guarda a URL de outro sistema e a mensagem nasce antes
 * de o destino existir: sem o secret ela fica na fila, sem gastar tentativa,
 * e sai sozinha quando o secret for configurado.
 */
export type Destino =
  | { url: string }
  | { aguardar: string };

const PREFIXO_ENV = "env:";
// So secret de destino (`*_URL`): `env:SUPABASE_SERVICE_ROLE_KEY` nunca e lido.
const NOME_VALIDO = /^[A-Z][A-Z0-9_]*_URL$/;

export function resolverDestino(
  endpoint: string,
  lerEnv: (nome: string) => string | undefined,
): Destino {
  if (!endpoint.startsWith(PREFIXO_ENV)) return { url: endpoint };
  const nome = endpoint.slice(PREFIXO_ENV.length);
  if (!NOME_VALIDO.test(nome)) return { aguardar: `destino_invalido:${nome}` };
  const url = (lerEnv(nome) ?? "").trim();
  if (!url) return { aguardar: `destino_nao_configurado:${nome}` };
  // O valor nunca vai para last_error: se nao for https, so o nome aparece.
  if (!url.startsWith("https://")) return { aguardar: `destino_sem_https:${nome}` };
  return { url };
}

/** Quanto a mensagem espera quando o destino ainda nao existe. */
export const ESPERA_DESTINO_MS = 60 * 60 * 1000;
