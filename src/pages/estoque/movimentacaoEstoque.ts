/**
 * Regras puras da movimentacao manual de estoque.
 *
 * CHECK da tabela (snapshot `contexto`,
 * docs/contexto/supabase/tables/public/estoque_movimentacoes.md):
 * `tipo = ANY (ARRAY['entrada','saida','ajuste','transferencia','reserva'])`.
 *
 * A tela so oferecia 'entrada' e 'saida'. Quando a contagem fisica nao batia com
 * o saldo, a unica saida era lancar entrada ou saida falsa — e o extrato passava
 * a dizer "compra" ou "expedicao" onde houve acerto de inventario.
 *
 * O gatilho `update_estoque_saldo` soma `NEW.quantidade` para 'ajuste' (tanto no
 * ramo `tipo IN ('entrada','ajuste') AND quantidade > 0` quanto no ELSE), entao
 * ajuste para baixo e quantidade NEGATIVA. 'entrada' e 'saida' continuam com
 * quantidade positiva: o gatilho ja subtrai na saida.
 */

export const TIPOS_MANUAIS = ['entrada', 'saida', 'ajuste'] as const;

export type TipoMovimentacaoManual = (typeof TIPOS_MANUAIS)[number];

/**
 * `referencia_tipo` gravado na movimentacao. Antes era 'ajuste_manual' fixo,
 * inclusive em entrada e saida: o extrato chamava tudo de ajuste.
 */
export function referenciaDoTipo(tipo: TipoMovimentacaoManual): string {
  return tipo === 'ajuste' ? 'ajuste_inventario' : 'movimentacao_manual';
}

/** Mensagem do que impede registrar, ou `null` quando esta valido. */
export function erroDaMovimentacao(dados: {
  tipo: TipoMovimentacaoManual;
  quantidade: number;
  motivo: string;
}): string | null {
  const { tipo, quantidade, motivo } = dados;
  if (!Number.isFinite(quantidade)) return 'Informe a quantidade.';
  if (tipo === 'ajuste') {
    if (quantidade === 0) {
      return 'No ajuste de inventário a quantidade não pode ser zero: use valor positivo para sobra e negativo para falta.';
    }
    if (!motivo.trim()) {
      return 'Diga o motivo do ajuste — ele fica no extrato do item.';
    }
    return null;
  }
  if (quantidade <= 0) return 'Quantidade deve ser maior que zero';
  return null;
}

/** Como o saldo do item fica depois da movimentacao, pelo mesmo calculo do gatilho. */
export function saldoDepoisDaMovimentacao(
  saldoAtual: number,
  tipo: TipoMovimentacaoManual,
  quantidade: number,
): number {
  if (!Number.isFinite(quantidade)) return saldoAtual;
  if (tipo === 'saida') return saldoAtual - Math.abs(quantidade);
  if (tipo === 'entrada') return saldoAtual + Math.abs(quantidade);
  return saldoAtual + quantidade;
}

/** Texto da previa mostrada no formulario, para ninguem gravar ajuste no escuro. */
export function previaDoAjuste(
  saldoAtual: number,
  tipo: TipoMovimentacaoManual,
  quantidade: number,
): string | null {
  if (tipo !== 'ajuste' || !Number.isFinite(quantidade) || quantidade === 0) return null;
  const destino = saldoDepoisDaMovimentacao(saldoAtual, tipo, quantidade);
  const sentido = quantidade > 0 ? 'sobra' : 'falta';
  return `Ajuste de ${sentido}: o saldo vai de ${saldoAtual} para ${destino}.`;
}
