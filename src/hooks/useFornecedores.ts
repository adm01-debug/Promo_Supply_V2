import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/features/auth';
import { logger } from '@/lib/logger';
import { auditHelpers } from '@/services/auditService';
import { toast } from '@/lib/feedbackToast';
import { format } from 'date-fns';
import { escapeIlike } from '@/lib/supabaseQuery';
import {
  mensagemCnpjJaCadastrado,
  mensagemDuplicidadeFornecedor,
  somenteDigitos,
} from '@/lib/unicidadeCadastro';
import { useRealtimeSubscription } from '@/hooks/useRealtimeSubscription';
import type { Database } from '@/integrations/supabase/types';
import { useEmpresaFilter } from '@/features/empresas/hooks/useEmpresaFilter';
import { chamarRpcComEmpresas, type RespostaRpc } from '@/lib/rpcEmpresaFilter';

// SEC-07 (etapa 055): o CNPJ cru nao vai para telemetria; so os 2 ultimos
// digitos, o suficiente para o operador reconhecer o cadastro no log.
const maskCnpj = (value: string | null | undefined): string => {
  const digits = somenteDigitos(value ?? '');
  if (digits.length !== 14) return '[REDACTED]';
  return `**.***.***/****-${digits.slice(-2)}`;
};

export type Fornecedor = Database['public']['Tables']['fornecedores']['Row'];

export interface CreateFornecedorInput {
  razao_social: string;
  nome_fantasia?: string;
  cnpj?: string;
  email?: string;
  telefone?: string;
  endereco?: string;
  cidade?: string;
  estado?: string;
  cep?: string;
  website?: string;
  tipo?: Fornecedor['tipo'];
  segmento?: string;
  condicoes_pagamento?: string;
  observacoes?: string;
}

export interface FornecedorFilters {
  search?: string;
  tipo?: string;
  status?: string;
  /**
   * Opt-in. Quando `page` é informado, a consulta é paginada no servidor
   * (`.range` + `count: 'exact'`) e `totalCount` passa a ser preenchido.
   * Sem `page`, o hook devolve a lista inteira — comportamento esperado pelos
   * seletores/sugestões que consomem `useFornecedores()` sem filtros.
   */
  page?: number;
  pageSize?: number;
}

