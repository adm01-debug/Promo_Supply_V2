import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/features/auth';
import { toast } from '@/lib/feedbackToast';
import { logger } from '@/lib/logger';
import { sessaoExigeSegundoFator } from '@/lib/mfaSessao';

export interface MFASettings {
  id: string;
  user_id: string;
  mfa_enabled: boolean;
  mfa_method: string;
  backup_codes: string[] | null;
  last_verified_at: string | null;
  created_at: string;
  updated_at: string;
}

export const useMFA = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [verifying, setVerifying] = useState(false);

  // Fetch MFA settings
  const { data: mfaSettings, isLoading } = useQuery({
    queryKey: ['mfa-settings', user?.id],
    queryFn: async () => {
      if (!user) return null;
      
      const { data, error } = await supabase
        .from('mfa_settings')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle();
      
      if (error) throw error;
      return data as MFASettings | null;
    },
    enabled: !!user,
  });

  // Fix MFA: fonte unica do "2FA esta ativo?". Sao os fatores verificados em
  // `auth.mfa_factors` — os MESMOS que ligam o portao do login, porque o
  // `nextLevel` do AAL vira 'aal2' justamente quando existe fator verificado
  // (@supabase/auth-js GoTrueClient.js:5124-5127). O espelho em
  // `public.mfa_settings` ficou so para historico (`last_verified_at`): se os
  // dois divergirem, quem manda e o fator, senao o usuario fica com o portao
  // ligado e sem o botao de desativar.
  const {
    data: fatoresVerificados,
    isLoading: carregandoFatores,
    error: erroFatores,
    refetch: recarregarFatores,
  } = useQuery({
    queryKey: ['mfa-fatores', user?.id],
    queryFn: async () => {
      const { data, error } = await supabase.auth.mfa.listFactors();
      if (error) throw error;
      // Mesmo filtro do gotrue: qualquer tipo de fator verificado (totp,
      // webauthn, phone) sobe o AAL e liga o portao, nao so o TOTP.
      return (data?.all ?? []).filter((fator) => fator.status === 'verified');
    },
    enabled: !!user,
    retry: false,
  });

  // Enroll in MFA
  const enrollMFA = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error('User not authenticated');

      // Use Supabase Auth MFA enrollment
      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: 'Authenticator App',
      });

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mfa-settings'] });
    },
    onError: (error) => {
      toast.error('Erro ao configurar MFA: ' + error.message);
    },
  });

  // Verify MFA code during enrollment
  const verifyEnrollment = useMutation({
    mutationFn: async ({ factorId, code }: { factorId: string; code: string }) => {
      setVerifying(true);
      
      const { data: challengeData, error: challengeError } = await supabase.auth.mfa.challenge({
        factorId,
      });

      if (challengeError) throw challengeError;

      const { data, error } = await supabase.auth.mfa.verify({
        factorId,
        challengeId: challengeData.id,
        code,
      });

      if (error) throw error;

      // Update local MFA settings
      if (user) {
        // Fix MFA: sem `onConflict` o PostgREST resolve o upsert pela PK (`id`,
        // que tem default), entao o 2o cadastro insere id novo, bate na
        // UNIQUE(user_id) e volta 23505 — era esse erro engolido que deixava o
        // fator verificado com o espelho em `false`.
        const { error: espelhoError } = await supabase.from('mfa_settings').upsert(
          {
            user_id: user.id,
            mfa_enabled: true,
            mfa_method: 'totp',
            last_verified_at: new Date().toISOString(),
          },
          { onConflict: 'user_id' }
        );
        // O fator ja esta verificado no auth: o espelho e historico e nao pode
        // derrubar o cadastro — mas tambem nao pode sumir em silencio.
        if (espelhoError) {
          logger.warn('Fator TOTP verificado, mas o espelho em mfa_settings nao gravou', {
            error: espelhoError.message,
          });
        }
      }

      return data;
    },
    onSuccess: () => {
      setVerifying(false);
      queryClient.invalidateQueries({ queryKey: ['mfa-settings'] });
      queryClient.invalidateQueries({ queryKey: ['mfa-fatores'] });
      toast.success('MFA configurado com sucesso!');
    },
    onError: (error) => {
      setVerifying(false);
      toast.error('Código inválido: ' + error.message);
    },
  });

  // Verify MFA code during login
  const verifyMFA = useMutation({
    mutationFn: async (code: string) => {
      setVerifying(true);

      const { data: factors, error: factorsError } = await supabase.auth.mfa.listFactors();
      if (factorsError) throw factorsError;

      const totpFactor = factors.totp[0];
      if (!totpFactor) throw new Error('No TOTP factor found');

      const { data: challengeData, error: challengeError } = await supabase.auth.mfa.challenge({
        factorId: totpFactor.id,
      });

      if (challengeError) throw challengeError;

      const { data, error } = await supabase.auth.mfa.verify({
        factorId: totpFactor.id,
        challengeId: challengeData.id,
        code,
      });

      if (error) throw error;

      // Update last verified
      if (user) {
        await supabase.from('mfa_settings').update({
          last_verified_at: new Date().toISOString(),
        }).eq('user_id', user.id);
      }

      return data;
    },
    onSuccess: () => {
      setVerifying(false);
      toast.success('Verificação bem-sucedida!');
    },
    onError: (error) => {
      setVerifying(false);
      toast.error('Código inválido: ' + error.message);
    },
  });

  // Disable MFA
  const disableMFA = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error('User not authenticated');

      // Get factors and unenroll
      const { data: factors, error: factorsError } = await supabase.auth.mfa.listFactors();
      if (factorsError) throw factorsError;

      // Fix MFA: remove TODOS os fatores, nao so `factors.totp` (que o gotrue
      // ja filtra por verificado/totp): basta um fator verificado de outro tipo
      // sobrar para o portao do login continuar pedindo codigo. E o erro do
      // unenroll e propagado — antes era ignorado, e o espelho ia para `false`
      // anunciando "desativado" com o fator ainda de pe, o que trancaria a conta.
      for (const factor of factors?.all ?? []) {
        const { error: unenrollError } = await supabase.auth.mfa.unenroll({ factorId: factor.id });
        if (unenrollError) throw unenrollError;
      }

      // Update local settings
      const { error: espelhoError } = await supabase.from('mfa_settings').update({
        mfa_enabled: false,
        backup_codes: null,
      }).eq('user_id', user.id);
      // O fator ja caiu: falha no espelho (ou linha inexistente) nao desfaz isso.
      if (espelhoError) {
        logger.warn('MFA desativado, mas o espelho em mfa_settings nao atualizou', {
          error: espelhoError.message,
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mfa-settings'] });
      queryClient.invalidateQueries({ queryKey: ['mfa-fatores'] });
      toast.success('MFA desativado com sucesso');
    },
    onError: (error) => {
      toast.error('Erro ao desativar MFA: ' + error.message);
    },
  });

  // QA-034: geracao de backup codes removida. Era 8 caracteres com apenas 4 de
  // entropia (arr[j % 4] com buffer de 4 posicoes), gravada em texto puro em
  // mfa_settings.backup_codes e nunca verificada por nenhum fluxo (grep por
  // backup_codes em src/ e supabase/functions/ devolvia so este arquivo).
  // Para reativar: hash com crypto.subtle e uma edge que consuma o codigo.

  // Check if MFA is required for this session
  // A leitura do AAL vive em @/lib/mfaSessao porque o AuthProvider usa a mesma
  // checagem no login e nao pode chamar este hook (ele depende de useAuth).
  const checkMFARequired = (): Promise<boolean> => sessaoExigeSegundoFator();

  return {
    mfaSettings,
    isLoading: isLoading || carregandoFatores,
    verifying,
    /** Fatores verificados em `auth.mfa_factors` — a fonte do portao do login. */
    fatoresVerificados: fatoresVerificados ?? [],
    /** Leitura dos fatores falhou: a tela precisa dizer isso, nao "Inativo". */
    erroFatores: (erroFatores as Error | null) ?? null,
    recarregarFatores,
    isMFAEnabled: (fatoresVerificados?.length ?? 0) > 0,
    enrollMFA,
    verifyEnrollment,
    verifyMFA,
    disableMFA,
    checkMFARequired,
  };
};
