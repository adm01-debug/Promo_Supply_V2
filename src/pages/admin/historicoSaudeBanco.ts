/**
 * Regras puras do histórico de saúde do banco.
 *
 * Três tabelas de snapshot já coletam em produção e nunca tiveram tela:
 * `table_size_snapshots` (crescimento por tabela), `temp_file_snapshots` (derrame
 * de arquivo temporário) e `deadlock_snapshots` (deadlock e conflito de réplica).
 * O painel só mostra o instante (`get_db_health_snapshot`), então ninguém via a
 * tendência — que é justamente o que esses números servem para mostrar.
 *
 * `temp_files`, `temp_bytes`, `deadlocks` e `conflicts` vêm de `pg_stat_database`
 * e são contadores ACUMULADOS: mostrar o valor cru não diz nada. Aqui tudo vira
 * delta entre snapshots consecutivos, e um delta cujo `stats_reset` mudou (ou que
 * daria negativo, sinal do mesmo reinício) é devolvido como `null` em vez de um
 * número inventado — foi exatamente o defeito que condenou `scan_rollback_rate`
 * (migration 20261210020500).
 */

/** Limiares de derrame de temporário, por hora — iguais aos do runbook de `scan_temp_files_spill`. */
export const SPILL_MB_ATENCAO = 100;
export const SPILL_MB_CRITICO = 1024;

export type Nivel = "ok" | "atencao" | "critico";

export interface LinhaTamanho {
  schema_name: string;
  table_name: string;
  total_bytes: number;
  table_bytes: number;
  index_bytes: number;
  row_estimate: number;
  captured_at: string;
}

export interface LinhaContador {
  captured_at: string;
  datname: string;
  stats_reset: string | null;
}

export interface LinhaTemp extends LinhaContador {
  temp_files: number;
  temp_bytes: number;
}

export interface LinhaDeadlock extends LinhaContador {
  deadlocks: number;
  conflicts: number;
}

export interface Crescimento {
  chave: string;
  schema: string;
  tabela: string;
  bytesAgora: number;
  bytesAntes: number;
  deltaBytes: number;
  percentual: number | null;
  linhasAgora: number;
  de: string;
  ate: string;
}

export interface PontoDelta {
  /** Fim da janela: o `captured_at` do snapshot mais novo do par. */
  em: string;
  /** Horas entre os dois snapshots do par; nunca 0. */
  horas: number;
  /** `null` quando os contadores reiniciaram entre os dois snapshots. */
  valor: number | null;
  /** Segundo valor do par (arquivos, conflitos...), mesma regra de `null`. */
  secundario: number | null;
  reiniciou: boolean;
}

const numero = (v: unknown): number => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
};

const MS_POR_HORA = 3_600_000;

/** Formata bytes com uma casa decimal, sem fingir precisão que o `row_estimate` não tem. */
export const bytesLegiveis = (bytes: number): string => {
  const n = numero(bytes);
  const sinal = n < 0 ? "-" : "";
  const abs = Math.abs(n);
  if (abs < 1024) return `${sinal}${abs} B`;
  const unidades = ["KB", "MB", "GB", "TB"];
  let valor = abs / 1024;
  let i = 0;
  while (valor >= 1024 && i < unidades.length - 1) {
    valor /= 1024;
    i += 1;
  }
  return `${sinal}${valor.toFixed(1)} ${unidades[i]}`;
};

/**
 * Crescimento por tabela entre o snapshot mais antigo e o mais novo da janela lida.
 * Tabela com um único snapshot não entra: sem dois pontos não há crescimento a
 * afirmar. Ordena pelo delta em bytes, maior primeiro.
 */
