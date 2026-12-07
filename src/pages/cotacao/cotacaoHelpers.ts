import { nullishStr, nullishNum, nullishBool } from "@/lib/dbMapping";
import { supabase } from "@/integrations/supabase/client";
import { formatCurrency } from "@/lib/utils";

interface FornecedorRow {
  id: string;
  nome_fantasia?: string | null;
  razao_social: string;
  cnpj?: string | null;
  tipo?: string | null;
  segmento?: string | null;
  email?: string | null;
  telefone?: string | null;
  integrado_api?: boolean | null;
  avaliacao?: number | null;
}

interface CotacaoRow {
  id: string;
  numero?: string | null;
  status?: string | null;
  fornecedor_id?: string | null;
  validade_proposta?: string | null;
  observacoes?: string | null;
  fornecedor?: { nome_fantasia?: string | null; razao_social?: string | null } | null;
  valor_unitario?: number | null;
  quantidade?: number | null;
  prazo_entrega?: number | null;
  valor_frete?: number | null;
  condicao_pagamento?: string | null;
  valor_total?: number | null;
  selecionada?: boolean | null;
  score_preco?: number | null;
  score_prazo?: number | null;
  score_qualidade?: number | null;
  score_total?: number | null;
}

export interface QuoteAnalysis {
  bestSupplierId: string | null;
  bestSupplierName: string | null;
  bestTotal: number | null;
  averageTotal: number | null;
  savingsVsAverage: number | null;
  savingsVsAveragePercent: number | null;
  registeredQuotes: number;
  withoutDeliveryDate: number;
  lines: string[];
}

/**
 * Analise deterministica das cotacoes registradas. Nao chama IA nem inventa
 * risco/prazo: so calcula o que os dados das cotacoes permitem afirmar.
 */
export function buildQuoteAnalysis(quotes: CotacaoAPI[]): QuoteAnalysis | null {
  const valid = quotes.filter(q => Number.isFinite(q.total) && q.total > 0);
  if (valid.length === 0) return null;

  const sorted = [...valid].sort((a, b) => a.total - b.total);
  const best = sorted[0];
  const averageTotal = Number((valid.reduce((sum, q) => sum + q.total, 0) / valid.length).toFixed(2));
  const savingsVsAverage = Number((averageTotal - best.total).toFixed(2));
  const savingsVsAveragePercent =
    averageTotal > 0 ? Number(((savingsVsAverage / averageTotal) * 100).toFixed(1)) : null;
  const withoutDeliveryDate = valid.filter(q => !q.prazoEntrega || q.prazoEntrega <= 0).length;

  const lines: string[] = [];
  lines.push(
    best.total === averageTotal
      ? `Apenas **${best.fornecedor}** com cotacao registrada (${formatCurrency(best.total)}). Sem base para comparar economia.`
      : `**${best.fornecedor}** tem o menor total registrado: ${formatCurrency(best.total)} — ${savingsVsAveragePercent ?? 0}% abaixo da media das ${valid.length} cotacoes (${formatCurrency(averageTotal)}).`
  );
  if (withoutDeliveryDate > 0) {
    lines.push(`${withoutDeliveryDate} de ${valid.length} cotacoes sem prazo de entrega informado — nao ha como afirmar cumprimento de prazo.`);
  } else {
    lines.push(`Todas as ${valid.length} cotacoes tem prazo informado; o menor e ${Math.min(...valid.map(q => q.prazoEntrega))} dias.`);
  }
  lines.push(
    'Risco de entrega e historico do fornecedor nao entram nesta analise: use o SLA por fornecedor nos relatorios.'
  );

  return {
    bestSupplierId: best.fornecedor_id ?? null,
    bestSupplierName: best.fornecedor,
    bestTotal: best.total,
    averageTotal,
    savingsVsAverage,
    savingsVsAveragePercent,
    registeredQuotes: valid.length,
    withoutDeliveryDate,
    lines,
  };
}

