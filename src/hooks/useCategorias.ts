import { useCallback, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/features/auth';
import { logger } from '@/lib/logger';
import { toast } from '@/lib/feedbackToast';
import type { Database } from '@/integrations/supabase/types';
import {
  TABELAS_COM_CATEGORIA,
  mensagemExclusaoBloqueada,
  validarNomeCategoria,
} from '@/lib/categoriasCadastro';

export type Categoria = Pick<
  Database['public']['Tables']['categorias']['Row'],
  'id' | 'nome' | 'descricao' | 'ativo'
>;

/** Listas que leem `categorias` e precisam refletir a mudanca na hora. */
function invalidarListasDeCategoria(queryClient: ReturnType<typeof useQueryClient>) {
  for (const chave of ['categorias', 'categorias-list', 'fornecedores-by-category', 'fornecedor-categorias']) {
    queryClient.invalidateQueries({ queryKey: [chave] });
  }
}

/**
 * Cadastro local de categorias (criar, renomear, arquivar/reativar, excluir).
 * A escrita e restrita a admin/coordenador pela RLS (`categorias_escrita_admin_coord`);
 * quando a RLS barra, o UPDATE/DELETE devolve 0 linhas, e isso vira aviso de permissao.
 */
export function useCategorias() {
  const { user, tenantId, organizationId } = useAuth();
  const queryClient = useQueryClient();

  const { data, isLoading: loading, error, refetch } = useQuery({
    queryKey: ['categorias', 'cadastro', organizationId],
    queryFn: async (): Promise<Categoria[]> => {
      const { data: rows, error: erro } = await supabase
        .from('categorias')
        .select('id, nome, descricao, ativo')
        .eq('organization_id', organizationId!)
        .order('nome', { ascending: true });
      if (erro) throw erro;
      return (rows ?? []) as Categoria[];
    },
    enabled: !!user && !!organizationId,
    staleTime: 60_000,
  });

  const categorias = useMemo(() => data ?? [], [data]);

  const criarCategoria = useCallback(
    async (nome: string, descricao?: string): Promise<boolean> => {
      if (!tenantId || !organizationId) {
        toast.error('Você precisa estar logado em uma organização');
        return false;
      }
      const invalido = validarNomeCategoria(nome, categorias);
      if (invalido) {
        toast.error(invalido);
        return false;
      }
      const { error: erro } = await supabase.from('categorias').insert({
        nome: nome.trim(),
        descricao: descricao?.trim() || null,
        ativo: true,
        tenant_id: tenantId,
        organization_id: organizationId,
      });
      if (erro) {
        logger.error('Erro ao criar categoria', { error: erro });
        toast.error('Não foi possível criar a categoria: ' + erro.message);
        return false;
      }
      toast.success('Categoria criada!');
      invalidarListasDeCategoria(queryClient);
      return true;
    },
    [tenantId, organizationId, categorias, queryClient],
  );

  const atualizarCategoria = useCallback(
    async (
      id: string,
      campos: Partial<Pick<Categoria, 'nome' | 'descricao' | 'ativo'>>,
      mensagemOk = 'Categoria atualizada!',
    ): Promise<boolean> => {
      if (campos.nome !== undefined) {
        const invalido = validarNomeCategoria(campos.nome, categorias, id);
        if (invalido) {
          toast.error(invalido);
          return false;
        }
      }
      const { data: gravadas, error: erro } = await supabase
        .from('categorias')
        .update({
          ...campos,
          ...(campos.nome !== undefined ? { nome: campos.nome.trim() } : {}),
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .select('id');
      if (erro) {
        logger.error('Erro ao atualizar categoria', { error: erro, id });
        toast.error('Não foi possível atualizar a categoria: ' + erro.message);
        return false;
      }
      if (!gravadas || gravadas.length === 0) {
        toast.error('Sem permissão para alterar categorias (só administrador ou coordenador).');
        return false;
      }
      toast.success(mensagemOk);
      invalidarListasDeCategoria(queryClient);
      return true;
    },
    [categorias, queryClient],
  );

  const alternarAtivo = useCallback(
    (categoria: Categoria) =>
      atualizarCategoria(
        categoria.id,
        { ativo: !categoria.ativo },
        categoria.ativo ? 'Categoria arquivada.' : 'Categoria reativada.',
      ),
    [atualizarCategoria],
  );

  const excluirCategoria = useCallback(
    async (id: string): Promise<boolean> => {
      // Vinculo com fornecedor e estrategia de categoria estao em ON DELETE CASCADE: apagar
      // a categoria apagaria isso junto, em silencio. Entao a exclusao so segue sem uso.
      const contagens = await Promise.all(
        TABELAS_COM_CATEGORIA.map(async ({ tabela, coluna, rotulo }) => {
          // O tipo gerado nao une tabelas de colunas diferentes; so `id` e a coluna de FK sao usadas.
          const { count, error: erro } = await supabase
            .from(tabela as 'fornecedor_categorias')
            .select('id', { count: 'exact', head: true })
            .eq(coluna as 'categoria_id', id);
          return { rotulo, total: count ?? 0, erro };
        }),
      );
      if (contagens.some((c) => c.erro)) {
        logger.error('Nao foi possivel conferir o uso da categoria', { id });
        toast.error('Não foi possível conferir o uso da categoria. Exclusão cancelada.');
        return false;
      }
      if (contagens.some((c) => c.total > 0)) {
        toast.error(mensagemExclusaoBloqueada(contagens));
        return false;
      }
      const { data: apagadas, error: erro } = await supabase
        .from('categorias')
        .delete()
        .eq('id', id)
        .select('id');
      if (erro) {
        logger.error('Erro ao excluir categoria', { error: erro, id });
        toast.error('Não foi possível excluir a categoria. Se ela já foi usada, arquive em vez de excluir.');
        return false;
      }
      if (!apagadas || apagadas.length === 0) {
        toast.error('Sem permissão para excluir categorias (só administrador ou coordenador).');
        return false;
      }
      toast.success('Categoria excluída!');
      invalidarListasDeCategoria(queryClient);
      return true;
    },
    [queryClient],
  );

  return {
    categorias,
    loading,
    error,
    refetch,
    criarCategoria,
    atualizarCategoria,
    alternarAtivo,
    excluirCategoria,
  };
}
