// Helpers puros do card de SLA de Workflow & Compliance (modulo sem Supabase para permitir teste).
export const HORAS_POR_DIA = 24;

/** Converte duracao em horas para o texto do card de SLA. */
export const formatarHoras = (horas: number): string => {
  if (horas < HORAS_POR_DIA) return `${horas.toFixed(1).replace(".", ",")}h`;
  return `${(horas / HORAS_POR_DIA).toFixed(1).replace(".", ",")} dias`;
};

/**
 * Media de horas entre `started_at` e `completed_at` das instancias ja concluidas.
 * Retorna null quando nao ha nenhuma concluida - o card mostra "sem historico"
 * em vez de inventar numero.
 */
export const calcularSlaMedioHoras = (
  instancias: ReadonlyArray<{ started_at: string | null; completed_at: string | null }>,
): number | null => {
  const duracoes: number[] = [];
  for (const inst of instancias) {
    if (!inst.started_at || !inst.completed_at) continue;
    const inicio = new Date(inst.started_at).getTime();
    const fim = new Date(inst.completed_at).getTime();
    if (!Number.isFinite(inicio) || !Number.isFinite(fim) || fim < inicio) continue;
    duracoes.push((fim - inicio) / 3_600_000);
  }
  if (duracoes.length === 0) return null;
  return duracoes.reduce((total, h) => total + h, 0) / duracoes.length;
};

