// Tipo base com os joins da lista, sem importar o barril da feature: o barril
// exporta o proprio hook que usa a regra de transicao daqui, e isso fechava um
// ciclo `useSolicitacoes -> features/solicitacoes/index -> solicitacoesHelpers`.
import type { Database } from "@/integrations/supabase/types";

type Solicitacao = Database["public"]["Tables"]["solicitacoes"]["Row"] & {
  grupo_producao?: string | null;
  grupo_material?: string | null;
  quantidade_compra?: number | null;
  fornecedor?: { razao_social: string; nome_fantasia: string | null } | null;
  categoria?: { nome: string } | null;
  organization?: { name: string } | null;
  cost_center?: { name: string; code: string } | null;
};
import type { Solicitacao as MockSolicitacao, LegacySolicitacao } from "@/types/legacyTypes";
import { nullishStr, nullishNum } from "@/lib/dbMapping";
import { parseLocalDate } from "@/lib/dateUtils";
import { referenciasDaOrigem } from "@/pages/solicitacoes/origemDaSolicitacao";

// Map DB status to legacy status for UI compatibility
export const mapDbStatusToLegacy = (status: Solicitacao['status']): MockSolicitacao['status'] => {
  const mapping: Record<Solicitacao['status'], MockSolicitacao['status']> = {
    'pendente': 'AGUARDANDO_COTACAO',
    'em_cotacao': 'EM_COTACAO',
    'aprovada': 'FORNECEDOR_SELECIONADO',
    'em_andamento': 'AGUARDANDO_PAGAMENTO',
    'concluida': 'ENTREGUE',
    'rejeitada': 'REJEITADA',
    'cancelada': 'CANCELADA',
  };
  return mapping[status] || 'AGUARDANDO_COTACAO';
};

export const mapLegacyStatusToDb = (legacyStatus: string): Solicitacao['status'] => {
  const mapping: Record<string, Solicitacao['status']> = {
    'AGUARDANDO_COTACAO': 'pendente',
    'EM_COTACAO': 'em_cotacao',
    'FORNECEDOR_SELECIONADO': 'aprovada',
    'AGUARDANDO_PAGAMENTO': 'em_andamento',
    'PAGO': 'concluida',
    'EM_TRANSITO': 'concluida',
    'ENTREGUE': 'concluida',
    'PEDIDO_GERADO': 'em_andamento',
    'REJEITADA': 'rejeitada',
    'CANCELADA': 'cancelada',
  };
  return mapping[legacyStatus] || 'pendente';
};

/** Rotulo do card quando a solicitacao nao tem gestor gravado (dado legado). */
export const SEM_GESTOR = 'Sem gestor';

/** Rotulo do card quando ha gestor gravado mas o nome do perfil nao carregou. */
export const GESTOR_SEM_NOME = 'Gestor nao identificado';

/**
 * Nome do gestor responsavel da solicitacao.
 *
 * `aprovador_id` guarda `profiles.user_id` - e o que `NovaSolicitacaoModal`
 * grava ao criar a solicitacao. Nao existe FK de `solicitacoes.aprovador_id`
 * para `profiles`, entao o join do PostgREST nao resolve o nome: a lista
 * entrega o mapa `id -> nome`. Antes daqui o card lia `observacoes` (coluna que
 * esta tela nunca escreve) e mostrava o literal "BY: Vendedor".
 *
 * Os dois rotulos sao distintos de proposito: `Sem gestor` quando a coluna esta
 * vazia, `Gestor nao identificado` quando o id existe mas o perfil nao veio -
 * assim a tela nao inventa que a solicitacao nao tem gestor.
 */
export const nomeDoGestor = (
  sol: Pick<Solicitacao, 'aprovador_id'>,
  nomesDeGestor?: ReadonlyMap<string, string> | null,
): string => {
  const id = (sol.aprovador_id ?? '').trim();
  if (!id) return SEM_GESTOR;
  const nome = (nomesDeGestor?.get(id) ?? '').trim();
  return nome || GESTOR_SEM_NOME;
};

/**
 * Sobra de compra quando o banco ainda nao calculou `quantidade_compra` (linha
 * anterior a migration `20261221130000`) ou quando a tela recebeu o recorte
 * sem as colunas novas. Mesma regra de `public.quantidade_a_comprar`: +3% em
 * vidro/porcelana, +2% no resto, arredondado para cima (MANUAL P21/P22).
 */
export const quantidadeAComprarNaTela = (
  quantidade: number,
  grupoMaterial: string | null | undefined,
): number => {
  const material = (grupoMaterial ?? '').toLowerCase();
  const fator = material.includes('vidro') || material.includes('porcelana') ? 1.03 : 1.02;
  return Math.ceil(quantidade * fator);
};

