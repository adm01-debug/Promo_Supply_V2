import { useCallback, useMemo } from 'react';
import { format } from 'date-fns';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/features/auth';
import { resolverTenantId } from '@/lib/tenant';
import { toast } from '@/lib/feedbackToast';
import { useRealtimeSubscription } from '@/hooks/useRealtimeSubscription';
import { escapeIlike } from '@/lib/supabaseQuery';
import { calcularAbatimentoCredito } from '@/lib/creditoFornecedor';
import { resumoAceite, validarAceiteItem, valorCreditoDevolucao, type ItemAceite } from '@/lib/devolucaoAceite';
import { validarRastreioDevolucao, type RastreioDevolucaoInput } from '@/lib/devolucaoRastreio';
import { getStorageTenantId, privateStoragePath } from '@/lib/storageFiles';
import { validarArquivoFoto, mesclarFotos, removerFoto, MAX_FOTOS_POR_ITEM } from '@/lib/devolucaoFotos';
import { logger } from '@/lib/logger';
import type { Database } from '@/integrations/supabase/types';

export type Devolucao = Database['public']['Tables']['devolucoes']['Row'] & {
  fornecedor?: { id: string; razao_social: string; nome_fantasia: string | null } | null;
  pedido?: { id: string; numero: string } | null;
  /**
   * NEG-12 (etapa 097): CD para onde a mercadoria devolvida volta. Coluna nasceu no
   * DDL da migration `devolucoes_localizacao_estoque`; opcional aqui porque a migration
   * pode ainda nao estar aplicada em todos os ambientes.
   */
  localizacao_estoque?: string | null;
};

export type DevolucaoItem = Database['public']['Tables']['devolucao_itens']['Row'];

export type CreditoFornecedor = Database['public']['Tables']['creditos_fornecedor']['Row'] & {
  fornecedor?: { id: string; razao_social: string; nome_fantasia: string | null } | null;
  devolucao?: { id: string; numero: string } | null;
};

export interface CreateDevolucaoInput {
  pedido_id?: string;
  fornecedor_id: string;
  tipo?: 'devolucao' | 'troca' | 'garantia';
  motivo: string;
  motivo_detalhe?: string;
  resolucao?: string;
  observacoes?: string;
  /** CD para onde a mercadoria volta (NEG-12/etapa 097). */
  localizacao_estoque?: string;
  itens: {
    pedido_item_id?: string;
    produto_id?: string;
    descricao: string;
    quantidade: number;
    valor_unitario: number;
    motivo?: string;
    /** Fotos do defeito (triagem) — sobem depois do item existir e viram `devolucao_itens.fotos`. */
    fotos?: File[];
  }[];
}

/**
 * NEG-12 (etapa 097): devolucao conferida nao dava entrada no estoque — 3 devolucoes em
 * producao com `estoque_movimentacoes.referencia_tipo='devolucao'` = 0 linhas. Devolucao de
 * mercadoria defeituosa/trocada volta fisicamente para o CD; repor o saldo e o que fecha o
 * ciclo. `reposicao` (fornecedor manda peca nova) e `reembolso`/`desconto_futuro` (o item
 * fica com o fornecedor ou e descartado) NAO dao entrada.
 */
const RESOLUCOES_COM_ENTRADA = new Set(['credito', 'reembolso_parcial']);

/** Status em que a mercadoria ja voltou para o CD e pode entrar no estoque. */
const STATUS_QUE_ESPERAM_ENTRADA = new Set(['aprovada', 'em_transito', 'recebida_fornecedor']);

const VALID_TRANSITIONS: Record<string, string[]> = {
  rascunho: ['solicitada', 'cancelada'],
  solicitada: ['aprovada', 'rejeitada', 'cancelada'],
  aprovada: ['em_transito', 'cancelada'],
  em_transito: ['recebida_fornecedor'],
  recebida_fornecedor: ['credito_emitido', 'reposicao_enviada', 'concluida'],
  credito_emitido: ['concluida'],
  reposicao_enviada: ['concluida'],
  concluida: [],
  rejeitada: ['solicitada'],
  cancelada: [],
};

export interface DevolucaoFilters {
  status?: string;
  search?: string;
  fornecedor_id?: string;
  /**
   * Opt-in. Com `page`, a consulta pagina no servidor (`.range` + `count`) e
   * `totalCount` passa a valer; sem `page`, a lista completa continua vindo.
   */
  page?: number;
  pageSize?: number;
}

