/**
 * RB-008: destino da mensagem na `integration_outbox`.
 *
 * `endpoint` pode ser uma URL ou `env:NOME`, resolvido aqui a partir de um
 * secret da edge (ex.: `env:FINANCE_INBOX_URL` do `pagamento.solicitado`).
 * Assim o banco nunca guarda a URL de outro sistema e a mensagem nasce antes
 * de o destino existir: sem o secret ela fica na fila, sem gastar tentativa,
 * e sai sozinha quando o secret for configurado.
 */
import { cabecalhosAssinados, lerSegredos } from "../_shared/promo-tarefas/assinatura.ts";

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

/**
 * RB-008: destinos da malha Promo so recebem evento assinado no formato do kit
 * promo-tarefas (RB-004): `x-webhook-signature: sha256=<HMAC de "${x-timestamp}.${corpo}">`.
 * O recebedor do Finance (`eventos-inbox`) recusa com 401 o que chega sem assinatura.
 * O valor do segredo fica so no secret da edge; aqui so o nome.
 */
export const SEGREDO_ASSINATURA_POR_TARGET: Readonly<Record<string, string>> = {
  finance: "PROMO_EVENTOS_WEBHOOK_SECRET_FINANCE",
  // compra.emitida (20261213180000). Mesmo segredo cadastrado no `eventos-inbox` do Estoki.
  estoki: "PROMO_EVENTOS_ESTOKI",
};

export type Envio =
  | { url: string; headers: Record<string, string>; body: string }
  | { aguardar: string };

export interface LinhaOutbox {
  target: string;
  endpoint: string;
  payload: unknown;
  headers: Record<string, string> | null;
}

// Cabecalhos que a assinatura do kit define; os da linha nao podem sobrescrever.
const DO_KIT = new Set(["content-type", "x-timestamp", "x-webhook-signature"]);

/**
 * Monta o POST de uma linha da outbox. Destino da malha sem o segredo de
 * assinatura fica aguardando (como destino sem URL): nada e enviado e
 * nenhuma tentativa e gasta.
 */
export async function prepararEnvio(
  linha: LinhaOutbox,
  lerEnv: (nome: string) => string | undefined,
  agoraMs: number = Date.now(),
): Promise<Envio> {
  const destino = resolverDestino(linha.endpoint, lerEnv);
  if ("aguardar" in destino) return destino;
  const body = JSON.stringify(linha.payload);
  const nomeSegredo = SEGREDO_ASSINATURA_POR_TARGET[linha.target];
  if (!nomeSegredo) {
    return { url: destino.url, headers: { "Content-Type": "application/json", ...(linha.headers ?? {}) }, body };
  }
  const [segredo] = lerSegredos(lerEnv(nomeSegredo));
  if (!segredo) return { aguardar: `sem_segredo:${nomeSegredo}` };
  const daLinha = Object.fromEntries(
    Object.entries(linha.headers ?? {}).filter(([k]) => !DO_KIT.has(k.toLowerCase())),
  );
  return { url: destino.url, headers: { ...daLinha, ...(await cabecalhosAssinados(segredo, body, agoraMs)) }, body };
}