/**
 * Grupo de producao do banco (`solicitacoes.grupo_producao`) para o rotulo da
 * tela. Sem grupo (linha antiga ou origem que nao manda, Champions RB-053),
 * cai no que o `tipo` dizia antes: material = pronta-entrega liso, servico =
 * fabricado liso, o resto fabricado personalizado.
 */
export const tipoLegadoDoGrupo = (
  grupoProducao: string | null | undefined,
  tipo: string | null | undefined,
): LegacySolicitacao['tipo'] => {
  switch (grupoProducao) {
    case 'pronta_entrega_liso': return 'PE_LISO';
    case 'fabricado_liso': return 'FAB_LISO';
    case 'fabricado_personalizado': return 'FAB_PERSONALIZADO';
    case 'gravacao_externa': return 'GRAVACAO_EXTERNA';
    default:
      break;
  }
  return tipo === 'material' ? 'PE_LISO' : tipo === 'servico' ? 'FAB_LISO' : 'FAB_PERSONALIZADO';
};

/**
 * Vendedor que fechou a venda (RB-071), que nao e o gestor aprovador. O `id`
 * do filtro e o e-mail, que identifica a pessoa; sem e-mail, o nome.
 */
export const vendedorDaVenda = (
  sol: { vendedor_nome?: string | null; vendedor_email?: string | null },
): { id: string; nome: string } | null => {
  const email = (sol.vendedor_email ?? '').trim().toLowerCase();
  const nome = (sol.vendedor_nome ?? '').trim();
  const id = email || nome;
  return id ? { id, nome: nome || email } : null;
};

// Adapt DB solicitacao to legacy format for components.
// Nullable DB columns (`departamento`, `data_necessidade`, `valor_estimado`)
// are funnelled through `nullishStr` / `nullishNum` so `null` cleanly becomes
// the legacy default without collapsing legitimate `0` / `''` values the way
// `||` would.
export const adaptToLegacyFormat = (
  sol: Solicitacao,
  nomesDeGestor?: ReadonlyMap<string, string> | null,
): MockSolicitacao & {
  organizationName?: string;
  prioridade: string | null;
  tenantId: string | null;
  /** Id do gestor que responde -- e o que o filtro Gestor/Aprovador compara. */
  aprovadorId: string | null;
  /** Nome do gestor, sem a normalizacao de `vendedor` (`GESTOR_SEM_NOME`). */
  gestorNome: string;
} => ({
  id: sol.id,
  aprovadorId: sol.aprovador_id ?? null,
  gestorNome: (nomesDeGestor?.get((sol.aprovador_id ?? '').trim()) ?? '').trim(),
  itemNumber: sol.numero || sol.id.slice(0, 8),
  empresa: nullishStr(sol.departamento, 'Empresa'),
  produto: sol.titulo,
  quantidade: sol.quantidade,
  // A quantidade a comprar vem calculada do banco (trigger), com a sobra de +3%
  // em vidro/porcelana. Sem ela, cai na mesma conta feita aqui.
  quantidadeReal: sol.quantidade_compra ?? quantidadeAComprarNaTela(sol.quantidade, sol.grupo_material),
  tipo: tipoLegadoDoGrupo(sol.grupo_producao, sol.tipo),
  status: mapDbStatusToLegacy(sol.status),
  // QA-102: `prioridade` e `tenantId` sobem crus para o filtro avancado poder
  // comparar o que o painel coleta (prioridades, empresas) com a linha real.
  prioridade: sol.prioridade ?? null,
  tenantId: sol.tenant_id ?? null,
  vendedor: nomeDoGestor(sol, nomesDeGestor),
  vendedorDaVenda: vendedorDaVenda(sol),
  // E052 (B3-452): o fornecedor vem no join da lista e o filtro avancado agora
  // tem campo. Sem join, a linha simplesmente nao casa o filtro de fornecedor.
  fornecedor: (sol.fornecedor?.nome_fantasia || sol.fornecedor?.razao_social || '').trim() || null,
  prazoEntrega: nullishStr(sol.data_necessidade, sol.created_at),
  valorTotal: nullishNum(sol.valor_estimado),
  triagemMotivo: sol.triagem_motivo ?? null,
  origemSistema: sol.origem_sistema ?? null,
  produtoSku: sol.produto_sku ?? null,
  referenciasExternas: referenciasDaOrigem(sol),
  createdAt: sol.created_at,
  organizationName: sol.organization?.name,
  costCenterName: sol.cost_center?.name,
  costCenterCode: sol.cost_center?.code,
});

