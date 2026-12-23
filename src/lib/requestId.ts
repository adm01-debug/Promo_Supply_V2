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
  // `crypto.randomUUID` so existe em contexto seguro (https ou localhost); sem
  // fallback o client inteiro quebraria ao montar em http://. `getRandomValues`
  // nao tem essa restricao. Nada de `Math.random` aqui: o id entra em cabecalho
  // e em log, e o CodeQL (js/insecure-randomness) trata isso como contexto de
  // seguranca — alem de ser aleatoriedade pior de graca.
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Sem Web Crypto nenhum: id so por tempo. Nao e segredo — e chave de busca em
  // log — entao basta nao colidir dentro da propria aba.
  return `t${Date.now().toString(36)}`;
};

const SESSION_ID = novoId();
let contador = 0;

/** Id da sessao (aba) do browser. Estavel enquanto a pagina nao for recarregada. */
export const getSessionId = (): string => SESSION_ID;

/** Id unico por requisicao, prefixado pelo id da sessao. */
export const nextRequestId = (): string => `${SESSION_ID}-${(++contador).toString(36)}`;