export function useFornecedores(filters?: FornecedorFilters) {
  const { user, tenantId, organizationId } = useAuth();
  const queryClient = useQueryClient();
  const queryKey = ['fornecedores', user?.id, tenantId, organizationId, filters?.tipo, filters?.status, filters?.search, filters?.page, filters?.pageSize];

  const { data, isLoading: loading, error, refetch } = useQuery({
    queryKey,
    queryFn: async () => {
      if (!organizationId) return { data: [] as Fornecedor[], totalCount: 0 };

      const paginar = typeof filters?.page === 'number';
      const pageSize = filters?.pageSize ?? 20;
      const from = ((filters?.page ?? 1) - 1) * pageSize;

      let query = supabase
        .from('fornecedores')
        .select('id, codigo, razao_social, nome_fantasia, cnpj, email, telefone, endereco, cidade, estado, cep, website, tipo, segmento, status, avaliacao, condicoes_pagamento, prazo_medio_entrega, integrado_api, api_endpoint, observacoes, limite_credito, saldo_comprometido, created_at, updated_at, created_by', paginar ? { count: 'exact' } : {})
        .order('razao_social', { ascending: true })
        .eq('organization_id', organizationId);

      // `nacional` é o "resto" na tela: `adaptToLegacy` classifica como
      // FABRICANTE tudo que não é internacional nem local. Usar `not in` mantém
      // essa mesma semântica (a coluna é NOT NULL, então nenhuma linha se perde).
      if (filters?.tipo === 'nacional') query = query.not('tipo', 'in', '(internacional,local)');
      else if (filters?.tipo && filters.tipo !== 'todos') query = query.eq('tipo', filters.tipo);
      if (filters?.status && filters.status !== 'todos') query = query.eq('status', filters.status);
      if (filters?.search) {
        const s = escapeIlike(filters.search);
        query = query.or(`razao_social.ilike.%${s}%,nome_fantasia.ilike.%${s}%,cnpj.ilike.%${s}%`);
      }

      if (paginar) query = query.range(from, from + pageSize - 1);

      const { data: rows, count, error: fetchError } = await query;
      if (fetchError) throw fetchError;
      return { data: (rows ?? []) as Fornecedor[], totalCount: count ?? (rows?.length ?? 0) };
    },
          enabled: !!user && !!organizationId,
    staleTime: 60_000,
  });

  const fornecedores = data?.data ?? [];
  const totalCount = data?.totalCount ?? 0;

  // CNPJ validation helper
  const validateCNPJ = useCallback((cnpj: string): boolean => {
    const clean = cnpj.replace(/\D/g, '');
    if (clean.length !== 14) return false;
    if (/^(\d)\1+$/.test(clean)) return false;
    const calc = (str: string, weights: number[]) =>
      str.split('').reduce((sum, d, i) => sum + parseInt(d, 10) * weights[i], 0);
    const w1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const w2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const d1 = calc(clean.slice(0, 12), w1) % 11;
    const check1 = d1 < 2 ? 0 : 11 - d1;
    if (parseInt(clean[12], 10) !== check1) return false;
    const d2 = calc(clean.slice(0, 13), w2) % 11;
    const check2 = d2 < 2 ? 0 : 11 - d2;
    return parseInt(clean[13], 10) === check2;
  }, []);

  // Create new fornecedor
  const createFornecedor = useCallback(async (input: CreateFornecedorInput) => {
    if (!user || !organizationId || !tenantId) {
          toast.error('Você precisa estar logado em uma organização');
      return null;
    }

    // Validate CNPJ if provided
    if (input.cnpj && input.cnpj.trim().length > 0) {
      if (!validateCNPJ(input.cnpj)) {
        toast.error('CNPJ inválido. Verifique os dígitos verificadores.');
        return null;
      }
    }

    // Validate email if provided
    if (input.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email)) {
      toast.error('Email inválido.');
      return null;
    }

        // QA J9-04: o comentario anterior aqui afirmava duas coisas que NAO valem mais.
        // (1) Nao existe UNIQUE global de CNPJ: `pg_constraint` sobre
        // `public.fornecedores` nao tem `fornecedores_cnpj_key`, e os unicos indices
        // unicos sao `fornecedores_pkey`, `uq_fornecedores_tenant_cnpj (tenant_id, cnpj)
        // WHERE cnpj IS NOT NULL` e `uq_fornecedores_tenant_codigo`. Ou seja, o mesmo
        // CNPJ PODE existir em duas empresas do grupo -- e isso e legitimo.
        // (2) A RLS nao esconde a empresa irma: as tres policies de `fornecedores` sao
        // por GRUPO (`tenant_in_my_group(tenant_id)`).
        //
        // Com isso, a checagem sem filtro de empresa fazia duas coisas erradas ao mesmo
        // tempo: VAZAVA a razao social do fornecedor de outra empresa do grupo na
        // mensagem de erro, e BLOQUEAVA um cadastro que o banco aceita. O pre-check
        // passa a usar o mesmo recorte do indice unico: (tenant_id, cnpj).
        const cnpjDigitos = somenteDigitos(input.cnpj);
        if (cnpjDigitos && tenantId) {
          const { data: cnpjExistente, error: erroChecagem } = await supabase
            .from('fornecedores')
            .select('id, razao_social')
            .eq('cnpj', cnpjDigitos)
            .eq('tenant_id', tenantId)
            .maybeSingle();
          if (erroChecagem) {
            logger.warn('Nao foi possivel checar CNPJ duplicado antes do insert', { error: erroChecagem });
          } else if (cnpjExistente) {
            toast.error(mensagemCnpjJaCadastrado(cnpjExistente.razao_social));
            return null;
          }
        }

    try {
      logger.info('Criando novo fornecedor', { razaoSocial: input.razao_social, cnpjMascarado: maskCnpj(input.cnpj) });
      // Generate codigo
      const { data: codeData } = await supabase.rpc('generate_sequential_number', {
        prefix: 'FOR',
        table_name: 'fornecedores'
      });

      const codigo = codeData || `FOR-${format(new Date(), 'yyyyMMddHHmmss')}`;

      const { data, error } = await supabase
        .from('fornecedores')
        .insert({
          codigo,
          razao_social: input.razao_social,
          nome_fantasia: input.nome_fantasia,
          cnpj: input.cnpj,
          email: input.email,
          telefone: input.telefone,
          endereco: input.endereco,
          cidade: input.cidade,
          estado: input.estado,
          cep: input.cep,
          website: input.website,
          tipo: input.tipo || 'nacional',
          segmento: input.segmento,
          condicoes_pagamento: input.condicoes_pagamento,
          observacoes: input.observacoes,
          created_by: user.id,
                    organization_id: organizationId,
                    tenant_id: tenantId,
        })
        .select()
        .single();

      if (error) {
        // O trigger `trg_fornecedores_recusa_cadastro_manual` recusa INSERT com
        // CNPJ quando o fornecedor ja e cadastro do Singu V2 (fonte da verdade).
        const mensagem = `${error.message ?? ''} ${error.details ?? ''}`;
        if (mensagem.includes('cadastrado no Singu')) {
          logger.warn('Cadastro manual bloqueado: fornecedor e do Singu', { input });
          toast.error(
            'Fornecedor e cadastrado no Singu V2 e sincronizado automaticamente. Selecione o fornecedor existente ou cadastre-o no Singu.',
          );
          return null;
        }
        logger.error('Erro ao inserir fornecedor no banco', { error, input });
        throw error;
      }

      // Audit Log
      await auditHelpers.logCreate(
        'fornecedor', 
        data.id, 
        `Fornecedor ${data.razao_social} cadastrado por ${user.email}`,
        data
      );

      logger.info('Fornecedor cadastrado com sucesso', { id: data.id, razaoSocial: data.razao_social });
      toast.success('Fornecedor cadastrado com sucesso!');
      queryClient.invalidateQueries({ queryKey: ['fornecedores'] });
      return data;
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : 'Erro desconhecido';
      logger.error('Erro fatal ao cadastrar fornecedor', { error: errorMessage, input });
          toast.error(mensagemDuplicidadeFornecedor(err) ?? 'Erro ao cadastrar fornecedor: ' + errorMessage);
      return null;
    }
  }, [user, tenantId, organizationId, queryClient, validateCNPJ]);

  // Update fornecedor
  const updateFornecedor = useCallback(async (id: string, updates: Partial<Fornecedor>) => {
    try {
      logger.info('Atualizando fornecedor', { id, updates });
      const { error } = await supabase
        .from('fornecedores')
        .update(updates)
        .eq('id', id);

      if (error) {
        logger.error('Erro ao atualizar fornecedor no banco', { error, id, updates });
        throw error;
      }

      toast.success('Fornecedor atualizado!');
      queryClient.invalidateQueries({ queryKey: ['fornecedores'] });
      return true;
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : 'Erro desconhecido';
      logger.error('Erro fatal ao atualizar fornecedor', { error: errorMessage, id });
      toast.error(mensagemDuplicidadeFornecedor(err) ?? 'Erro ao atualizar: ' + errorMessage);
      return false;
    }
  }, [queryClient]);

  // Delete fornecedor
  const deleteFornecedor = useCallback(async (id: string) => {
    try {
      logger.info('Excluindo fornecedor', { id });

      // Credito, pagamento e pedido sao historico e dinheiro (FKs RESTRICT/NO
      // ACTION no banco); documentos e historico de qualificacao sao o dossie de
      // compliance (RESTRICT desde 20261207330000). A exclusao e recusada
      // enquanto houver dependente, com o motivo na tela em vez de erro cru de FK.
      const [creditos, pagamentos, pedidos, documentos, qualificacoes] = await Promise.all([
        supabase.from('creditos_fornecedor').select('id', { count: 'exact', head: true }).eq('fornecedor_id', id),
        supabase.from('pagamentos').select('id', { count: 'exact', head: true }).eq('fornecedor_id', id),
        supabase.from('pedidos').select('id', { count: 'exact', head: true }).eq('fornecedor_id', id),
        supabase.from('supplier_documents').select('id', { count: 'exact', head: true }).eq('fornecedor_id', id),
        supabase.from('qualification_history').select('id', { count: 'exact', head: true }).eq('fornecedor_id', id),
      ]);

      const erroContagem =
        creditos.error ?? pagamentos.error ?? pedidos.error ?? documentos.error ?? qualificacoes.error;
      if (erroContagem) {
        logger.error('Nao foi possivel conferir dependencias do fornecedor', { error: erroContagem, id });
        toast.error('Nao foi possivel conferir o historico do fornecedor. Exclusao cancelada.');
        return false;
      }

      const dependentes = [
        { rotulo: 'credito(s) de fornecedor', total: creditos.count ?? 0 },
        { rotulo: 'pagamento(s)', total: pagamentos.count ?? 0 },
        { rotulo: 'pedido(s)', total: pedidos.count ?? 0 },
        { rotulo: 'documento(s) de compliance', total: documentos.count ?? 0 },
        { rotulo: 'registro(s) do historico de qualificacao', total: qualificacoes.count ?? 0 },
      ].filter((item) => item.total > 0);

      if (dependentes.length > 0) {
        logger.warn('Exclusao de fornecedor bloqueada por dependencias', { id, dependentes });
        toast.error(
          `Fornecedor com historico nao pode ser excluido: ${dependentes
            .map((item) => `${item.total} ${item.rotulo}`)
            .join(', ')}.`
        );
        return false;
      }

      const { error } = await supabase
        .from('fornecedores')
        .delete()
        .eq('id', id);

      if (error) {
        logger.error('Erro ao excluir fornecedor no banco', { error, id });
        throw error;
      }
      logger.info('Fornecedor excluído com sucesso', { id });

      toast.success('Fornecedor excluído!');
      queryClient.invalidateQueries({ queryKey: ['fornecedores'] });
      return true;
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : 'Erro desconhecido';
      logger.error('Erro fatal ao excluir fornecedor', { error: errorMessage, id });
      toast.error('Erro ao excluir: ' + errorMessage);
      return false;
    }
  }, [queryClient]);

  useRealtimeSubscription({
    tables: ['fornecedores'],
    queryKeysToInvalidate: [['fornecedores']],
    enabled: !!user,
  });

  return {
    fornecedores,
    totalCount,
    loading,
    error,
    refetch,
    createFornecedor,
    updateFornecedor,
    deleteFornecedor,
  };
}