export interface PontoMatriz {
  id: string;
  /** Posicao no eixo X (impacto financeiro), em %. */
  esquerda: number;
  /** Posicao no eixo Y (urgencia pelo prazo), em %. */
  base: number;
  valor: number;
  diasRestantes: number | null;
}

/** Janela de urgencia: ate 90 dias de folga cai de 100% para 0% do eixo. */
const DIAS_DE_FOLGA_TOTAL = 90;
const URGENCIA_SEM_PRAZO = 0.35;

/**
 * Coordenadas reais dos pontos da "Matriz de Prioridade" (QA 103, UI-06).
 *
 * O eixo X era `(i * 7) + 10` - a posicao vinha do indice da linha, entao a
 * ordem alfabetica/da query desenhava o "impacto financeiro". O eixo Y era
 * `valorTotal / 10000`, que estourava a area acima de 100 mil e nao tinha
 * relacao com urgencia. Agora X e a razao entre o valor do item e o maior valor
 * da lista, e Y e o tempo que falta ate `prazoEntrega` (atrasado no topo, 90
 * dias ou mais no rodape). Item sem prazo fica numa faixa neutra, no meio.
 */
export const posicoesDaMatriz = (
  solicitacoes: (Pick<MockSolicitacao, 'id' | 'valorTotal'> & { prazoEntrega?: string | null })[],
  agora: Date = new Date(),
): PontoMatriz[] => {
  const maiorValor = solicitacoes.reduce((maior, s) => Math.max(maior, s.valorTotal || 0), 0);

  return solicitacoes.map((s) => {
    const valor = s.valorTotal || 0;
    // `prazoEntrega` vem de `data_necessidade` (coluna DATE): `new Date` num
    // AAAA-MM-DD ancora em UTC e, em Sao Paulo, cai no dia anterior.
    const prazo = parseLocalDate(s.prazoEntrega)?.getTime() ?? Number.NaN;
    const diasRestantes = Number.isFinite(prazo) ? Math.ceil((prazo - agora.getTime()) / 86_400_000) : null;
    const urgencia = diasRestantes === null
      ? URGENCIA_SEM_PRAZO
      : Math.min(1, Math.max(0, 1 - diasRestantes / DIAS_DE_FOLGA_TOTAL));

    return {
      id: s.id,
      valor,
      diasRestantes,
      esquerda: Number((5 + (maiorValor > 0 ? (valor / maiorValor) * 90 : 45)).toFixed(1)),
      base: Number((5 + urgencia * 90).toFixed(1)),
    };
  });
};

export const statusConfig: Record<string, { label: string; color: string; indicatorStatus: "pending" | "processing" | "approved" | "completed" | "warning" | "info" | "error" }> = {
  AGUARDANDO_COTACAO: { label: 'Aguardando Cotação', color: 'bg-emerald-500', indicatorStatus: 'pending' },
  EM_COTACAO: { label: 'Em Cotação', color: 'bg-warning', indicatorStatus: 'warning' },
  FORNECEDOR_SELECIONADO: { label: 'Aprovada', color: 'bg-info', indicatorStatus: 'info' },
  AGUARDANDO_PAGAMENTO: { label: 'Em Andamento', color: 'bg-warning', indicatorStatus: 'processing' },
  ENTREGUE: { label: 'Finalizada', color: 'bg-success', indicatorStatus: 'completed' },
  REJEITADA: { label: 'Rejeitada', color: 'bg-destructive', indicatorStatus: 'error' },
  CANCELADA: { label: 'Cancelada', color: 'bg-muted', indicatorStatus: 'info' },
};

/**
 * QA-102: resolve o recorte de empresa que vai para a consulta.
 *
 * O painel de filtro avançado guarda empresa por NOME (é o que ele exibe), e a
 * consulta filtra por `tenant_id`. Esta função faz a ponte e combina com o
 * recorte global do seletor de empresa do topo.
 *
 * Regras:
 * - sem nome marcado → vale só o recorte global (pode ser vazio/indefinido);
 * - nome marcado que não resolve em nenhum id → lista vazia, nunca "sem
 *   filtro": abrir a lista inteira porque o nome sumiu do acesso do usuário
 *   mostraria dado de outra empresa;
 * - nome marcado + recorte global → interseção dos dois.
 */
