/**
 * Correlacao de log entre front e edge.
 *
 * O front manda `x-request-id` em toda chamada do client Supabase
 * (src/lib/requestId.ts + src/integrations/supabase/client.ts). Aqui a edge le
 * esse id quando ele vem, gera um quando nao vem, e devolve o id usado na
 * resposta — assim o erro que o usuario ve na tela tem como ser ligado ao log
 * da edge e a linha de `telemetry_logs`.
 *
 * O header ja esta no `Access-Control-Allow-Headers` de
 * `_shared/security.ts` (BASE_CORS_HEADERS), entao nada muda no CORS: o
 * preflight do browser ja aceitava `x-request-id` antes desta mudanca.
 */

export const REQUEST_ID_HEADER = "x-request-id";

/** Limite de tamanho do id vindo de fora, para nao inflar linha de log. */
const MAX_REQUEST_ID_LEN = 200;

/**
 * So aceita o que serve como chave de busca em log: letras, digitos, `-`, `_`,
 * `.` e `:`. Um id de fora entra em `telemetry_logs` e no console da edge;
 * sem essa trava um valor com `\n` quebraria uma linha de log em duas (log
 * forging) e um valor com aspas sujaria o JSON da linha.
 */
const ID_ACEITAVEL = /^[A-Za-z0-9._:-]+$/;

/**
 * Id da requisicao: o do header quando ele e aceitavel, senao um novo UUID.
 */
export function resolveRequestId(req: Request): string {
  const bruto = req.headers.get(REQUEST_ID_HEADER)?.trim() ?? "";
  if (bruto && bruto.length <= MAX_REQUEST_ID_LEN && ID_ACEITAVEL.test(bruto)) {
    return bruto;
  }
  return crypto.randomUUID();
}

/** Header de eco para a resposta: `{ "x-request-id": <id> }`. */
export function requestIdHeaders(requestId: string): Record<string, string> {
  return { [REQUEST_ID_HEADER]: requestId };
}
