/**
 * Disparo manual de follow-up de cotacao.
 *
 * Por que existe: o cron `cotacao-followup-check` (job 116, diario as 12h) so
 * cobra cotacoes `pendente` com mais de 48h. Quando o comprador quer cobrar o
 * fornecedor antes disso, ou cobrar uma cotacao que o filtro do cron nunca pega,
 * nao havia nenhum caminho no sistema. O botao do painel de follow-up usa este
 * modulo; ele NUNCA simula envio - sem registro gravado, a UI continua "sem envio".
 *
 * As regras duplicadas aqui (mesmo numero, mesma janela) sao as de
 * `supabase/functions/check-cotacao-followup/cotacaoFollowUp.ts`, que e Deno e
 * nao pode ser importado pelo bundle do front.
 */

/** Mesmo numero nunca gera dois follow-ups dentro dessa janela. */
export const FOLLOW_UP_DEDUPE_HOURS = 24;

export interface CotacaoParaFollowUp {
  id?: string | null;
  numero?: string | null;
  status?: string | null;
  last_follow_up_at?: string | null;
}

export type DecisaoFollowUpManual =
  | { pode: true; numeroRef: string }
  | { pode: false; motivo: string };

/**
 * Decide se o disparo manual e permitido AGORA. A mensagem de recusa e a que o
 * usuario ve no toast, entao ela diz o que fazer, nao so que falhou.
 */
export function podeDispararFollowUp(
  cotacao: CotacaoParaFollowUp | null | undefined,
  agora: number = Date.now(),
): DecisaoFollowUpManual {
  if (!cotacao?.id) {
    return { pode: false, motivo: 'Nenhuma cotacao registrada para cobrar follow-up.' };
  }
  if (cotacao.status && cotacao.status !== 'pendente') {
    return { pode: false, motivo: 'Esta cotacao ja foi respondida; follow-up so faz sentido em cotacao pendente.' };
  }
  if (cotacao.last_follow_up_at) {
    const enviadoEm = new Date(cotacao.last_follow_up_at).getTime();
    if (!Number.isNaN(enviadoEm)) {
      const horas = (agora - enviadoEm) / 36e5;
      if (horas >= 0 && horas < FOLLOW_UP_DEDUPE_HOURS) {
        const restantes = Math.max(1, Math.ceil(FOLLOW_UP_DEDUPE_HOURS - horas));
        return {
          pode: false,
          motivo: `Ja existe follow-up desta cotacao nas ultimas ${FOLLOW_UP_DEDUPE_HOURS}h. Tente novamente em ${restantes}h.`,
        };
      }
    }
  }
  const numeroRef = (cotacao.numero ?? '').trim() || cotacao.id;
  return { pode: true, numeroRef };
}

/** Texto da notificacao. O `#NUMERO ` delimitado e o mesmo marcador do cron. */
export function mensagemFollowUpManual(numeroRef: string, titulo: string | null | undefined): string {
  const item = (titulo ?? '').trim() || 'item';
  return `Follow-up manual: a cotacao #${numeroRef} do item "${item}" segue sem resposta. Entre em contato com o fornecedor.`;
}

/** Mensagem da notificacao do cron, para o mesmo dedupe de numero inteiro. */
export function mensagemFollowUpAutomatico(numeroRef: string, titulo: string | null | undefined): string {
  const item = (titulo ?? '').trim() || 'item';
  return `A cotacao #${numeroRef} para "${item}" esta pendente ha mais de 48 horas. Considere contatar o fornecedor.`;
}

export type ResultadoFollowUpManual =
  | { ok: true; ultimoFollowUpEm: string }
  | { ok: false; motivo: string; semPermissao?: boolean };

/**
 * Executa o disparo: chama a edge `cotacao-followup-request`, que grava a
 * notificacao do solicitante e carimba `last_follow_up_at` com a service role
 * (o front nao pode gravar notificacao de outro usuario).
 */
export async function dispararFollowUpManual(
  invocar: (cotacaoId: string) => Promise<{ data: unknown; error: { message?: string } | null }>,
  cotacaoId: string,
  agora: number = Date.now(),
): Promise<ResultadoFollowUpManual> {
  try {
    const { data, error } = await invocar(cotacaoId);
    if (error) {
      return { ok: false, motivo: error.message || 'Falha ao acionar o servidor.' };
    }
    const resposta = (data ?? {}) as {
      ok?: boolean;
      motivo?: string;
      last_follow_up_at?: string;
      naoEnviado?: boolean;
    };
    if (resposta.ok === false) {
      return { ok: false, motivo: resposta.motivo || 'O servidor recusou o follow-up.' };
    }
    // `naoEnviado`: cotacao sem solicitante/tenant ou duplicada - o servidor nao
    // criou notificacao e nao pode carimbar envio que nao aconteceu.
    if (resposta.naoEnviado) {
      return { ok: false, motivo: resposta.motivo || 'Follow-up nao foi entregue: cotacao sem solicitante ou ja cobrada.' };
    }
    return { ok: true, ultimoFollowUpEm: resposta.last_follow_up_at || new Date(agora).toISOString() };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Erro desconhecido';
    return { ok: false, motivo: msg };
  }
}