export interface CotacaoAPI {
  id: string;
  fornecedor: string;
  fornecedor_id?: string;
  status: 'encontrado' | 'nao_encontrado' | 'buscando';
  valorUnitario: number;
  quantidadeDisponivel: number;
  prazoEntrega: number;
  frete: number;
  freteInfo: string;
  condicaoPagamento: string;
  total: number;
  alerta?: string;
  selecionada?: boolean;
  score_preco?: number;
  score_prazo?: number;
  score_qualidade?: number;
  score_total?: number;
  numero?: string;
  /** `cotacoes.status` do banco; o cron `check-expiry-alerts` grava 'expirada'. */
  statusCotacao?: string;
  validadeProposta?: string;
  /** Verdadeiro quando o cron expirou a cotacao: nao entra em comparacao nem selecao. */
  expirada?: boolean;
}

export interface LegacyFornecedor {
  id: string;
  nome_fantasia: string;
  razao_social: string;
  nomeFantasia: string;
  razaoSocial: string;
  cnpj: string;
  tipo: 'IMPORTADORA' | 'DISTRIBUIDORA' | 'FABRICANTE';
  ramos: string[];
  vendeProduto: 'AMBOS';
  email: string;
  telefone: string;
  whatsapp: string;
  apiIntegrada: boolean;
  rating: number;
  totalMes: number;
  ultimaCompra: string;
}

// DB rows here are `any` (Supabase joined queries don't carry generated types).
// We still funnel every nullable column through `nullishStr` / `nullishNum`
// so consumers see plain non-null fields instead of `T | null`.
export function adaptFornecedoresToLegacy(fornecedores: FornecedorRow[]): LegacyFornecedor[] {
  return fornecedores.map(f => ({
    id: f.id,
    nome_fantasia: nullishStr(f.nome_fantasia, f.razao_social),
    razao_social: f.razao_social,
    nomeFantasia: nullishStr(f.nome_fantasia, f.razao_social),
    razaoSocial: f.razao_social,
    cnpj: nullishStr(f.cnpj),
    tipo: f.tipo === 'internacional' ? 'IMPORTADORA' as const :
          f.tipo === 'local' ? 'DISTRIBUIDORA' as const : 'FABRICANTE' as const,
    ramos: f.segmento ? [f.segmento] : [],
    vendeProduto: 'AMBOS' as const,
    email: nullishStr(f.email),
    telefone: nullishStr(f.telefone),
    whatsapp: nullishStr(f.telefone),
    apiIntegrada: nullishBool(f.integrado_api),
    rating: Math.round(nullishNum(f.avaliacao)),
    totalMes: 0,
    ultimaCompra: '',
  }));
}

/** Valor que o cron `check-expiry-alerts` grava em `cotacoes.status` ao vencer a validade. */
export const STATUS_COTACAO_EXPIRADA = 'expirada';

/** Status da solicitacao em que a compra ja virou pedido (`PEDIDO_GERADO` -> `em_andamento`). */
const STATUS_SOLICITACAO_COM_PEDIDO = ['em_andamento', 'concluida'];

/**
 * Por que a cotacao nao pode ser editada nem excluida, ou `null` se pode. O preco
 * da vencedora e congelado no pedido (exigencia fiscal), o banco recusa excluir
 * cotacao com pedido ligado (`pedidos.cotacao_id`) e a solicitacao que ja
 * virou pedido nao reabre a comparacao.
 */
export function motivoBloqueioCotacao(
  cotacao: { selecionada?: boolean },
  statusSolicitacao?: string | null,
  numerosDePedido: string[] = [],
): string | null {
  if (numerosDePedido.length > 0) {
    const pedidos = numerosDePedido.length === 1 ? `ao pedido ${numerosDePedido[0]}` : `aos pedidos ${numerosDePedido.join(', ')}`;
    return `Cotação ligada ${pedidos}: o preço está congelado no pedido e a cotação não pode ser alterada nem excluída.`;
  }
  if (cotacao.selecionada) {
    return 'Cotação selecionada: o preço fica congelado para o pedido e não pode ser alterado nem excluído.';
  }
  if (statusSolicitacao && STATUS_SOLICITACAO_COM_PEDIDO.includes(statusSolicitacao)) {
    return 'A solicitação já virou pedido: as cotações ficam congeladas.';
  }
  return null;
}

