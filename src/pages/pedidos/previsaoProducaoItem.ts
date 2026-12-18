/**
 * Previsao de producao por item do pedido.
 *
 * `public.pedido_itens.data_previsao_producao` (timestamptz) existe desde a
 * migration 20260517123005 e o guard de congelamento fiscal
 * (20261203010000_congelamento_fiscal_imutavel.sql:223) a deixa de proposito
 * FORA do congelamento — "quantidade_recebida, status_producao e
 * data_previsao_producao seguem livres" — justamente para o acompanhamento de
 * producao escrever nela depois do pedido fechado.
 *
 * Mesmo assim NENHUM codigo lia ou gravava a coluna: `grep -rn
 * "data_previsao_producao" src/` so achava o types.ts gerado. Na tela, o item
 * tinha a trilha de etapas (`status_producao`) sem nenhuma data: dava para dizer
 * "em producao", nao para dizer "fica pronto dia X" — entao atraso de producao
 * so aparecia como atraso de entrega, quando ja nao havia o que fazer.
 */

/** Os 5 valores de `status_producao_enum`, na ordem da trilha da tela. */
export const ETAPAS_PRODUCAO = [
  'pendente',
  'primeira_peca',
  'em_producao',
  'personalizando',
  'concluido',
] as const;

export type EtapaProducao = (typeof ETAPAS_PRODUCAO)[number];

/** Quantos dias para a frente a previsao pode ir. Mais que isso e erro de digitacao. */
export const PREVISAO_MAXIMA_DIAS = 730;

/** `timestamptz` do banco -> valor de `<input type="date">` no fuso local. */
export function previsaoParaInput(valor: string | null | undefined): string {
  if (!valor) return '';
  const d = new Date(valor);
  if (Number.isNaN(d.getTime())) return '';
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  const dia = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mes}-${dia}`;
}

/**
 * Valor de `<input type="date">` -> `timestamptz` para o banco. Meia-noite
 * LOCAL, nao UTC: `new Date('2026-06-15')` e meia-noite UTC e no Brasil (UTC-3)
 * volta como 14/06 as 21h — a tela mostraria um dia a menos do que foi digitado.
 */
export function inputParaPrevisao(valor: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor.trim());
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).toISOString();
}

/** Mensagem do que impede gravar a previsao, ou `null` quando esta valida. */
export function erroDaPrevisao(valor: string, agora: Date): string | null {
  const limpo = valor.trim();
  if (!limpo) return null; // limpar a previsao e permitido
  if (!/^\d{4}-\d{2}-\d{2}$/.test(limpo)) return 'Data inválida.';
  const iso = inputParaPrevisao(limpo);
  if (!iso) return 'Data inválida.';
  const alvo = new Date(iso);
  const teto = new Date(agora.getTime());
  teto.setDate(teto.getDate() + PREVISAO_MAXIMA_DIAS);
  if (alvo.getTime() > teto.getTime()) {
    return `A previsão não pode passar de ${PREVISAO_MAXIMA_DIAS} dias a partir de hoje.`;
  }
  return null;
}

/**
 * Previsao vencida com o item ainda em producao. Item `concluido` nunca esta
 * atrasado: a previsao ja cumpriu o papel dela.
 */
export function previsaoAtrasada(
  previsao: string | null | undefined,
  etapa: string | null | undefined,
  agora: Date,
): boolean {
  if (!previsao) return false;
  if ((etapa ?? 'pendente') === 'concluido') return false;
  const d = new Date(previsao);
  if (Number.isNaN(d.getTime())) return false;
  // Compara o DIA: previsao para hoje nao esta atrasada ate virar o dia.
  const fimDoDia = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
  return agora.getTime() > fimDoDia.getTime();
}

/** Dias que faltam (negativo = dias de atraso), contados por dia cheio. */
export function diasAtePrevisao(previsao: string, agora: Date): number {
  const d = new Date(previsao);
  const alvo = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const hoje = Date.UTC(agora.getFullYear(), agora.getMonth(), agora.getDate());
  return Math.round((alvo - hoje) / 86400000);
}

/** Texto curto ao lado da data, para nao obrigar o usuario a fazer a conta. */
export function rotuloDaPrevisao(
  previsao: string | null | undefined,
  etapa: string | null | undefined,
  agora: Date,
): string | null {
  if (!previsao) return null;
  const d = new Date(previsao);
  if (Number.isNaN(d.getTime())) return null;
  if ((etapa ?? 'pendente') === 'concluido') return 'Concluído';
  const dias = diasAtePrevisao(previsao, agora);
  if (dias < 0) return `${Math.abs(dias)} ${Math.abs(dias) === 1 ? 'dia' : 'dias'} de atraso`;
  if (dias === 0) return 'Vence hoje';
  return `Faltam ${dias} ${dias === 1 ? 'dia' : 'dias'}`;
}
