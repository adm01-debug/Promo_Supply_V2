import { useCallback, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/features/auth';
import { logger } from '@/lib/logger';
import { toast } from '@/lib/feedbackToast';
import type { Json } from '@/integrations/supabase/types';

export interface FiltroSalvo {
  id: string;
  name: string;
  filters: Record<string, unknown>;
  is_default: boolean;
  updated_at: string;
}

export const LIMITE_FILTROS_SALVOS = 20;

/**
 * Presets de filtro por usuário e tela, gravados em `public.saved_filters`.
 *
 * A tabela nasceu completa no banco (4 policies por `auth.uid() = user_id`, único por
 * (user_id, entity_type, name), índice parcial de `is_default`) e nunca teve tela: o
 * usuário refazia os mesmos filtros toda vez.
 *
 * Não confundir com `useAccountFilters`, que guarda o ÚLTIMO filtro usado de cada tela em
 * `user_filter_preferences`. Aqui são presets com nome, e um deles pode ser o padrão.
 */
export function useSavedFilters(entityType: string) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const queryClient = useQueryClient();
  const [gravando, setGravando] = useState(false);
  const chave = useMemo(() => ['saved-filters', entityType, userId], [entityType, userId]);

  const consulta = useQuery({
    queryKey: chave,
    enabled: !!userId,
    staleTime: 60_000,
    queryFn: async (): Promise<FiltroSalvo[]> => {
      const { data, error } = await supabase
        .from('saved_filters')
        .select('id, name, filters, is_default, updated_at')
        .eq('user_id', userId as string)
        .eq('entity_type', entityType)
        .order('is_default', { ascending: false })
        .order('name');
      if (error) throw new Error(error.message);
      return (data ?? []).map((f) => ({
        id: f.id,
        name: f.name,
        filters: (f.filters ?? {}) as Record<string, unknown>,
        is_default: f.is_default,
        updated_at: f.updated_at,
      }));
    },
  });

  const filtros = useMemo(() => (Array.isArray(consulta.data) ? consulta.data : []), [consulta.data]);
  const padrao = useMemo(() => filtros.find((f) => f.is_default) ?? null, [filtros]);

  const invalidar = useCallback(
    () => queryClient.invalidateQueries({ queryKey: chave }),
    [queryClient, chave],
  );

  /** Grava (ou sobrescreve, pelo nome) um preset com os filtros que estão na tela. */
  const salvar = useCallback(
    async (nome: string, valores: Record<string, unknown>): Promise<boolean> => {
      const limpo = nome.trim();
      if (!userId) {
        toast.error('Entre na sua conta para salvar filtros.');
        return false;
      }
      if (!limpo) {
        toast.error('Dê um nome ao filtro antes de salvar.');
        return false;
      }
      const jaExiste = filtros.some((f) => f.name === limpo);
      if (!jaExiste && filtros.length >= LIMITE_FILTROS_SALVOS) {
        toast.error(`Você já tem ${LIMITE_FILTROS_SALVOS} filtros salvos nesta tela. Apague um para salvar outro.`);
        return false;
      }
      setGravando(true);
      try {
        const { error } = await supabase.from('saved_filters').upsert(
          {
            user_id: userId,
            entity_type: entityType,
            name: limpo,
            filters: valores as unknown as NonNullable<Json>,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id,entity_type,name' },
        );
        if (error) throw new Error(error.message);
        toast.success(jaExiste ? `Filtro "${limpo}" atualizado.` : `Filtro "${limpo}" salvo.`);
        await invalidar();
        return true;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Erro desconhecido';
        logger.error('Falha ao salvar filtro', { entityType, error: msg });
        toast.error('Não foi possível salvar o filtro: ' + msg);
        return false;
      } finally {
        setGravando(false);
      }
    },
    [userId, entityType, filtros, invalidar],
  );

  /** Marca um preset como padrão da tela (ou tira o padrão, se já era ele). */
  const definirPadrao = useCallback(
    async (id: string): Promise<void> => {
      if (!userId) return;
      const alvo = filtros.find((f) => f.id === id);
      const virar = !(alvo?.is_default ?? false);
      setGravando(true);
      try {
        // Só um padrão por tela: zera os outros antes de ligar este.
        const { error: erroZerar } = await supabase
          .from('saved_filters')
          .update({ is_default: false })
          .eq('user_id', userId)
          .eq('entity_type', entityType);
        if (erroZerar) throw new Error(erroZerar.message);
        if (virar) {
          const { error } = await supabase
            .from('saved_filters')
            .update({ is_default: true })
            .eq('id', id)
            .eq('user_id', userId);
          if (error) throw new Error(error.message);
        }
        toast.success(virar ? 'Filtro padrão desta tela.' : 'Este filtro deixou de ser o padrão.');
        await invalidar();
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Erro desconhecido';
        logger.error('Falha ao definir filtro padrao', { entityType, id, error: msg });
        toast.error('Não foi possível mudar o padrão: ' + msg);
      } finally {
        setGravando(false);
      }
    },
    [userId, entityType, filtros, invalidar],
  );

  const remover = useCallback(
    async (id: string): Promise<void> => {
      if (!userId) return;
      setGravando(true);
      try {
        const { error } = await supabase.from('saved_filters').delete().eq('id', id).eq('user_id', userId);
        if (error) throw new Error(error.message);
        toast.success('Filtro apagado.');
        await invalidar();
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Erro desconhecido';
        logger.error('Falha ao apagar filtro', { entityType, id, error: msg });
        toast.error('Não foi possível apagar o filtro: ' + msg);
      } finally {
        setGravando(false);
      }
    },
    [userId, entityType, invalidar],
  );

  return {
    filtros,
    padrao,
    isLoading: consulta.isLoading,
    isError: consulta.isError,
    error: consulta.error,
    gravando,
    salvar,
    definirPadrao,
    remover,
    temConta: !!userId,
  };
}