export function useDevolucoes(filters?: DevolucaoFilters) {
  const { user, tenantId, organizationId } = useAuth();
  const queryClient = useQueryClient();

  const queryKey = useMemo(() => ['devolucoes', user?.id, filters?.status, filters?.search, filters?.fornecedor_id, filters?.page, filters?.pageSize], [user?.id, filters]);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey,
    queryFn: async () => {
      const paginar = typeof filters?.page === 'number';
      const pageSize = filters?.pageSize ?? 20;
      const from = ((filters?.page ?? 1) - 1) * pageSize;

      let query = supabase
        .from('devolucoes')
        .select('*', paginar ? { count: 'exact' } : {})
        .eq('tenant_id', resolverTenantId(tenantId, organizationId))
        .order('created_at', { ascending: false });

      if (filters?.status && filters.status !== 'todos') query = query.eq('status', filters.status);
      if (filters?.fornecedor_id) query = query.eq('fornecedor_id', filters.fornecedor_id);
      if (filters?.search) {
        const s = escapeIlike(filters.search);
        query = query.or(`numero.ilike.%${s}%,motivo_detalhe.ilike.%${s}%`);
      }
      if (paginar) query = query.range(from, from + pageSize - 1);

      const { data: devRows, count, error } = await query;
      if (error) throw error;
      const rows = (devRows || []) as unknown as Database['public']['Tables']['devolucoes']['Row'][];

      // Fetch related fornecedor + pedido separately to avoid embed FK issues
      const fornecedorIds = [...new Set(rows.map(r => r.fornecedor_id).filter(Boolean))] as string[];
      const pedidoIds = [...new Set(rows.map(r => r.pedido_id).filter(Boolean))] as string[];

      const [fornecedoresRes, pedidosRes] = await Promise.all([
        fornecedorIds.length
          ? supabase.from('fornecedores').select('id, razao_social, nome_fantasia').in('id', fornecedorIds)
          : Promise.resolve({ data: [] as Array<{ id: string; razao_social: string; nome_fantasia: string | null }>, error: null }),
        pedidoIds.length
          ? supabase.from('pedidos').select('id, numero').in('id', pedidoIds)
          : Promise.resolve({ data: [] as Array<{ id: string; numero: string }>, error: null }),
      ]);

      const fornecedoresMap = new Map((fornecedoresRes.data || []).map(f => [f.id, f]));
      const pedidosMap = new Map((pedidosRes.data || []).map(p => [p.id, p]));

      const comRelacoes = rows.map(r => ({
        ...r,
        fornecedor: r.fornecedor_id ? fornecedoresMap.get(r.fornecedor_id) ?? null : null,
        pedido: r.pedido_id ? pedidosMap.get(r.pedido_id) ?? null : null,
      })) as Devolucao[];

      return { data: comRelacoes, totalCount: count ?? comRelacoes.length };
    },
    enabled: !!user,
    staleTime: 30_000,
  });

  const devolucoes = useMemo(() => data?.data ?? [], [data]);
  const totalCount = data?.totalCount ?? 0;

  const createDevolucao = useCallback(async (input: CreateDevolucaoInput) => {
    if (!user) { toast.error('Você precisa estar logado'); return null; }

    // QA J8-05: a empresa era resolvida DEPOIS, dentro do `.map()` que monta os
    // itens -- e `resolverTenantId` LANCA quando nao ha empresa
    // (src/lib/tenant.ts:16). O throw saia direto para o catch do fim, que so
    // mostra toast: o `delete` de desfazer nunca rodava, porque ele vive dentro do
    // `if (itensError)`. O cabecalho, por sua vez, entrava mesmo sem empresa no
    // cliente (`tenant_id: tenantId || organizationId` aceita null, e o gatilho
    // BEFORE INSERT `a_fill_tenant_id` preenche a partir de user_tenants/profiles).
    // Resultado medido em producao: `devolucoes` com 3 linhas e `devolucao_itens`
    // com 0 -- tres devolucoes orfas somando R$ 4.481,25, com valor_total cheio e
    // nenhum item.
    //
    // Resolver a empresa ANTES do primeiro insert e o unico jeito de nada ser
    // gravado quando ela falta.
    let tenantDaDevolucao: string;
    try {
      tenantDaDevolucao = resolverTenantId(tenantId, organizationId);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Sua sessão não está vinculada a nenhuma empresa');
      return null;
    }

    try {
      const { data: numData } = await supabase.rpc('generate_sequential_number', { prefix: 'DEV', table_name: 'devolucoes' });
      const numero = numData || `DEV-${format(new Date(), 'yyyyMMddHHmmss')}`;
      const valorTotal = input.itens.reduce((s, i) => s + i.quantidade * i.valor_unitario, 0);

      const { data, error } = await supabase.from('devolucoes').insert({
        numero,
        pedido_id: input.pedido_id,
        fornecedor_id: input.fornecedor_id,
        solicitante_id: user.id,
        tipo: input.tipo || 'devolucao',
        motivo: input.motivo,
        motivo_detalhe: input.motivo_detalhe,
        resolucao: input.resolucao || 'credito',
        observacoes: input.observacoes,
        valor_total: valorTotal,
        status: 'solicitada',
        tenant_id: tenantDaDevolucao,
        localizacao_estoque: input.localizacao_estoque ?? null,
      } as never).select().single();
      if (error) throw error;

      if (input.itens.length > 0) {
        const itens = input.itens.map(i => ({
          devolucao_id: data.id,
          tenant_id: tenantDaDevolucao,
          pedido_item_id: i.pedido_item_id,
          descricao: i.descricao,
          quantidade: i.quantidade,
          valor_unitario: i.valor_unitario,
          valor_total: i.quantidade * i.valor_unitario,
          motivo: i.motivo || input.motivo,
          produto_id: i.produto_id ?? null,
        }));
        // QA J8-05: antes isto cobria SO o erro do PostgREST. Qualquer excecao
        // lancada no meio (a de `resolverTenantId` era a real) escapava para o catch
        // do fim e deixava o cabecalho orfao. Agora qualquer falha daqui para baixo
        // cai no mesmo desfazer.
        let itensError: { message: string } | null = null;
        let itensGravados: { id: string }[] = [];
        try {
          const { data: inseridos, error } = await supabase.from('devolucao_itens').insert(itens).select('id');
          itensError = error ?? null;
          itensGravados = inseridos ?? [];
        } catch (err: unknown) {
          itensError = { message: err instanceof Error ? err.message : 'Erro desconhecido ao gravar os itens' };
        }
        if (itensError) {
          // Cabecalho e itens sao um par: sem os itens a devolucao fica com
          // valor_total e nenhum item. Desfaz o cabecalho em vez de deixar a
          // linha orfa (o operador veria "erro ao criar" e criaria outra).
          const { error: desfazerError } = await supabase.from('devolucoes').delete().eq('id', data.id);
          queryClient.invalidateQueries({ queryKey: ['devolucoes'] });
          if (desfazerError) {
            throw new Error(`Os itens da devolucao ${numero} nao foram gravados (${itensError.message}) e o cabecalho NAO foi removido: ${desfazerError.message}`);
          }
          throw new Error(`Os itens da devolucao ${numero} nao foram gravados (${itensError.message}) e a devolucao foi desfeita.`);
        }

        // Fotos do defeito (triagem): sobem depois que o item existe (precisa do id para o
        // caminho do storage). Falha aqui nao desfaz a devolucao nem o item — a mercadoria e
        // o registro ja existem, so a evidencia fotografica que fica faltando; o operador e
        // avisado por item para poder subir de novo depois.
        const falhasDeFoto: string[] = [];
        const storageTenantId = input.itens.some(i => i.fotos?.length)
          ? (await getStorageTenantId(user.id, tenantId).catch(() => null))
          : null;
        for (let idx = 0; idx < input.itens.length; idx++) {
          const fotos = input.itens[idx].fotos;
          const itemId = itensGravados[idx]?.id;
          if (!fotos || fotos.length === 0 || !itemId) continue;
          if (!storageTenantId) { falhasDeFoto.push(...fotos.map(f => f.name)); continue; }
          const caminhosSalvos: string[] = [];
          for (const file of fotos) {
            const erroValidacao = validarArquivoFoto(file);
            if (erroValidacao) { falhasDeFoto.push(erroValidacao); continue; }
            const filePath = privateStoragePath(storageTenantId, user.id, 'devolucoes', data.id, itemId, `${Date.now()}-${file.name}`);
            const { error: uploadError } = await supabase.storage.from('documentos').upload(filePath, file);
            if (uploadError) {
              logger.error('Erro ao subir foto de devolucao', { error: uploadError });
              falhasDeFoto.push(file.name);
            } else {
              caminhosSalvos.push(filePath);
            }
          }
          if (caminhosSalvos.length > 0) {
            const { fotos: fotosFinal } = mesclarFotos(null, caminhosSalvos);
            const { error: updateFotosError } = await supabase
              .from('devolucao_itens')
              .update({ fotos: fotosFinal } as never)
              .eq('id', itemId);
            if (updateFotosError) {
              logger.error('Erro ao gravar fotos do item de devolucao', { error: updateFotosError });
              falhasDeFoto.push(...caminhosSalvos);
            }
          }
        }
        if (falhasDeFoto.length > 0) {
          toast.warning(`${falhasDeFoto.length} foto(s) não foram salvas`, {
            description: 'A devolução foi criada normalmente; suba essas fotos de novo pelo detalhe da devolução.',
            duration: 12000,
          });
        }
      }

      toast.success('Devolução criada com sucesso!');
      queryClient.invalidateQueries({ queryKey: ['devolucoes'] });
      return data;
    } catch (err: unknown) {
      toast.error('Erro ao criar devolução: ' + (err instanceof Error ? err.message : 'Erro desconhecido'));
      return null;
    }
  }, [user, queryClient, tenantId, organizationId]);

  const updateStatus = useCallback(async (id: string, newStatus: string) => {
    const dev = devolucoes.find(d => d.id === id);
    if (!dev) { toast.error('Devolução não encontrada'); return false; }
    const allowed = VALID_TRANSITIONS[dev.status];
    if (allowed && !allowed.includes(newStatus)) {
      toast.error(`Transição inválida: ${dev.status} → ${newStatus}`);
      return false;
    }

    try {
      const updates: Database['public']['Tables']['devolucoes']['Update'] = { status: newStatus };
      if (newStatus === 'aprovada') updates["data_aprovacao"] = new Date().toISOString();
      if (newStatus === 'em_transito') updates["data_envio"] = new Date().toISOString();
      if (newStatus === 'recebida_fornecedor') updates["data_recebimento_fornecedor"] = new Date().toISOString();

      const { data: gravadas, error } = await supabase
        .from('devolucoes')
        .update(updates)
        .eq('id', id)
        .select('id');
      if (error) throw error;

      // UPDATE barrado por policy de RLS devolve 0 linhas e nenhum erro: sem esta
      // conferencia o hook anunciava o novo status com o banco intacto.
      if (!gravadas || gravadas.length === 0) {
        toast.error('Nada foi gravado: devolucao inexistente ou sem permissao para mudar o status.');
        return false;
      }

      // NEG-12 (etapa 097): a mercadoria voltou ao CD — da entrada no estoque em
      // `localizacao_estoque` (a que o operador escolheu no formulario). Sem localizacao
      // nao da para escolher o CD: nada e gravado e o operador e avisado, porque chutar
      // "CD-Principal" inflaria o saldo de um CD onde a peca nao esta.
      if (newStatus === 'recebida_fornecedor' && !RESOLUCOES_COM_ENTRADA.has(dev.resolucao ?? 'credito')) {
        // reposicao/reembolso/desconto: nada volta ao estoque da empresa.
      } else if (newStatus === 'recebida_fornecedor') {
        const localizacao = dev.localizacao_estoque;
        const { data: itensDev, error: itensErro } = await supabase
          .from('devolucao_itens')
          .select('id, descricao, quantidade, pedido_item_id')
          .eq('devolucao_id', id);
        if (itensErro) throw new Error(`Nao foi possivel ler os itens da devolucao: ${itensErro.message}`);

        const itensComProduto = (itensDev ?? []).filter((i) => i.pedido_item_id);
        const idPedidoItem = itensComProduto.map((i) => i.pedido_item_id as string);
        const produtoPorPedidoItem = new Map<string, string>();
        if (idPedidoItem.length > 0) {
          const { data: pedidoItens, error: pedidoItensErro } = await supabase
            .from('pedido_itens')
            .select(' id, produto_id')
            .in('id', idPedidoItem);
          if (pedidoItensErro) throw new Error(`Nao foi possivel ler os itens do pedido: ${pedidoItensErro.message}`);
          for (const pi of pedidoItens ?? []) {
            if (pi.produto_id) produtoPorPedidoItem.set(pi.id, pi.produto_id);
          }
        }

        const produtos = Array.from(new Set(produtoPorPedidoItem.values()));
        if (!localizacao || produtos.length === 0) {
          toast.warning(
            'Devolucao recebida, mas sem entrada no estoque: informe a localizacao de estorno e vincule os itens ao pedido para o estoque ser reposto.'
          );
        } else {
          const { data: linhasEstoque, error: estoqueErro } = await supabase
            .from('estoque')
            .select('id, produto_id, localizacao')
            .in('produto_id', produtos)
            .eq('localizacao', localizacao);
          if (estoqueErro) throw new Error(`Nao foi possivel ler o estoque: ${estoqueErro.message}`);
          const estoquePorProduto = new Map((linhasEstoque ?? []).map((e) => [e.produto_id, e.id]));

          const movimentos = itensComProduto
            .map((item) => ({
              estoque_id: estoquePorProduto.get(produtoPorPedidoItem.get(item.pedido_item_id as string) ?? '') ?? '',
              organization_id: organizationId ?? '',
              tipo: 'entrada' as const,
              quantidade: item.quantidade,
              motivo: `Devolucao ${dev.numero} recebida`,
              referencia_tipo: 'devolucao',
              referencia_id: id,
              usuario_id: user?.id ?? null,
            }))
            .filter((m) => m.estoque_id && m.organization_id);

          if (movimentos.length > 0) {
            const { error: movErro } = await supabase.from('estoque_movimentacoes').insert(movimentos);
            if (movErro) {
              toast.error(`Status gravado, mas a entrada no estoque falhou: ${movErro.message}`);
            } else {
              queryClient.invalidateQueries({ queryKey: ['estoque'] });
              toast.success('Mercadoria devolvida deu entrada no estoque.');
            }
          } else {
            toast.warning(
              `Nenhum item casou com o estoque de "${localizacao}": a entrada nao foi lancada.`
            );
          }
        }
      }

      // O status ja foi gravado: qualquer recusa daqui para baixo tem que devolver a
      // devolucao ao status anterior, senao ela fica presa em "credito_emitido" sem
      // credito nenhum (mesmo cuidado do NEG-12).
      const desfazerStatus = async (motivo: string) => {
        const { data: revertidas, error: rollbackError } = await supabase
          .from('devolucoes')
          .update({ status: dev.status })
          .eq('id', id)
          .select('id');
        queryClient.invalidateQueries({ queryKey: ['devolucoes'] });
        const revertido = !rollbackError && (revertidas?.length ?? 0) > 0;
        toast.error(
          revertido
            ? `${motivo} Status mantido em "${dev.status}".`
            : `${motivo} Status NAO revertido: a devolucao segue em "credito_emitido".`,
        );
        return false;
      };

      // Auto-generate credit when status is credito_emitido
      if (newStatus === 'credito_emitido' && dev.fornecedor_id) {
        // QA J8-25: o credito era sempre o valor_total pedido, mesmo quando o
        // fornecedor aceitava menos. A triagem por item (`quantidade_aceita` /
        // `estado_item`) agora manda no valor; sem triagem nada muda.
        const { data: itensTriagem, error: triagemError } = await supabase
          .from('devolucao_itens')
          .select('id, descricao, quantidade, valor_unitario, quantidade_aceita, estado_item')
          .eq('devolucao_id', id);
        if (triagemError) {
          return desfazerStatus(`Credito nao gerado: nao foi possivel conferir os itens (${triagemError.message}).`);
        }
        const itens = (itensTriagem ?? []) as ItemAceite[];
        const valorCredito = valorCreditoDevolucao(itens, dev.valor_total ?? 0);
        if (valorCredito <= 0) {
          // Credito de R$ 0,00 nao serve para nada e sujaria a carteira do fornecedor.
          return desfazerStatus('O fornecedor nao aceitou nenhum item: nao ha credito a emitir.');
        }
        const resumo = resumoAceite(itens);
        const descricaoCredito = resumo.triados > 0 && valorCredito !== (dev.valor_total ?? 0)
          ? `Crédito ref. devolução ${dev.numero} (${resumo.triados}/${resumo.totalItens} itens triados; pedido ${dev.valor_total})`
          : `Crédito ref. devolução ${dev.numero}`;
        const { error: creditoError } = await supabase.from('creditos_fornecedor').insert({
          fornecedor_id: dev.fornecedor_id,
          devolucao_id: id,
          tipo: 'credito_devolucao',
          valor: valorCredito,
          saldo: valorCredito,
          descricao: descricaoCredito,
          created_by: user?.id,
          tenant_id: tenantId || organizationId,
        } as never);
        if (creditoError) {
          // Credito e status sao um par: se o credito nao gravou, o status volta para o anterior
          // em vez de deixar a devolucao presa em credito_emitido sem nenhum credito.
          return desfazerStatus(`Credito nao gerado: ${creditoError.message}.`);
        }
        toast.success(`Crédito de ${valorCredito.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} gerado automaticamente!`);
      }

      toast.success('Status atualizado!');
      queryClient.invalidateQueries({ queryKey: ['devolucoes'] });
      queryClient.invalidateQueries({ queryKey: ['creditos-fornecedor'] });
      return true;
    } catch (err: unknown) {
      toast.error('Erro: ' + (err instanceof Error ? err.message : 'Erro desconhecido'));
      return false;
    }
  }, [devolucoes, user, queryClient, tenantId, organizationId]);

  const atualizarRastreio = useCallback(async (id: string, input: RastreioDevolucaoInput) => {
    const { valores, erros } = validarRastreioDevolucao(input);
    const primeiroErro = Object.values(erros)[0];
    if (primeiroErro) { toast.error(primeiroErro); return false; }

    try {
      const { data: gravadas, error } = await supabase
        .from('devolucoes')
        .update(valores)
        .eq('id', id)
        .select('id');
      if (error) throw error;

      // UPDATE barrado por RLS devolve 0 linhas e nenhum erro (mesmo cuidado de updateStatus).
      if (!gravadas || gravadas.length === 0) {
        toast.error('Nada foi gravado: devolucao inexistente ou sem permissao para editar o envio.');
        return false;
      }

      toast.success('Dados de envio da devolução salvos!');
      queryClient.invalidateQueries({ queryKey: ['devolucoes'] });
      return true;
    } catch (err: unknown) {
      // PostgrestError chega como objeto `{ message }` (nem sempre instancia de Error).
      const mensagem = (err as { message?: string } | null)?.message || 'Erro desconhecido';
      toast.error('Erro ao salvar dados de envio: ' + mensagem);
      return false;
    }
  }, [queryClient]);

  /**
   * Grava a triagem do fornecedor por item (QA J8-25): quanto de cada peça foi
   * aceito e em que estado ela voltou. Alimenta o valor do crédito.
   */
  const atualizarAceiteItens = useCallback(async (
    devolucaoId: string,
    itens: { id: string; quantidade: number; quantidade_aceita: number; estado_item: string }[],
  ) => {
    if (itens.length === 0) { toast.error('Nenhum item para salvar.'); return false; }
    for (const item of itens) {
      const erro = validarAceiteItem(item.quantidade, item.quantidade_aceita, item.estado_item);
      if (erro) { toast.error(erro); return false; }
    }
    try {
      for (const item of itens) {
        const { data: gravadas, error } = await supabase
          .from('devolucao_itens')
          .update({
            quantidade_aceita: Math.floor(item.quantidade_aceita),
            estado_item: item.estado_item,
          })
          .eq('id', item.id)
          .eq('devolucao_id', devolucaoId)
          .select('id');
        if (error) throw error;
        if (!gravadas || gravadas.length === 0) {
          toast.error('Nada foi gravado: item inexistente ou sem permissao para registrar o aceite.');
          return false;
        }
      }
      toast.success('Aceite do fornecedor registrado. O credito vai usar essas quantidades.');
      queryClient.invalidateQueries({ queryKey: ['devolucao-itens', devolucaoId] });
      return true;
    } catch (err: unknown) {
      const mensagem = (err as { message?: string } | null)?.message || 'Erro desconhecido';
      toast.error('Erro ao salvar o aceite: ' + mensagem);
      return false;
    }
  }, [queryClient]);

  const deleteDevolucao = useCallback(async (id: string) => {
    try {
      // Devolucao que ja gerou credito nao pode ser apagada: a FK de
      // creditos_fornecedor.devolucao_id e SET NULL e o credito ficaria orfao,
      // com saldo sem origem.
      const devolucao = devolucoes.find((item) => item.id === id);
      const { count, error: erroCredito } = await supabase
        .from('creditos_fornecedor')
        .select('id', { count: 'exact', head: true })
        .eq('devolucao_id', id);

      if (erroCredito) {
        toast.error('Nao foi possivel conferir o credito da devolucao. Exclusao cancelada.');
        return false;
      }

      if ((count ?? 0) > 0 || devolucao?.status === 'credito_emitido') {
        toast.error(
          'Devolucao com credito gerado nao pode ser excluida: o credito do fornecedor ficaria sem origem.'
        );
        return false;
      }

      const { data: excluidas, error } = await supabase.from('devolucoes').delete().eq('id', id).select('id');
      if (error) throw error;

      // DELETE barrado por policy de RLS devolve 0 linhas e nenhum erro.
      if (!excluidas || excluidas.length === 0) {
        toast.error('Nada foi excluido: devolucao inexistente ou sem permissao para excluir.');
        return false;
      }

      toast.success('Devolução excluída!');
      queryClient.invalidateQueries({ queryKey: ['devolucoes'] });
      return true;
    } catch (err: unknown) {
      toast.error('Erro: ' + (err instanceof Error ? err.message : 'Erro desconhecido'));
      return false;
    }
  }, [devolucoes, queryClient]);

  /**
   * Fotos do defeito adicionadas depois da criacao (triagem acontece ao receber/conferir o
   * item, nem sempre no ato do pedido de devolucao). Mesmo bucket/caminho do upload na
   * criacao; mescla com `mesclarFotos` para nao estourar o limite por item.
   */
  const uploadFotosItem = useCallback(async (itemId: string, devolucaoId: string, files: File[]) => {
    if (!user) { toast.error('Você precisa estar logado'); return false; }
    if (files.length === 0) return true;

    const storageTenantId = await getStorageTenantId(user.id, tenantId).catch(() => null);
    if (!storageTenantId) {
      toast.error('Sua sessão não está vinculada a nenhuma empresa — não dá para subir fotos.');
      return false;
    }

    const { data: itemAtual, error: erroItem } = await supabase
      .from('devolucao_itens')
      .select('fotos')
      .eq('id', itemId)
      .maybeSingle();
    if (erroItem || !itemAtual) {
      toast.error('Item da devolução não encontrado.');
      return false;
    }

    const falhas: string[] = [];
    const caminhosSalvos: string[] = [];
    for (const file of files) {
      const erroValidacao = validarArquivoFoto(file);
      if (erroValidacao) { falhas.push(erroValidacao); continue; }
      const filePath = privateStoragePath(storageTenantId, user.id, 'devolucoes', devolucaoId, itemId, `${Date.now()}-${file.name}`);
      const { error: uploadError } = await supabase.storage.from('documentos').upload(filePath, file);
      if (uploadError) {
        logger.error('Erro ao subir foto de devolucao', { error: uploadError });
        falhas.push(file.name);
      } else {
        caminhosSalvos.push(filePath);
      }
    }

    if (caminhosSalvos.length > 0) {
      const { fotos: fotosFinal, descartadas } = mesclarFotos(itemAtual.fotos, caminhosSalvos);
      const { error: updateError } = await supabase.from('devolucao_itens').update({ fotos: fotosFinal } as never).eq('id', itemId);
      if (updateError) {
        toast.error('Erro ao salvar as fotos: ' + updateError.message);
        return false;
      }
      if (descartadas > 0) {
        toast.warning(`Limite de ${MAX_FOTOS_POR_ITEM} fotos por item: ${descartadas} não foram salvas.`);
      }
      queryClient.invalidateQueries({ queryKey: ['devolucao-itens', devolucaoId] });
    }

    if (falhas.length > 0) {
      toast.warning(`${falhas.length} foto(s) não foram enviadas`, { description: falhas.join(', '), duration: 10000 });
    }
    return caminhosSalvos.length > 0;
  }, [user, tenantId, queryClient]);

  const removerFotoItem = useCallback(async (itemId: string, devolucaoId: string, caminho: string) => {
    const { data: itemAtual, error: erroItem } = await supabase
      .from('devolucao_itens')
      .select('fotos')
      .eq('id', itemId)
      .maybeSingle();
    if (erroItem || !itemAtual) {
      toast.error('Item da devolução não encontrado.');
      return false;
    }
    const fotosRestantes = removerFoto(itemAtual.fotos, caminho);
    const { error: updateError } = await supabase.from('devolucao_itens').update({ fotos: fotosRestantes } as never).eq('id', itemId);
    if (updateError) {
      toast.error('Erro ao remover a foto: ' + updateError.message);
      return false;
    }
    // Best-effort: o registro já saiu do array mesmo se o arquivo não puder ser apagado do bucket.
    await supabase.storage.from('documentos').remove([caminho]).catch((err) => logger.error('Erro ao apagar foto do storage', { err }));
    queryClient.invalidateQueries({ queryKey: ['devolucao-itens', devolucaoId] });
    return true;
  }, [queryClient]);

  useRealtimeSubscription({
    tables: ['devolucoes'],
    queryKeysToInvalidate: [['devolucoes']],
    enabled: !!user,
  });

  return { devolucoes, totalCount, loading: isLoading, error: error?.message || null, refetch, createDevolucao, updateStatus, atualizarRastreio, atualizarAceiteItens, deleteDevolucao, uploadFotosItem, removerFotoItem };
}

