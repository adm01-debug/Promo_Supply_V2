import { supabase } from '@/integrations/supabase/client';
import { logger } from '@/lib/logger';

/**
 * Fetch all rows from a Supabase table, bypassing the 1000-row default limit.
 * Uses cursor-based pagination with .range() to fetch in batches.
 * Optimized: pre-allocates array and avoids spread operator in loop.
 */
/**
 * Teto de linhas por leitura. Etapa 216: o teto existia, mas o corte era
 * SILENCIOSO -- a funcao devolvia o array e quem chamou nao tinha como saber se
 * recebeu a tabela inteira ou so os primeiros 50.000. Uma tela de relatorio
 * mostrando um subconjunto com cara de total e pior que uma tela lenta. Agora o
 * corte sai no log, com a tabela e o teto, para os 11 chamadores.
 */
const DEFAULT_MAX_ROWS = 50_000;

export const TETO_DE_LINHAS = DEFAULT_MAX_ROWS;

export async function fetchAllRows<T = Record<string, unknown>>(
  table: string,
  select: string,
  options?: {
    filters?: Array<{ column: string; operator: string; value: string }>;
    pageSize?: number;
    maxRows?: number;
  }
): Promise<T[]> {
  const pageSize = options?.pageSize || 1000;
  const maxRows = options?.maxRows ?? DEFAULT_MAX_ROWS;
  const allData: T[] = [];
  let from = 0;
  let hasMore = true;

  let truncado = false;
  while (hasMore) {
    if (allData.length >= maxRows) {
      truncado = true;
      break;
    }
    let query = supabase.from(table as never).select(select).range(from, from + pageSize - 1);

    if (options?.filters) {
      for (const filter of options.filters) {
        query = query.filter(filter.column, filter.operator, filter.value);
      }
    }

    const { data, error } = await query;
    if (error) throw error;
    if (!data || data.length === 0) {
      hasMore = false;
      break;
    }

    // Push items directly instead of spread to avoid stack overflow on large sets
    for (let i = 0; i < data.length; i++) {
      allData.push(data[i] as T);
    }

    // Stop only when the page is fully empty. Previously the loop stopped at
    // `data.length < pageSize`, which dropped the rest of the result set when
    // RLS filtered a partial page mid-fetch.
    from += data.length;
  }

  if (truncado) {
    // Marcador nao-enumeravel: nao aparece em map/filter/spread, so quem
    // consultar resultadoFoiLimitado() enxerga.
    Object.defineProperty(allData, "__recorte", { value: true, enumerable: false });
    // Etapa 216: o chamador recebe um RECORTE. Sem este aviso, uma tela de
    // relatorio apresentaria o recorte como se fosse o total.
    logger.warn('fetchAllRows atingiu o teto de linhas: o resultado e um recorte', {
      table,
      maxRows,
      retornadas: allData.length,
    });
  }

  return allData;
}

/**
 * `true` quando alguma das listas veio do teto de linhas, ou seja, e um recorte
 * e nao o total (fecha o aviso aberto na Etapa 216, que so ia para o log).
 */
export function resultadoFoiLimitado(...listas: unknown[]): boolean {
  return listas.some(
    (rows) => typeof rows === 'object' && rows !== null && (rows as { __recorte?: boolean }).__recorte === true,
  );
}
