import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { rpcClearLoginLockout } from '@/lib/supabaseRpc';

export interface AccountLockout {
  email: string;
  failed_attempts: number;
  lockout_count: number;
  locked_until: string | null;
  last_failed_attempt: string | null;
}

/** Bloqueio ainda em vigor: `locked_until` no futuro. Linhas com `locked_until`
 *  nulo ou vencido sao so contador de tentativas, nao conta trancada. */
export const bloqueioVigente = (l: Pick<AccountLockout, 'locked_until'>, agora: number = Date.now()) =>
  !!l.locked_until && new Date(l.locked_until).getTime() > agora;

/**
 * Painel do admin em /seguranca. `account_lockouts` ja tem a policy
 * "Users can check own lockout status" (SELECT: proprio e-mail OU admin) e
 * `clear_login_lockout` ja autoriza `has_role(admin)` a limpar conta alheia
 * (SECURITY DEFINER). Faltava so a tela: o hook de login so destrava o e-mail
 * da propria sessao, ou seja, quem ja conseguiu entrar.
 */
export function useAccountLockouts() {
  const queryClient = useQueryClient();

  const lockouts = useQuery({
    queryKey: ['account-lockouts'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('account_lockouts')
        .select('email, failed_attempts, lockout_count, locked_until, last_failed_attempt')
        .order('last_failed_attempt', { ascending: false, nullsFirst: false })
        .limit(200);
      if (error) throw error;
      return (data || []) as AccountLockout[];
    },
    staleTime: 15_000,
  });

  const destravar = useMutation({
    mutationFn: async (email: string) => {
      const { error } = await rpcClearLoginLockout(supabase, { _email: email });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['account-lockouts'] }),
  });

  return { lockouts, destravar };
}