export const resolverEmpresaIds = (
  nomesSelecionados: readonly string[] | null | undefined,
  empresasDisponiveis: readonly { id: string; nome: string }[],
  empresaIdsGlobais: readonly string[] | null | undefined,
): string[] | undefined => {
  if (!nomesSelecionados || nomesSelecionados.length === 0) {
    return empresaIdsGlobais ? [...empresaIdsGlobais] : undefined;
  }
  const idPorNome = new Map(empresasDisponiveis.map((e) => [e.nome, e.id] as const));
  const idsDoFiltro = nomesSelecionados
    .map((nome) => idPorNome.get(nome))
    .filter((id): id is string => Boolean(id));
  if (idsDoFiltro.length === 0) return [];
  if (!empresaIdsGlobais || empresaIdsGlobais.length === 0) return idsDoFiltro;
  const globais = new Set(empresaIdsGlobais);
  return idsDoFiltro.filter((id) => globais.has(id));
};

/**
 * QA J1-24: a lista traz uma pagina de 100 e a organizacao tem mais que isso (296
 * solicitacoes em producao). Os tres indicadores do topo somavam a PAGINA e eram
 * exibidos como se fossem o total: o dono lia "Total de Solicitacoes: 100" com 296
 * no banco, e um "Volume Estimado" que era fracao do real.
 *
 * `total` vem de `totalCount`, a contagem do SERVIDOR para os filtros ativos.
 * "Aguardando Cotacao" e "Volume Estimado" nao sao calculaveis fora da pagina sem
 * carregar tudo, entao continuam somando a pagina -- e `escopoDaPagina` diz isso na
 * tela quando ha mais linhas do que as carregadas. Numero com escopo declarado e
 * honesto; numero de pagina vendido como total nao e.
 */
export function indicadoresDaLista(
  linhasCarregadas: ReadonlyArray<{ status: string; valorTotal?: number | null }>,
  totalCount: number,
): { total: number; pending: number; value: number; escopoDaPagina?: string } {
  const pending = linhasCarregadas.filter((s) =>
    ['AGUARDANDO_COTACAO', 'EM_COTACAO'].includes(s.status),
  ).length;
  const value = linhasCarregadas.reduce((acc, s) => acc + (s.valorTotal || 0), 0);
  const paginaParcial = totalCount > linhasCarregadas.length;

  return {
    total: totalCount > 0 ? totalCount : linhasCarregadas.length,
    pending,
    value,
    escopoDaPagina: paginaParcial
      ? `Somente estas ${linhasCarregadas.length} desta página, de ${totalCount}`
      : undefined,
  };
}

/**
 * E051: os cartoes do topo mostram o total do banco (`get_solicitacoes_kpis`), nao a
 * soma da pagina. Enquanto a RPC carrega, ou se ela falha (devolve tudo zero com a
 * lista cheia), ficam os numeros da pagina, rotulados como tal.
 */
export function indicadoresDoTopo(
  daLista: ReturnType<typeof indicadoresDaLista>,
  doBanco: { total: number; pendentes: number; emCotacao: number; valorTotal: number },
  carregando: boolean,
): ReturnType<typeof indicadoresDaLista> {
  if (carregando || (doBanco.total === 0 && daLista.total > 0)) return daLista;
  return {
    total: doBanco.total,
    pending: doBanco.pendentes + doBanco.emCotacao,
    value: doBanco.valorTotal,
    escopoDaPagina: undefined,
  };
}

/**
 * E052/E051: a acao individual e a acao em lote passam a recusar a mesma coisa.
 * Antes o lote gravava qualquer status em qualquer linha, inclusive reabrir uma
 * solicitacao cancelada ou "concluir" uma que nunca foi aprovada.
 */
const TRANSICOES_SOLICITACAO: Record<Solicitacao['status'], ReadonlyArray<Solicitacao['status']>> = {
  pendente: ['em_cotacao', 'aprovada', 'rejeitada', 'cancelada'],
  em_cotacao: ['aprovada', 'rejeitada', 'cancelada'],
  aprovada: ['em_andamento', 'cancelada'],
  em_andamento: ['concluida', 'cancelada'],
  concluida: [],
  rejeitada: [],
  cancelada: [],
};

export function transicaoDeSolicitacaoPermitida(
  de: Solicitacao['status'],
  para: Solicitacao['status'],
): boolean {
  if (de === para) return true;
  return (TRANSICOES_SOLICITACAO[de] ?? []).includes(para);
}

/** Separa um lote em ids que podem ir para o status alvo e ids recusados. */
export function separarLotePorTransicao<T extends { id: string; status: string }>(
  linhas: ReadonlyArray<T>,
  alvo: Solicitacao['status'],
): { aceitos: T[]; recusadosCount: number } {
  const aceitos: T[] = [];
  let recusadosCount = 0;
  for (const l of linhas) {
    if (transicaoDeSolicitacaoPermitida(l.status as Solicitacao['status'], alvo)) aceitos.push(l);
    else recusadosCount += 1;
  }
  return { aceitos, recusadosCount };
}
