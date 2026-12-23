/**
 * Correlacao de log entre front, edge e banco.
 *
 * O `logger` ja gerava um UUID por aba e o carimbava em `telemetry_logs.request_id`,
 * mas esse id nunca saia do browser: a chamada que causou o erro do usuario nao
 * aparecia em lugar nenhum do lado da edge. Aqui o mesmo id de sessao vira prefixo
 * de um id por requisicao (`<sessao>-<n>`), entao o log do front e o log da edge
 * apontam um para o outro e todas as chamadas de uma aba continuam agrupaveis.
 *
 * Nao duplica identificador: `logger.ts` passa a usar `getSessionId()` em vez de
 * gerar o proprio UUID.
 */

export const REQUEST_ID_HEADER = 'x-request-id';

const novoId = (): string => {
  // `crypto.randomUUID` nao existe em contexto inseguro (http:// fora de localhost)
  // nem em jsdom antigo; sem o fallback o client inteiro quebraria ao montar.
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
};

const SESSION_ID = novoId();
let contador = 0;

/** Id da sessao (aba) do browser. Estavel enquanto a pagina nao for recarregada. */
export const getSessionId = (): string => SESSION_ID;

/** Id unico por requisicao, prefixado pelo id da sessao. */
export const nextRequestId = (): string => `${SESSION_ID}-${(++contador).toString(36)}`;