export function useCreditosFornecedor(fornecedorId?: string) {
  const { user, tenantId, organizationId } = useAuth();
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['creditos-fornecedor', user?.id, fornecedorId],
    queryFn: async () => {
      let query = supabase
        .from('creditos_fornecedor')
        .select('*')
        .order('created_at', { ascending: false });
      if (fornecedorId) query = query.eq('fornecedor_id', fornecedorId);
      query = query.eq('tenant_id', resolverTenantId(tenantId, organizationId));
      const { data: credRows, error } = await query;
      if (error) throw error;
      const rows = (credRows || []) as unknown as Database['public']['Tables']['creditos_fornecedor']['Row'][];

      // Fetch related fornecedor + devolucao separately to avoid embed FK issues
      const fornecedorIds = [...new Set(rows.map(r => r.fornecedor_id).filter(Boolean))] as string[];
      const devolucaoIds = [...new Set(rows.map(r => r.devolucao_id).filter(Boolean))] as string[];

      const [fornecedoresRes, devolucoesRes] = await Promise.all([
        fornecedorIds.length
          ? supabase.from('fornecedores').select('id, razao_social, nome_fantasia').in('id', fornecedorIds)
          : Promise.resolve({ data: [] as Array<{ id: string; razao_social: string; nome_fantasia: string | null }>, error: null }),
        devolucaoIds.length
          ? supabase.from('devolucoes').select('id, numero').in('id', devolucaoIds)
          : Promise.resolve({ data: [] as Array<{ id: string; numero: string }>, error: null }),
      ]);

      const fornecedoresMap = new Map((fornecedoresRes.data || []).map(f => [f.id, f]));
      const devolucoesMap = new Map((devolucoesRes.data || []).map(d => [d.id, d]));

      return rows.map(r => ({
        ...r,
        fornecedor: r.fornecedor_id ? fornecedoresMap.get(r.fornecedor_id) ?? null : null,
        devolucao: r.devolucao_id ? devolucoesMap.get(r.devolucao_id) ?? null : null,
      })) as CreditoFornecedor[];
    },
    enabled: !!user,
    staleTime: 30_000,
  });

  const creditos = useMemo(() => data ?? [], [data]);
  const saldoTotal = creditos.filter(c => c.status === 'ativo').reduce((s, c) => s + (Number(c.saldo) || 0), 0);

  const utilizarCredito = useCallback(async (creditoId: string, valor: number, pagamentoId?: string) => {
    const credito = creditos.find(c => c.id === creditoId);
    if (!credito || credito.saldo < valor) { toast.error('Saldo insuficiente'); return false; }
    try {
      const abatimento = calcularAbatimentoCredito(
        { saldo: credito.saldo, valor_utilizado: credito.valor_utilizado },
        valor,
      );
      const { data: gravados, error } = await supabase.from('creditos_fornecedor').update({
        ...abatimento,
        utilizado_em_pagamento_id: pagamentoId,
      }).eq('id', creditoId).select('id');
      if (error) throw error;

      // UPDATE barrado por RLS nao devolve erro, so 0 linhas: sem isso o app
      // anunciava o credito usado com o saldo do fornecedor intacto.
      if (!gravados || gravados.length === 0) {
        toast.error('Nada foi gravado: credito inexistente ou sem permissao para utiliza-lo.');
        return false;
      }

      toast.success(`Crédito de ${valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} utilizado!`);
      queryClient.invalidateQueries({ queryKey: ['creditos-fornecedor'] });
      return true;
    } catch (err: unknown) {
      toast.error('Erro: ' + (err instanceof Error ? err.message : 'Erro desconhecido'));
      return false;
    }
  }, [creditos, queryClient]);

  useRealtimeSubscription({
    tables: ['creditos_fornecedor'],
    queryKeysToInvalidate: [['creditos-fornecedor']],
    enabled: !!user,
  });

  return { creditos, saldoTotal, loading: isLoading, utilizarCredito };
}