// Hook for KPIs optimized with RPC and React Query
export function useFornecedoresKPIs() {
  // QA-014: o seletor de empresa do topo precisa recortar tambem os cartoes
  // de indicador, nao so a lista. `queryKeyPart` entra na chave para a troca
  // de empresa nao servir o numero da anterior do cache.
  const { empresaIds, queryKeyPart } = useEmpresaFilter();
  const { user, organizationId } = useAuth();

  const { data: kpis = { total: 0, ativos: 0, integradosApi: 0, mediaAvaliacao: 0 }, isLoading } = useQuery({
    // Mesma razão da chave de `usePagamentosKPIs`/`useSolicitacoesKPIs`: o prefixo
    // `['fornecedores']` (mutações e realtime) só alcança as chaves que começam por ele.
    queryKey: ['fornecedores', 'kpis', user?.id, organizationId, queryKeyPart],
    queryFn: async () => {
      if (!organizationId) return { total: 0, ativos: 0, integradosApi: 0, mediaAvaliacao: 0 };
      
      // QA-014: o seletor de empresa precisa recortar o KPI, nao so a lista.
      // `types.ts` e gerado pelo types-sync.yml e so ganha `p_empresa_ids`
      // depois do apply da migration 20261201220000 -- dai o cast; o helper
      // cuida da janela entre o deploy do front e o apply.
      const { data, error } = await chamarRpcComEmpresas<unknown, { p_organization_id: string }>(
        (p) => supabase.rpc('get_fornecedores_kpis', p as never) as unknown as Promise<RespostaRpc<unknown>>,
        { p_organization_id: organizationId },
        empresaIds,
      );

      if (error) {
        logger.error('Error fetching Fornecedores KPIs via RPC', { error });
        throw error;
      }

      return data as { 
        total: number; 
        ativos: number; 
        integradosApi: number; 
        mediaAvaliacao: number; 
      };
    },
    enabled: !!user && !!organizationId,
    staleTime: 60_000,
  });

  return { kpis, loading: isLoading };
}
