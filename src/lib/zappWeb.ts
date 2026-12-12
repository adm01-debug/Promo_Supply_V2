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
 * Endereco do Zapp em producao, conferido respondendo 200 com `<title>ZAPP WEB</title>`.
 * `VITE_ZAPP_URL` sobrepoe (ambiente de homologacao ou dominio proprio).
 */
const ZAPP_URL_PADRAO = "https://zapp-web-v2.vercel.app";

export const zappBaseUrl = (): string => {
  const configurado = String(import.meta.env?.VITE_ZAPP_URL ?? "").trim();
  return (configurado || ZAPP_URL_PADRAO).replace(/\/+$/, "");
};

/**
 * URL que abre no Zapp a conversa do telefone informado, ou `null` quando o
 * numero nao e um telefone brasileiro completo (quem chama mantem o botao
 * desabilitado nesse caso).
 *
 * `ref` identifica a origem no Supply (id do fornecedor, numero da ordem) e o
 * Zapp registra em log; a atribuicao do atendimento a essa origem depende do
 * evento `conversa.aberta` do kit de eventos, que ainda nao existe.
 */
export const buildZappConversaUrl = (
  telefone: string | null | undefined,
  opcoes: { ref?: string | null } = {},
): string | null => {
  const numero = normalizarTelefone(telefone);
  if (!numero) return null;
  const params = new URLSearchParams({ view: "inbox", telefone: numero, origem: "supply" });
  if (opcoes.ref) params.set("ref", opcoes.ref);
  return `${zappBaseUrl()}/?${params.toString()}`;
};