/**
 * Itens da devolução com as fotos de defeito (`devolucao_itens.fotos`). Consulta própria
 * para não carregar a lista inteira de `useDevolucoes` com as fotos de toda devolução.
 */
export function useDevolucaoItens(devolucaoId: string | undefined) {
  const { data: itens = [], isLoading, refetch } = useQuery({
    queryKey: ['devolucao-itens', devolucaoId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('devolucao_itens')
        .select('id, descricao, quantidade, motivo, fotos, valor_unitario, quantidade_aceita, estado_item')
        .eq('devolucao_id', devolucaoId as string);
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!devolucaoId,
  });
  return { itens, loading: isLoading, refetch };
}

export function useDevolucoesKPIs() {
  const { user, tenantId, organizationId } = useAuth();
  const { data: kpis = { total: 0, abertas: 0, emTransito: 0, concluidas: 0, valorTotal: 0, taxaDevolucao: 0 }, isLoading } = useQuery({
    // Chave dentro do namespace `devolucoes`: as mutações (`:147,156,213,226,268`) e o
    // realtime invalidam o prefixo `['devolucoes']`, e o match do TanStack é posicional —
    // um namespace irmão (`devolucoes-kpis`) ficaria fora do alcance dos cartões.
    queryKey: ['devolucoes', 'kpis', user?.id, tenantId ?? organizationId],
    queryFn: async () => {
      const { data, error } = await supabase.from('devolucoes').select('status, valor_total').eq('tenant_id', resolverTenantId(tenantId, organizationId));
      if (error) throw error;
      const all = data || [];
      const abertas = all.filter(d => ['rascunho', 'solicitada', 'aprovada'].includes(d.status)).length;
      const emTransito = all.filter(d => d.status === 'em_transito').length;
      const concluidas = all.filter(d => d.status === 'concluida').length;
      return {
        total: all.length,
        abertas,
        emTransito,
        concluidas,
        valorTotal: all.reduce((s, d) => s + (d.valor_total || 0), 0),
        taxaDevolucao: all.length > 0 ? Math.round((concluidas / all.length) * 100) : 0,
      };
    },
    enabled: !!user,
    staleTime: 60_000,
  });
  return { kpis, loading: isLoading };
}