/** Dias de validade sugeridos ao renovar uma cotacao expirada. */
export const DIAS_VALIDADE_RENOVACAO = 7;

/**
 * Separa as cotacoes vigentes das que o cron expirou. Expirada nao entra no
 * comparador, no ranking nem na analise: o preco venceu e o fornecedor precisa
 * reconfirmar.
 */
export function separarCotacoesExpiradas(cotacoes: CotacaoAPI[]): {
  ativas: CotacaoAPI[];
  expiradas: CotacaoAPI[];
} {
  const ativas: CotacaoAPI[] = [];
  const expiradas: CotacaoAPI[] = [];
  for (const c of cotacoes) (c.expirada ? expiradas : ativas).push(c);
  return { ativas, expiradas };
}

/** `yyyy-mm-dd` (valor de `<input type="date">`) a `dias` de `hoje`, no fuso local. */
export function validadeSugeridaRenovacao(hoje: Date = new Date(), dias: number = DIAS_VALIDADE_RENOVACAO): string {
  const d = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + dias);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

/** `Expirada em dd/mm` a partir da validade gravada (`yyyy-mm-dd`); sem data, so `Expirada`. */
export function rotuloExpiracao(validadeProposta?: string | null): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(validadeProposta ?? '');
  return m ? `Expirada em ${m[3]}/${m[2]}` : 'Expirada';
}

/**
 * `expirada` e estado terminal no banco (`validate_cotacao_status_transition`
 * nao admite sair dele), entao "renovar" cria uma NOVA cotacao pendente a partir
 * da expirada, que continua como historico. O preco copiado e o antigo: a tela
 * avisa que o fornecedor precisa reconfirmar.
 */
export function montarRenovacaoDeCotacao(
  expirada: CotacaoAPI,
  validadeProposta: string,
): {
  fornecedor_id?: string;
  valor_unitario: number;
  quantidade: number;
  valor_frete: number;
  prazo_entrega?: number;
  condicao_pagamento?: string;
  validade_proposta: string;
  observacoes: string;
} {
  return {
    fornecedor_id: expirada.fornecedor_id,
    valor_unitario: expirada.valorUnitario,
    quantidade: expirada.quantidadeDisponivel,
    valor_frete: expirada.frete,
    prazo_entrega: expirada.prazoEntrega > 0 ? expirada.prazoEntrega : undefined,
    condicao_pagamento: expirada.condicaoPagamento || undefined,
    validade_proposta: validadeProposta,
    observacoes: `Renovação da cotação ${expirada.numero ?? expirada.id} (expirada). Preço copiado: reconfirmar com o fornecedor.`,
  };
}

export function adaptCotacoesFromDB(cotacoes: CotacaoRow[]): CotacaoAPI[] {
  return cotacoes.map(c => {
    const valorFrete = nullishNum(c.valor_frete);
    return {
      id: c.id,
      numero: c.numero ?? undefined,
      statusCotacao: c.status ?? undefined,
      expirada: c.status === STATUS_COTACAO_EXPIRADA,
      validadeProposta: c.validade_proposta ?? undefined,
      fornecedor: nullishStr(
        c.fornecedor?.nome_fantasia ?? c.fornecedor?.razao_social,
        'Fornecedor',
      ),
      fornecedor_id: c.fornecedor_id ?? undefined,
      status: 'encontrado' as const,
      valorUnitario: nullishNum(c.valor_unitario),
      quantidadeDisponivel: nullishNum(c.quantidade),
      prazoEntrega: nullishNum(c.prazo_entrega),
      frete: valorFrete,
      freteInfo: valorFrete > 0 ? `+${formatCurrency(valorFrete)}` : 'Incluso',
      condicaoPagamento: nullishStr(c.condicao_pagamento, 'À vista'),
      total: nullishNum(c.valor_total),
      selecionada: nullishBool(c.selecionada),
      score_preco: nullishNum(c.score_preco),
      score_prazo: nullishNum(c.score_prazo),
      score_qualidade: nullishNum(c.score_qualidade),
      score_total: nullishNum(c.score_total),
    };
  });
}

