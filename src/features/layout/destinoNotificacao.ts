/**
 * Decide para onde o botão de link de uma notificação deve levar.
 *
 * QA-032/033: o `action_url` das notificações era passado direto para
 * `openExternalUrl`, que faz `new URL(raw)` e portanto **estoura para caminho
 * relativo** — o `catch` engolia o erro e o botão não fazia nada. Medido em
 * produção em 2026-12-01: de 174 notificações, 149 têm `action_url` e **todas as
 * 149 são relativas** (`/aprovacoes`, `/pedidos/...`), nenhuma absoluta. Ou
 * seja: 100% dos links de notificação do sistema estavam mortos, sem aviso.
 *
 * O caminho oposto também estava aberto: qualquer `https://` passava. Quem
 * conseguisse gravar uma notificação (edge, trigger, integração) mandava o
 * usuário para fora. Como não existe nenhum link absoluto legítimo hoje, host
 * diferente do próprio app passa a ser bloqueado — é o que o plano pede.
 */

export type DestinoNotificacao =
  | { tipo: "interno"; path: string }
  | { tipo: "externo"; url: string }
  | { tipo: "bloqueado"; motivo: string };

/**
 * Agrupa `action_url` repetidos (medido em 2026-12-05: 253 notificações para 9
 * destinos distintos — 91 em `/aprovacoes`, 90 em 6 pedidos) num filtro de `in`
 * do PostgREST. Sem isso a URL de detalhe do pedido passaria de ~900 caracteres
 * com poucas dezenas de notificações.
 *
 * Devolve `null` quando há mais de `limite` ids distintos: nesse caso o recorte
 * no banco não compensa e o chamador cai no recorte em memória.
 */
export function idsDoMesmoCaminho(
  urls: Array<string | null | undefined>,
  pathname: string,
  { limite = 25, hostDoApp = "" }: { limite?: number; hostDoApp?: string } = {},
): string[] | null {
  const ids = new Set<string>();
  for (const raw of urls) {
    if (!raw) continue;
    const destino = resolverDestinoNotificacao(raw, hostDoApp);
    if (!destino || destino.tipo !== "interno") continue;
    let url: URL;
    try {
      url = new URL(destino.path, "http://app.invalid");
    } catch {
      continue;
    }
    if (url.pathname !== pathname) continue;
    const id = url.searchParams.get("id");
    if (id) ids.add(id);
  }
  if (ids.size === 0 || ids.size > limite) return null;
  return [...ids];
}

/** Protocolos que nunca podem ser abertos a partir de um dado gravável. */
const PROTOCOLOS_OK = new Set(["http:", "https:"]);

/**
 * @param raw        valor de `notifications.action_url`
 * @param hostDoApp  `window.location.host` — link absoluto para o próprio host
 *                   vira navegação interna, em vez de abrir outra aba.
 */
export function resolverDestinoNotificacao(
  raw: string | null | undefined,
  hostDoApp: string,
): DestinoNotificacao | null {
  if (!raw) return null;
  const valor = raw.trim();
  if (valor === "") return null;

  // `//host/x` é URL relativa de protocolo: parece interna e não é.
  if (valor.startsWith("//")) {
    return { tipo: "bloqueado", motivo: "caminho começa com // (aponta para outro host)" };
  }

  if (valor.startsWith("/")) {
    // Caminho do próprio app: nunca passa por window.open.
    return { tipo: "interno", path: valor };
  }

  let url: URL;
  try {
    url = new URL(valor);
  } catch {
    return { tipo: "bloqueado", motivo: "não é caminho do app nem URL absoluta válida" };
  }

  if (!PROTOCOLOS_OK.has(url.protocol)) {
    return { tipo: "bloqueado", motivo: `protocolo ${url.protocol} não é permitido` };
  }

  // Link absoluto para o próprio app: navega por dentro, preservando a sessão.
  if (hostDoApp && url.host === hostDoApp) {
    return { tipo: "interno", path: `${url.pathname}${url.search}${url.hash}` };
  }

  return {
    tipo: "bloqueado",
    motivo: `host ${url.host} não é o host do aplicativo`,
  };
}
