import { format } from "date-fns/format";
import { parseISO } from "date-fns/parseISO";

export interface DocumentoDaTimeline {
  nome: string;
  url: string;
}

/** O que a timeline precisa do comprovante: o caminho no Storage e a parcela paga. */
export interface ComprovanteDaTimeline {
  parcela: number;
  total_parcelas: number;
  data_pagamento: string;
  arquivo_caminho: string | null;
}

/**
 * Documentos da timeline do pedido: um por comprovante de pagamento que o Finance devolveu
 * (bucket `comprovantes`), com o endereco assinado de cada arquivo.
 *
 * So entra o arquivo que existe e cujo endereco foi resolvido — comprovante sem arquivo (o
 * Finance ainda vai reenviar) e URL que falhou ficam de fora, em vez de virar um link que nao
 * abre. Antes disto a timeline listava `OC-<id>.pdf` e `NF-<id>.pdf` com `url: '#'`, que nao
 * abria nada.
 */
export function documentosDaTimeline(
  comprovantes: ComprovanteDaTimeline[],
  urlPorCaminho: Record<string, string | null | undefined>,
): DocumentoDaTimeline[] {
  return comprovantes.flatMap((c) => {
    const caminho = c.arquivo_caminho;
    const url = caminho ? urlPorCaminho[caminho] : null;
    if (!caminho || !url) return [];
    const pago = parseISO(c.data_pagamento);
    const quando = Number.isNaN(pago.getTime()) ? "" : ` — pago em ${format(pago, "dd/MM/yyyy")}`;
    return [{ nome: `Comprovante parcela ${c.parcela}/${c.total_parcelas}${quando}`, url }];
  });
}