/**
 * Motivo da recusa da trava de orcamento (`orcamento_insuficiente: <motivo>`),
 * ou null quando a falha e outra.
 */
export const motivoOrcamento = (erro: unknown): string | null => {
  // O `throw error` do supabase-js joga um PostgrestError, que NAO e Error:
  // `String(obj)` daria "[object Object]" e a mensagem do banco se perderia.
  const texto =
    typeof erro === 'object' && erro !== null && 'message' in erro
      ? String((erro as { message?: unknown }).message ?? '')
      : String(erro ?? '');
  return /orcamento_insuficiente:\s*(.+)/i.exec(texto)?.[1].trim() ?? null;
};