export const crescimentoPorTabela = (linhas: LinhaTamanho[] | null | undefined, limite = 10): Crescimento[] => {
  if (!linhas?.length) return [];
  const porTabela = new Map<string, LinhaTamanho[]>();
  for (const l of linhas) {
    const chave = `${l.schema_name}.${l.table_name}`;
    const atual = porTabela.get(chave);
    if (atual) atual.push(l);
    else porTabela.set(chave, [l]);
  }

  const saida: Crescimento[] = [];
  for (const [chave, lista] of porTabela) {
    if (lista.length < 2) continue;
    const ordenada = [...lista].sort((a, b) => Date.parse(a.captured_at) - Date.parse(b.captured_at));
    const antes = ordenada[0];
    const agora = ordenada[ordenada.length - 1];
    const bytesAntes = numero(antes.total_bytes);
    const bytesAgora = numero(agora.total_bytes);
    const deltaBytes = bytesAgora - bytesAntes;
    saida.push({
      chave,
      schema: agora.schema_name,
      tabela: agora.table_name,
      bytesAgora,
      bytesAntes,
      deltaBytes,
      percentual: bytesAntes > 0 ? (deltaBytes / bytesAntes) * 100 : null,
      linhasAgora: numero(agora.row_estimate),
      de: antes.captured_at,
      ate: agora.captured_at,
    });
  }
  return saida.sort((a, b) => b.deltaBytes - a.deltaBytes).slice(0, limite);
};

/**
 * Transforma contadores acumulados em deltas por par consecutivo de snapshots.
 * `principal` e `secundario` são os nomes das colunas a derivar.
 */
export const serieDeDeltas = <T extends LinhaContador>(
  linhas: T[] | null | undefined,
  principal: keyof T,
  secundario: keyof T,
): PontoDelta[] => {
  if (!linhas?.length) return [];
  const ordenada = [...linhas].sort((a, b) => Date.parse(a.captured_at) - Date.parse(b.captured_at));
  const pontos: PontoDelta[] = [];
  for (let i = 1; i < ordenada.length; i += 1) {
    const anterior = ordenada[i - 1];
    const atual = ordenada[i];
    const ms = Date.parse(atual.captured_at) - Date.parse(anterior.captured_at);
    const horas = ms > 0 ? ms / MS_POR_HORA : 0;
    const dP = numero(atual[principal]) - numero(anterior[principal]);
    const dS = numero(atual[secundario]) - numero(anterior[secundario]);
    const reiniciou = anterior.stats_reset !== atual.stats_reset || dP < 0 || dS < 0;
    pontos.push({
      em: atual.captured_at,
      horas,
      valor: reiniciou ? null : dP,
      secundario: reiniciou ? null : dS,
      reiniciou,
    });
  }
  return pontos.reverse();
};

/** Soma os deltas confiáveis de uma série; ignora os pares em que os contadores reiniciaram. */
export const somaDaSerie = (pontos: PontoDelta[]): { total: number; secundario: number; pares: number; reinicios: number } =>
  pontos.reduce(
    (acc, p) => ({
      total: acc.total + (p.valor ?? 0),
      secundario: acc.secundario + (p.secundario ?? 0),
      pares: acc.pares + (p.reiniciou ? 0 : 1),
      reinicios: acc.reinicios + (p.reiniciou ? 1 : 0),
    }),
    { total: 0, secundario: 0, pares: 0, reinicios: 0 },
  );

/** Pior janela de derrame de temporário da série, em MB por hora. */
export const piorSpillMbPorHora = (pontos: PontoDelta[]): number => {
  let pior = 0;
  for (const p of pontos) {
    if (p.valor === null || p.horas <= 0) continue;
    const mbPorHora = p.valor / 1024 / 1024 / p.horas;
    if (mbPorHora > pior) pior = mbPorHora;
  }
  return pior;
};

export const nivelSpill = (mbPorHora: number): Nivel => {
  if (mbPorHora >= SPILL_MB_CRITICO) return "critico";
  if (mbPorHora >= SPILL_MB_ATENCAO) return "atencao";
  return "ok";
};

/** Deadlock nunca é normal: 1 já é atenção, 5 ou mais na janela é crítico. */
export const nivelDeadlocks = (total: number): Nivel => {
  if (total >= 5) return "critico";
  if (total >= 1) return "atencao";
  return "ok";
};
