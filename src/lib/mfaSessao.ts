import { supabase } from '@/integrations/supabase/client';
import { logger } from '@/lib/logger';

/**
 * O login terminou so com a senha e ainda falta o segundo fator?
 *
 * `getAuthenticatorAssuranceLevel` devolve `nextLevel = 'aal2'` quando o usuario
 * tem fator TOTP verificado, e `currentLevel` a partir do claim `aal` do JWT da
 * sessao atual. Enquanto `currentLevel` nao chegar a `aal2`, a sessao e de senha
 * apenas e o app nao pode abrir.
 *
 * Mora fora do `useMFA` porque o `AuthProvider` precisa da mesma checagem e o
 * hook depende do proprio `useAuth` (e do QueryClient) — importar o hook dentro
 * do provider faria ciclo. O `useMFA.checkMFARequired` reusa esta funcao.
 *
 * Falha de leitura devolve `false`: quem nao tem fator nunca fica preso num
 * passo de codigo que nao conseguiria concluir.
 */
export async function sessaoExigeSegundoFator(): Promise<boolean> {
  try {
    const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (error || !data) {
      if (error) logger.warn('Falha ao ler o nivel de autenticacao (AAL)', { error: error.message });
      return false;
    }
    return data.nextLevel === 'aal2' && data.currentLevel !== 'aal2';
  } catch (error) {
    logger.warn('Falha ao ler o nivel de autenticacao (AAL)', {
      error: error instanceof Error ? error.message : String(error),
    });
    return false;
  }
}
