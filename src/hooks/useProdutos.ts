import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/features/auth";
import {
  POR_PAGINA_PADRAO,
  intervaloDaPagina,
  termoDeBusca,
} from "@/hooks/catalogoPaginacao";

export interface Produto {
  id: string;
  codigo: string;
  nome: string;
  descricao: string | null;
  unidade: string;
  categoria_id: string | null;
  preco_medio: number | null;
  preco_referencia: number | null;
  ultimo_preco: number | null;
  estoque_minimo: number | null;
  codigo_unspsc: string | null;
  codigo_cnae: string | null;
  codigo_ncm: string | null;
  ativo: boolean | null;
  imagem_url: string | null;
  tags: string[] | null;
  fornecedor_preferencial_id: string | null;
  /** 'gifts' = copia do PIM (Promo Gifts V4); 'manual' = cadastro local. */
  origem: string | null;
  /** Quando esta linha foi copiada do PIM. `null` em produto manual. */
  gifts_sincronizado_em: string | null;
  created_at: string;
  updated_at: string;
  // Joined
  categoria_nome?: string;
  fornecedor_nome?: string;
}

/** Numeros do catalogo inteiro, vindos de `public.catalogo_produtos_resumo`. */
export interface ResumoDoCatalogo {
  total: number;
  ativos: number;
  com_referencia: number;
  preco_medio: number | null;
  /** Quantos produtos vieram do PIM (`origem = 'gifts'`). */
  do_gifts: number | null;
  /** Sincronizacao mais NOVA do espelho do Promo Gifts V4. */
  espelho_mais_recente: string | null;
  /** Sincronizacao mais ANTIGA: o produto que ficou para tras. */
  espelho_mais_antigo: string | null;
}

export interface OpcoesDoCatalogo {
  /** Texto digitado; filtra nome, codigo e descricao NO SERVIDOR. */
  busca?: string;
  /** `"all"` ou o id da categoria. */
  categoriaId?: string;
  /** Pagina pedida, base 1. */
  pagina?: number;
  /**
   * Produtos por pagina. **Ausente = comportamento antigo** (uma consulta so,
   * sem `range`), que e o que os consumidores que usam apenas `categorias`
   * (SolicitacaoFormSteps, DynamicApprovalMatrix, ApprovalRuleModal) e
   * `GestaoEstoque` continuam recebendo. Passar o valor liga a paginacao no
   * servidor e a busca no servidor.
   */
  porPagina?: number;
}

const COLUNAS_DO_PRODUTO = `
          id, codigo, nome, descricao, unidade, categoria_id,
          preco_medio, preco_referencia, ultimo_preco, estoque_minimo,
          codigo_unspsc, codigo_cnae, codigo_ncm, ativo, imagem_url, tags,
          fornecedor_preferencial_id, origem, gifts_sincronizado_em,
          created_at, updated_at,
          categorias(nome),
          fornecedores!produtos_fornecedor_preferencial_id_fkey(razao_social)
        `;

export function useProdutos(opcoes: OpcoesDoCatalogo = {}) {
  const { organizationId, tenantId } = useAuth();

  const paginado = typeof opcoes.porPagina === "number" && opcoes.porPagina > 0;
  const porPagina = paginado ? opcoes.porPagina! : POR_PAGINA_PADRAO;
  const pagina = Math.max(1, Math.trunc(opcoes.pagina ?? 1));
  const busca = termoDeBusca(opcoes.busca);
  const categoriaId = opcoes.categoriaId && opcoes.categoriaId !== "all" ? opcoes.categoriaId : null;

  const {
    data: pagina_de_produtos,
    isLoading,
    isFetching,
  } = useQuery({
    queryKey: ["produtos", organizationId, tenantId, paginado ? pagina : null, paginado ? porPagina : null, busca, categoriaId],
    queryFn: async () => {
      // Explicit columns: drops ~30% payload vs `*` on wide table.
      let consulta = supabase
        .from("produtos")
        .select(COLUNAS_DO_PRODUTO, { count: "exact" })
        .eq('organization_id', organizationId!);

      if (busca) {
        // `termoDeBusca` ja tirou virgula, parentese, ponto e curinga: sem isso
        // o texto do usuario quebraria a sintaxe do filtro `or` do PostgREST.
        consulta = consulta.or(
          `nome.ilike.%${busca}%,codigo.ilike.%${busca}%,descricao.ilike.%${busca}%`,
        );
      }
      if (categoriaId) consulta = consulta.eq("categoria_id", categoriaId);

      consulta = consulta.order("nome");
      if (paginado) {
        const [de, ate] = intervaloDaPagina(pagina, porPagina);
        consulta = consulta.range(de, ate);
      }

      const { data, error, count } = await consulta;
      if (error) throw error;
      const linhas = (data || []).map((p) => ({
        ...p,
        categoria_nome: (p as { categorias?: { nome?: string } | null }).categorias?.nome ?? null,
        fornecedor_nome: (p as { fornecedores?: { razao_social?: string } | null }).fornecedores?.razao_social ?? null,
      })) as Produto[];
      return { linhas, total: count ?? linhas.length };
    },
    enabled: !!organizationId,
    staleTime: 60_000,
    placeholderData: (anterior) => anterior,
  });

  const produtos = pagina_de_produtos?.linhas ?? [];
  const totalFiltrado = pagina_de_produtos?.total ?? 0;

  // Os quatro numeros do topo valem para o catalogo INTEIRO, nao para a pagina
  // nem para o filtro. Por isso vem de uma funcao do banco, e so no modo
  // paginado -- quem usa o hook so para `categorias` nao paga esta consulta.
  const { data: resumo, isLoading: carregandoResumo } = useQuery({
    queryKey: ["catalogo-produtos-resumo", organizationId],
    queryFn: async (): Promise<ResumoDoCatalogo | null> => {
      // Cast ate o types-sync.yml regenerar types.ts com a funcao nova.
      const chamarRpc = supabase.rpc as unknown as (
        nome: string,
        args: Record<string, unknown>,
      ) => Promise<{ data: ResumoDoCatalogo[] | null; error: { message: string } | null }>;
      const { data, error } = await chamarRpc("catalogo_produtos_resumo", {
        p_organization_id: organizationId!,
      });
      if (error) throw new Error(error.message);
      return data?.[0] ?? null;
    },
    enabled: !!organizationId && paginado,
    staleTime: 300_000,
  });

  const { data: categorias = [] } = useQuery({
    queryKey: ["categorias-list", organizationId],
    queryFn: async () => {
      const { data, error } = await supabase.from("categorias").select("id, nome").eq("ativo", true)
        .eq('organization_id', organizationId!)
        .order("nome");
      if (error) throw error;
      return data || [];
    },
    enabled: !!organizationId,
    staleTime: 300_000,
  });

  // Leitura apenas: o cadastro/edição de produto vive no PIM (Promo Gifts V4).
  return {
    produtos,
    isLoading,
    isFetching,
    categorias,
    /** Quantos produtos o filtro atual encontrou no servidor (não na página). */
    totalFiltrado,
    pagina,
    porPagina,
    /** Totais do catálogo inteiro; `null` enquanto carrega ou fora do modo paginado. */
    resumo: resumo ?? null,
    carregandoResumo,
  };
}
