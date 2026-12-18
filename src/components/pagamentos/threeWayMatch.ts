/**
 * Three-way match: pedido (PO) x nota fiscal x pagamento.
 *
 * A divergencia de valor so aparecia na aba "Detalhes". Quem decide aprovar um
 * pagamento le a aba "Status", onde nao havia nada -- o alerta existia, mas no
 * lugar onde nao muda decisao nenhuma (QA J7-30). A regra fica aqui, pura, para
 * as duas abas usarem a mesma verdade.
 */

export interface ValorDocumento {
  label: string;
  encontrado: boolean;
  valor: number | null;
  numero: string | null;
}

export interface ResultadoThreeWayMatch {
  valoresDivergentes: boolean;
  fornecedorDivergente: boolean;
  /** Quantos dos tres documentos estao vinculados (pedido, nota, pagamento). */
  documentosVinculados: number;
  /** Valor absoluto da maior diferenca entre os documentos vinculados. */
  diferencaMaxima: number;
  /** Reconciliado exige os tres documentos e nenhuma divergencia. */
  reconciliado: boolean;
}

/**
 * Tolerancia de arredondamento em centavos. `Math.abs(1000.01 - 1000)` nao da
 * 0.01 exato em ponto flutuante (da 0.01000000000005), entao a comparacao e'
 * feita em centavos inteiros -- e um centavo de diferenca JA e' divergencia.
 */
const CENTAVOS_DE_TOLERANCIA = 0.5;

const emCentavos = (valor: number) => Math.round(valor * 100);

/**
 * Valor 0 nao entra na comparacao: pagamento zerado ou nota sem total nao e
 * "divergencia de valor", e dado faltando -- que a lista de documentos mostra.
 */
export function compararThreeWayMatch(
  documentos: ValorDocumento[],
  fornecedorDoPedido: string | null | undefined,
  fornecedorDaNota: string | null | undefined,
): ResultadoThreeWayMatch {
  const valores = documentos
    .filter((d) => d.encontrado && typeof d.valor === 'number' && Number.isFinite(d.valor) && d.valor > 0)
    .map((d) => d.valor as number);

  let diferencaEmCentavos = 0;
  for (let i = 0; i < valores.length; i += 1) {
    for (let j = i + 1; j < valores.length; j += 1) {
      diferencaEmCentavos = Math.max(
        diferencaEmCentavos,
        Math.abs(emCentavos(valores[i]) - emCentavos(valores[j])),
      );
    }
  }
  const diferencaMaxima = diferencaEmCentavos / 100;

  const valoresDivergentes = valores.length > 1 && diferencaEmCentavos > CENTAVOS_DE_TOLERANCIA;
  // Nota de outro fornecedor nao e match, mesmo com o valor identico.
  const fornecedorDivergente = !!(fornecedorDoPedido && fornecedorDaNota && fornecedorDoPedido !== fornecedorDaNota);
  const documentosVinculados = documentos.filter((d) => d.encontrado).length;

  return {
    valoresDivergentes,
    fornecedorDivergente,
    documentosVinculados,
    diferencaMaxima,
    reconciliado: documentosVinculados === documentos.length && !valoresDivergentes && !fornecedorDivergente,
  };
}
