/** Regras do fiscal-orchestrator sem I/O, para poderem ser testadas. */

/** Quem pode operar documento fiscal na SEFAZ (decisao do dono). */
export const PAPEIS_FISCAIS = ["admin", "finance", "buyer"];

export function podeOperarFiscal(papeis: string[]): boolean {
  return papeis.some((p) => PAPEIS_FISCAIS.includes(p));
}

/** A SEFAZ/provedor respondeu, mas recusando: isso nao e envio. */
export function recusadaPelaSefaz(status: unknown): boolean {
  return /rejeit|reject|deneg|denied|erro|fail|falh|invalid/i.test(String(status ?? ""));
}

/** Eventos da manifestacao do destinatario. Lista fechada: texto livre furaria o bloqueio de reenvio. */
export const EVENTOS_MANIFESTACAO = ["ciencia", "confirmacao", "desconhecimento", "nao_realizada"];

export function eventoManifestacao(valor: unknown): string {
  return String(valor ?? "ciencia").trim().toLowerCase();
}

export interface Recusa {
  field: string;
  rule: string;
  message: string;
}

export function motivoRecusa(pedido: {
  action: string;
  type: string;
  documentId?: string;
  evento?: string;
  documento?: { chave_acesso: string | null; status: string | null } | null;
}): Recusa | null {
  const { action, type, documentId, documento, evento } = pedido;

  if (!documentId) {
    return action === "manifest" || action === "cancel"
      ? { field: "document_id", rule: "required", message: "Informe a nota fiscal." }
      : null;
  }
  if (!documento) {
    return { field: "document_id", rule: "not_found", message: "Nota fiscal não encontrada nesta empresa." };
  }
  if (action !== "manifest") return null;

  if (type !== "NFe") {
    return { field: "type", rule: "invalid", message: "Só NF-e tem manifestação do destinatário." };
  }
  if (!EVENTOS_MANIFESTACAO.includes(evento ?? "")) {
    return { field: "payload.evento", rule: "invalid", message: "Evento de manifestação desconhecido." };
  }
  if (documento.status === "rejeitada") {
    return { field: "document_id", rule: "rejected", message: "Nota rejeitada não pode ser manifestada." };
  }
  const chave = documento.chave_acesso ?? "";
  // 44 posicoes (o CNPJ pode ser alfanumerico) e modelo 55 = NF-e.
  if (!/^\d{6}[0-9A-Z]{12}\d{26}$/.test(chave) || chave.slice(20, 22) !== "55") {
    return { field: "document_id", rule: "invalid_key", message: "A nota não tem uma chave de acesso de NF-e válida." };
  }
  return null;
}
