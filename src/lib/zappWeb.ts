/**
 * Links para o Zapp Web V2, o sistema de atendimento do ecossistema.
 *
 * O botao de WhatsApp apontava para `https://wa.me/...`, que abre o WhatsApp
 * pessoal de quem clica: a conversa com o fornecedor fica no celular de um
 * comprador, a equipe nao ve o historico e o atendimento nao entra em nenhuma
 * fila. Apontando para o Zapp, a conversa acontece no numero da empresa e fica
 * registrada.
 *
 * O Zapp resolve o telefone para o contato na rota
 * `?view=inbox&telefone=<numero>` (Zapp_Web_V2, src/hooks/system/useDeepLinkTelefone.ts).
 */

import { normalizarTelefone } from "@/lib/negotiationOutreach";

/**
 * Endereco do Zapp em producao. `zapp-web-v2.vercel.app` responde 503
 * DEPLOYMENT_PAUSED: o dominio vivo e `app.zappweb.app.br`, que serve o
 * receptor do deep link (`assets/Index-*.js`, com `get("telefone")`).
 * `VITE_ZAPP_URL` sobrepoe (ambiente de homologacao ou dominio proprio).
 */
const ZAPP_URL_PADRAO = "https://app.zappweb.app.br";

export const zappBaseUrl = (): string => {
  const configurado = String(import.meta.env?.VITE_ZAPP_URL ?? "").trim();
  return (configurado || ZAPP_URL_PADRAO).replace(/\/+$/, "");
};

/**
 * Limite do rascunho aceito pelo Zapp na rota de entrada
 * (Zapp_Web_V2, src/lib/deepLinkContato.ts: `TEXTO_MAX`). Acima disso o Zapp
 * descarta o texto e abre a conversa vazia, entao cortamos aqui.
 */
const TEXTO_MAX = 2000;

/**
 * URL que abre no Zapp a conversa do telefone informado, ou `null` quando o
 * numero nao e um telefone brasileiro completo (quem chama mantem o botao
 * desabilitado nesse caso).
 *
 * `ref` identifica a origem no Supply (id do fornecedor, numero da ordem) e o
 * Zapp registra em log; a atribuicao do atendimento a essa origem depende do
 * evento `conversa.aberta` do kit de eventos, que ainda nao existe.
 *
 * `texto` entra no campo de mensagem da conversa como rascunho: o Zapp nao
 * envia nada sozinho, quem atende revisa e manda.
 */
export const buildZappConversaUrl = (
  telefone: string | null | undefined,
  opcoes: { ref?: string | null; texto?: string | null } = {},
): string | null => {
  const numero = normalizarTelefone(telefone);
  if (!numero) return null;
  const params = new URLSearchParams({ view: "inbox", telefone: numero, origem: "supply" });
  if (opcoes.ref) params.set("ref", opcoes.ref);
  const texto = (opcoes.texto ?? "").trim();
  if (texto) params.set("texto", texto.slice(0, TEXTO_MAX));
  return `${zappBaseUrl()}/?${params.toString()}`;
};
