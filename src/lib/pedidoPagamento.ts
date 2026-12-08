/**
 * RB-008 — o Supply só PEDE o pagamento; quem aprova, agenda e paga é o
 * Promo Finance (REGRAS-PAGAMENTO-FORNECEDOR A1, B1).
 *
 * Espelha as regras de `public.registrar_pedido_pagamento`
 * (supabase/migrations/20261207010000_supply_pede_pagamento_ao_finance.sql):
 * a tela avisa antes, o banco é a autoridade.
 */

export type GatilhoParcela = 'entrada' | 'triagem_aprovada' | 'recebimento_conferido' | 'coleta_liberada';
export type PrioridadePagamento = 'urgente' | 'diaria';

export interface ParcelaPedida {
  percentual: number;
  gatilho: GatilhoParcela;
  /** yyyy-MM-dd; vazio = o banco usa hoje (entrada) ou hoje + 30 (demais). */
  vencimento?: string;
}

export const GATILHOS: Record<GatilhoParcela, string> = {
  entrada: 'Entrada (sinal)',
  triagem_aprovada: 'Após triagem aprovada no Estoki',
  recebimento_conferido: 'Após recebimento conferido',
  coleta_liberada: 'Após coleta liberada (gravação externa)',
};

export type TipoCompra = 'fabricado' | 'liso' | 'importadora' | 'gravacao_externa';

/** Condições padrão de cada tipo de compra (o comprador pode ajustar). */
export const PRESETS_PARCELAS: Record<TipoCompra, { rotulo: string; parcelas: ParcelaPedida[] }> = {
  fabricado: {
    rotulo: 'Fabricado — 50% sinal, 50% após triagem',
    parcelas: [
      { percentual: 50, gatilho: 'entrada' },
      { percentual: 50, gatilho: 'triagem_aprovada' },
    ],
  },
  liso: {
    rotulo: 'Liso — 100% após recebimento conferido',
    parcelas: [{ percentual: 100, gatilho: 'recebimento_conferido' }],
  },
  importadora: {
    rotulo: 'Importadora — 100% antes (condição do fornecedor)',
    parcelas: [{ percentual: 100, gatilho: 'entrada' }],
  },
  gravacao_externa: {
    rotulo: 'Gravação externa — 100% com a coleta liberada',
    parcelas: [{ percentual: 100, gatilho: 'coleta_liberada' }],
  },
};

/** Status que só o Finance grava em `pagamentos` (trava a0_guard_pagamento_supply_so_pede). */
export const STATUS_SO_DO_FINANCEIRO = ['aprovado', 'agendado', 'pago', 'parcial'] as const;

export function statusSoDoFinanceiro(status: string): boolean {
  return (STATUS_SO_DO_FINANCEIRO as readonly string[]).includes(status);
}

export const MENSAGEM_SO_FINANCEIRO =
  'Aprovar, agendar e pagar fornecedor é do Financeiro (Promo Finance). O Supply só pede o pagamento.';

/** Erro de validação para mostrar ao comprador, ou null se as parcelas passam. */
export function validarParcelas(parcelas: ParcelaPedida[]): string | null {
  if (parcelas.length < 1 || parcelas.length > 12) return 'O pedido de pagamento precisa de 1 a 12 parcelas.';
  for (const p of parcelas) {
    if (!(p.percentual > 0) || p.percentual > 100) return 'Cada parcela precisa de um percentual entre 0 e 100.';
    if (!(p.gatilho in GATILHOS)) return 'Escolha quando cada parcela pode ser paga.';
  }
  const soma = parcelas.reduce((s, p) => s + p.percentual, 0);
  if (Math.abs(soma - 100) > 0.01) return `As parcelas somam ${formatarPercentual(soma)}; precisam somar 100%.`;
  const temTriagem = parcelas.some((p) => p.gatilho === 'triagem_aprovada');
  const entrada = parcelas.filter((p) => p.gatilho === 'entrada').reduce((s, p) => s + p.percentual, 0);
  if (temTriagem && entrada > 50) return 'Fabricado: o sinal vai até 50%; o saldo só após a triagem aprovada.';
  return null;
}

/** Valor de cada parcela como o banco calcula: arredonda e a última leva a sobra. */
export function valoresDasParcelas(valorTotal: number, parcelas: ParcelaPedida[]): number[] {
  // Em centavos inteiros: 1000.01 * 50% vira 500.01, como o numeric do banco.
  const totalCentavos = Math.round(valorTotal * 100);
  let acumulado = 0;
  return parcelas.map((p, i) => {
    const centavos = i === parcelas.length - 1
      ? totalCentavos - acumulado
      : Math.round((totalCentavos * p.percentual) / 100);
    acumulado += centavos;
    return centavos / 100;
  });
}

/** Texto do status de uma parcela vista pelo Supply (somente leitura). */
export function descreverStatusNoFinanceiro(status: string, gatilho?: string | null): string {
  const quando = gatilho && gatilho in GATILHOS ? ` — ${GATILHOS[gatilho as GatilhoParcela]}` : '';
  switch (status) {
    case 'pendente': return `Pedido ao Financeiro, aguardando aprovação${quando}`;
    case 'aprovado': return 'Aprovado pelo Financeiro';
    case 'agendado': return 'Agendado pelo Financeiro';
    case 'parcial': return 'Pago em parte pelo Financeiro';
    case 'pago': return 'Pago pelo Financeiro';
    case 'atrasado': return `Vencido, aguardando o Financeiro${quando}`;
    case 'cancelado': return 'Cancelado';
    default: return status;
  }
}

function formatarPercentual(v: number): string {
  return `${Number.isInteger(v) ? v : v.toFixed(2)}%`;
}
