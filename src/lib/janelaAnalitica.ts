/**
 * Janela de tempo das telas analíticas (etapa 216).
 *
 * `RiskHeatMap` e `PriceHistoryModal` liam `pedidos` e `cotacoes` **sem filtro
 * de data** e agregavam tudo no navegador. Dois problemas, não um:
 *
 * 1. A leitura cresce com a tabela até bater o teto de `fetchAllRows`, que até
 *    agora cortava em silêncio.
 * 2. Pior, e é correção de negócio: risco de fornecedor e histórico de preço
 *    calculados sobre **todo** o passado dizem a coisa errada. Um atraso de dois
 *    anos atrás não é o risco de hoje, e um preço de dois anos atrás não é
 *    referência de negociação.
 *
 * 12 meses é a janela: cobre o ciclo anual de compras (sazonalidade, reajuste
 * de tabela, renovação de contrato) sem arrastar histórico morto.
 */
export const JANELA_ANALITICA_MESES = 12;

/**
 * Início da janela, em ISO, para usar como `gte` no filtro do Supabase.
 *
 * @param agora injetável para teste; por padrão o instante atual.
 */
export function inicioDaJanelaAnalitica(agora: Date = new Date()): string {
  const inicio = new Date(agora.getTime());
  inicio.setMonth(inicio.getMonth() - JANELA_ANALITICA_MESES);
  return inicio.toISOString();
}