/**
 * Une as cotacoes carregadas pelo hook com as da busca manual sem repetir id.
 * Os dois conjuntos passaram a usar o mesmo recorte (solicitacao + organizacao),
 * entao a busca devolve linhas que o hook ja carrega; sem deduplicar, a mesma
 * cotacao aparecia duas vezes no ranking e nos comparadores.
 */
export function unirCotacoesPorId(doHook: CotacaoAPI[], daBusca: CotacaoAPI[]): CotacaoAPI[] {
  const vistos = new Set<string>();
  const uniao: CotacaoAPI[] = [];
  for (const cotacao of [...doHook, ...daBusca]) {
    if (vistos.has(cotacao.id)) continue;
    vistos.add(cotacao.id);
    uniao.push(cotacao);
  }
  return uniao;
}

/**
 * Busca cotacoes ja registradas dos fornecedores ativos numa solicitacao.
 * Nao inventa preco: fornecedor sem cotacao registrada nao apareceu na busca.
 * O recorte de organizacao e o mesmo de `useCotacoes`: sem ele a busca devolvia
 * linhas que o hook nunca carrega, e a selecao do fornecedor nao encontrava o
 * registro real para gravar.
 */
export async function fetchRegisteredQuotes(
  solicitacaoId: string,
  quantidade: number,
  organizationId: string | null | undefined,
): Promise<CotacaoAPI[]> {
  if (!organizationId) return [];
  const { data, error } = await supabase
    .from('cotacoes')
    .select('id, numero, status, validade_proposta, fornecedor_id, valor_unitario, quantidade, valor_frete, prazo_entrega, condicao_pagamento, valor_total, selecionada, score_preco, score_prazo, score_qualidade, score_total, fornecedor:fornecedores(nome_fantasia, razao_social)')
    .eq('solicitacao_id', solicitacaoId)
    .eq('organization_id', organizationId)
    .not('valor_unitario', 'is', null);

  if (error) return [];

  return (data ?? []).map((c) => {
    const valorUnitario = nullishNum(c.valor_unitario) ?? 0;
    const frete = nullishNum(c.valor_frete) ?? 0;
    const registro = c as unknown as {
      fornecedor?: { nome_fantasia?: string | null; razao_social?: string | null } | null;
    };
    return {
      id: c.id,
      numero: c.numero ?? undefined,
      statusCotacao: c.status ?? undefined,
      expirada: c.status === STATUS_COTACAO_EXPIRADA,
      validadeProposta: c.validade_proposta ?? undefined,
      fornecedor:
        registro.fornecedor?.nome_fantasia ??
        registro.fornecedor?.razao_social ??
        'Fornecedor sem cadastro',
      fornecedor_id: c.fornecedor_id ?? undefined,
      status: 'encontrado' as const,
      valorUnitario,
      quantidadeDisponivel: nullishNum(c.quantidade) ?? quantidade,
      prazoEntrega: nullishNum(c.prazo_entrega) ?? 0,
      frete,
      freteInfo: frete > 0 ? `+${formatCurrency(frete)}` : 'Incluso',
      condicaoPagamento: nullishStr(c.condicao_pagamento, ''),
      total: nullishNum(c.valor_total) ?? valorUnitario * quantidade + frete,
      selecionada: nullishBool(c.selecionada) ?? false,
      score_preco: nullishNum(c.score_preco) ?? undefined,
      score_prazo: nullishNum(c.score_prazo) ?? undefined,
      score_qualidade: nullishNum(c.score_qualidade) ?? undefined,
      score_total: nullishNum(c.score_total) ?? undefined,
    };
  });
}
