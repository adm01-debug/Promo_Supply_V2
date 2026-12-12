/**
 * Links para o Hello V3, a central de chamadas do ecossistema.
 *
 * O botao de ligar apontava para `tel:<numero>`, que entrega a ligacao ao
 * discador do aparelho de quem clica: a chamada sai de um celular pessoal, nao
 * entra em fila, ninguem grava e nada fica registrado no sistema. Apontando
 * para o Hello, a ligacao sai pela central, com gravacao e historico.
 *
 * O Hello recebe o telefone na rota
 * `/calls?tel=<numero>&origem=<sistema>&ref=<id>&nome=<nome>`
 * (Hello_V3, src/hooks/useDeepLinkTelefone.ts): ele preenche o softphone e
 * espera o clique em Ligar — nunca disca sozinho.
 */

import { normalizarTelefone } from "@/lib/negotiationOutreach";

/**
 * Endereco do Hello em producao, conferido respondendo 200 com
 * `<title>CallCenter Pro - Gestao Inteligente de Call Center</title>`.
 * `VITE_HELLO_URL` sobrepoe (ambiente de homologacao ou dominio proprio).
 */
const HELLO_URL_PADRAO = "https://hello-v3.vercel.app";

export const helloBaseUrl = (): string => {
  const configurado = String(import.meta.env?.VITE_HELLO_URL ?? "").trim();
  return (configurado || HELLO_URL_PADRAO).replace(/\/+$/, "");
};

/**
 * URL que abre no Hello a central de chamadas com o telefone informado, ou
 * `null` quando o numero nao e um telefone brasileiro completo (quem chama
 * mantem o botao desabilitado nesse caso).
 *
 * `ref` identifica a origem no Supply (id do fornecedor) e `nome` rotula o
 * contato no softphone. O Hello cria o registro do telefone em `contacts`
 * quando ainda nao existe; a interacao de volta no sistema de origem depende do
 * evento `ligacao.registrada` do kit de eventos, que ainda nao existe.
 */
export const buildHelloChamadaUrl = (
  telefone: string | null | undefined,
  opcoes: { ref?: string | null; nome?: string | null } = {},
): string | null => {
  const numero = normalizarTelefone(telefone);
  if (!numero) return null;
  const params = new URLSearchParams({ tel: numero, origem: "supply" });
  if (opcoes.ref) params.set("ref", opcoes.ref);
  if (opcoes.nome) params.set("nome", opcoes.nome);
  return `${helloBaseUrl()}/calls?${params.toString()}`;
};
