/**
 * Triagem do que o fornecedor aceitou na devolução (QA J8-25).
 *
 * `devolucao_itens.quantidade_aceita` e `estado_item` existiam no banco e nenhuma
 * tela escrevia neles: o crédito era sempre o `valor_total` pedido, mesmo quando o
 * fornecedor aceitava 1 de 2 peças. Aqui ficam a regra de cálculo e a validação,
 * para o crédito refletir o que voltou de fato.
 */

export const ESTADOS_ACEITE = ["aceito", "parcial", "recusado", "avariado"] as const;
export type EstadoAceite = (typeof ESTADOS_ACEITE)[number];

export const ESTADO_ACEITE_LABELS: Record<EstadoAceite, string> = {
  aceito: "Aceito",
  parcial: "Aceito em parte",
  recusado: "Recusado",
  avariado: "Aceito com avaria",
};

export interface ItemAceite {
  id: string;
  descricao: string;
  quantidade: number;
  valor_unitario: number;
  quantidade_aceita: number | null;
  estado_item: string | null;
}

function emCentavos(valor: number): number {
  return Math.round((Number(valor) || 0) * 100);
}

function estadoReconhecido(valor: string | null): EstadoAceite | null {
  return ESTADOS_ACEITE.includes(valor as EstadoAceite) ? (valor as EstadoAceite) : null;
}

/** Quantidade aceita que vale para o crédito, já limitada ao que foi devolvido. */
export function quantidadeAceitaDoItem(item: ItemAceite): number {
  const devolvida = Math.max(0, Math.floor(Number(item.quantidade) || 0));
  const estado = estadoReconhecido(item.estado_item);
  if (estado === "recusado") return 0;
  const registrada = item.quantidade_aceita;
  // Sem triagem, o item inteiro continua sendo o padrão (nada muda para o que já existe).
  if (registrada === null || registrada === undefined) return devolvida;
  const aceita = Number(registrada);
  if (!Number.isFinite(aceita)) return devolvida;
  return Math.min(devolvida, Math.max(0, Math.floor(aceita)));
}

export function itemTemTriagem(item: ItemAceite): boolean {
  return item.quantidade_aceita !== null || estadoReconhecido(item.estado_item) !== null;
}

export interface ResumoAceite {
  /** Quantos itens já têm quantidade/estado registrados. */
  triados: number;
  totalItens: number;
  valorPedido: number;
  valorAceito: number;
  /** Itens com algo recusado (aceito a menos que o devolvido). */
  itensComPerda: number;
}

export function resumoAceite(itens: ItemAceite[]): ResumoAceite {
  let valorPedido = 0;
  let valorAceito = 0;
  let triados = 0;
  let itensComPerda = 0;
  for (const item of itens) {
    const devolvida = Math.max(0, Math.floor(Number(item.quantidade) || 0));
    valorPedido += emCentavos(item.valor_unitario) * devolvida;
    const aceita = quantidadeAceitaDoItem(item);
    valorAceito += emCentavos(item.valor_unitario) * aceita;
    if (itemTemTriagem(item)) triados += 1;
    if (aceita < devolvida) itensComPerda += 1;
  }
  return {
    triados,
    totalItens: itens.length,
    valorPedido: valorPedido / 100,
    valorAceito: valorAceito / 100,
    itensComPerda,
  };
}

/**
 * Valor do crédito a emitir: usa a triagem quando existe, senão o valor pedido.
 * `null` significa "não há item para conferir" — o chamador cai no `valor_total`.
 */
export function valorCreditoDevolucao(itens: ItemAceite[], valorPedido: number): number {
  if (itens.length === 0) return Number(valorPedido) || 0;
  return resumoAceite(itens).valorAceito;
}

/** A triagem só faz sentido depois que a mercadoria chegou ao fornecedor. */
export function podeRegistrarAceite(status: string): boolean {
  return status === "recebida_fornecedor";
}

/** Erro a mostrar ao operador, ou `null` quando a linha está válida. */
export function validarAceiteItem(quantidade: number, aceita: number, estado: string | null): string | null {
  const devolvida = Math.max(0, Math.floor(Number(quantidade) || 0));
  const valor = Number(aceita);
  if (!Number.isFinite(valor)) return "Informe quantas peças o fornecedor aceitou (0 se nenhuma).";
  if (!Number.isInteger(valor)) return "A quantidade aceita precisa ser um número inteiro.";
  if (valor < 0) return "A quantidade aceita não pode ser negativa.";
  if (valor > devolvida) return `A quantidade aceita não pode passar das ${devolvida} devolvidas.`;
  if (estado !== null && !estadoReconhecido(estado)) return "Estado do item inválido.";
  return null;
}

/** Estado sugerido a partir da quantidade, para o operador não ter que escolher os dois. */
export function estadoSugerido(quantidade: number, aceita: number): EstadoAceite {
  const devolvida = Math.max(0, Math.floor(Number(quantidade) || 0));
  const valor = Math.max(0, Math.floor(Number(aceita) || 0));
  if (valor === 0) return "recusado";
  if (valor < devolvida) return "parcial";
  return "aceito";
}
