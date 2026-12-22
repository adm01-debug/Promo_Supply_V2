/**
 * Diferenca entre o que Compras pediu e o que o Financeiro pagou.
 *
 * `public.comprovantes_fornecedor` guarda DOIS valores desde a migration
 * 20261210200000_pagamento_efetuado_comprovante_fornecedor.sql:89-90:
 *   `valor_solicitado` -- o que a OC pediu;
 *   `valor`            -- o que o Finance efetivamente pagou.
 * Os dois chegam no evento `pagamento.efetuado`
 * (supabase/functions/eventos-inbox/pagamentoEfetuado.ts:47-48) e podem
 * divergir: o proprio teste do contrato usa valor 987.65 contra
 * valor_solicitado 1000 (pagamentoEfetuado_test.ts:41-42).
 *
 * A tela de comprovantes lia so `valor`. Resultado: pagamento a menor para o
 * fornecedor ficava invisivel para quem compra — o fornecedor cobrava a
 * diferenca e o comprador nao tinha onde ver que houve diferenca.
 */

import { formatCurrency } from '@/lib/utils';

/**
 * Centavos de folga na comparacao. A coluna e `numeric(14,2)`, mas o valor
 * chega ao navegador como `number` (float) e 987.65 - 987.65 nem sempre e 0.
 */
const TOLERANCIA = 0.005;

export type SituacaoDoValor = 'igual' | 'a_menor' | 'a_maior';

export interface DiferencaDoComprovante {
  situacao: SituacaoDoValor;
  /** Modulo da diferenca, em reais. 0 quando bate. */
  diferenca: number;
  /** Frase pronta para a tela, ou `null` quando o valor bate. */
  texto: string | null;
}

/**
 * Compara pago x solicitado.
 *
 * `valor_solicitado` e NOT NULL no banco, mas comprovante antigo pode chegar
 * sem o campo pela consulta: nesse caso nao ha o que comparar e a situacao e
 * 'igual' (nao inventamos divergencia).
 */
export function diferencaDoComprovante(
  valorPago: number | null | undefined,
  valorSolicitado: number | null | undefined,
): DiferencaDoComprovante {
  const igual: DiferencaDoComprovante = { situacao: 'igual', diferenca: 0, texto: null };
  if (typeof valorPago !== 'number' || !Number.isFinite(valorPago)) return igual;
  if (typeof valorSolicitado !== 'number' || !Number.isFinite(valorSolicitado)) return igual;

  const bruta = valorPago - valorSolicitado;
  if (Math.abs(bruta) < TOLERANCIA) return igual;

  const diferenca = Math.abs(bruta);
  const emReais = formatCurrency(diferenca);
  const pedido = formatCurrency(valorSolicitado);

  return bruta < 0
    ? {
        situacao: 'a_menor',
        diferenca,
        texto: `Pago ${emReais} a MENOS que os ${pedido} pedidos nesta parcela.`,
      }
    : {
        situacao: 'a_maior',
        diferenca,
        texto: `Pago ${emReais} a MAIS que os ${pedido} pedidos nesta parcela.`,
      };
}

/** Quantas parcelas da OC sairam com valor diferente do pedido. */
export function parcelasComDiferenca(
  comprovantes: Array<{ valor?: number | null; valor_solicitado?: number | null }>,
): number {
  return comprovantes.filter(
    (c) => diferencaDoComprovante(c.valor, c.valor_solicitado).situacao !== 'igual',
  ).length;
}
