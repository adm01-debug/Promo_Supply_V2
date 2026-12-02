import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Sparkles,
  TrendingUp,
  ArrowRight,
  Brain,
  ShieldCheck,
  Info,
  AlertTriangle,
  RefreshCw,
  ChevronRight,
  Calculator
} from 'lucide-react';
import { motion } from 'framer-motion';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { cn, formatCurrency } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/features/auth';
import { useEmpresaFilter } from '@/features/empresas/hooks/useEmpresaFilter';
import {
  fetchSolicitacoesData,
  solicitacoesQueryKey,
  type SolicitacaoFilters,
} from '@/features/solicitacoes';

/** Quantos lotes (solicitacoes aguardando cotacao) a coluna da esquerda carrega. */
const LOTES_NA_TELA = 20;

/**
 * Esta tela mostrava `mockPlanningData`: categoria, preco de mercado, preco-alvo,
 * fornecedores e frete inventados no codigo. "Valor Planejado" e "Savings Projetado"
 * eram a soma desses numeros falsos, e o dono decidia compra olhando para eles.
 *
 * Agora todo numero da tela tem fonte: o `valor_estimado` real das solicitacoes
 * aguardando cotacao (`solicitacoes.status = 'pendente'`) e a meta de saving real
 * de `sourcing_projects.target_saving_pct`. O que nao tem fonte (preco-alvo por
 * item, logo savings projetado por lote; otimizacao de frete; conformidade por
 * lote) deixou de ser exibido como numero: o bloco fica, com o motivo.
 *
 * A consulta usa `fetchSolicitacoesData` + `solicitacoesQueryKey` (os mesmos do
 * `useSolicitacoes`) em vez do hook inteiro de proposito: o hook monta
 * `useApprovalWorkflow`, cujo efeito de bootstrap dispara 6 fetches fora do
 * react-query (src/hooks/useApprovalWorkflow.ts:557-566, dois com limit(500) e
 * join em solicitacoes) que esta tela nao usa.
 */
const SEM_PRECO_ALVO_POR_LOTE =
  'Esta tela não projeta economia por lote: a solicitação guarda só valor_estimado e valor_aprovado — não existe preço-alvo por item em compras.';

const SEM_COMPLIANCE_DE_LOTE =
  'Indisponível: não há regra de conformidade por lote cadastrada em compras.';

const MOTIVO_SEM_DISPARO_EM_LOTE =
  'Disparo de cotação em lote não existe no sistema. Deixe uma única solicitação selecionada, ou use o botão COTAR da linha.';

const MOTIVO_SEM_SELECAO = 'Selecione uma solicitação para abrir a cotação.';

const MOTIVO_SEM_VALIDACAO_IA =
  'Sem benchmark de mercado e sem serviço de validação por IA integrados a esta tela.';

/** /cotacao sem `id` cai em `solicitacoes[0]` (src/pages/cotacao/Cotacao.tsx:97-99). */
const DESCRICAO_TELA_COTACAO =
  'Abre a tela de Cotações na solicitação selecionada. Sem lote único selecionado, ela abre na solicitação mais recente da organização, qualquer que seja o status.';

export const BulkPlanningConsole = () => {
  const navigate = useNavigate();
  const { user, organizationId } = useAuth();
  // QA-014: sem `empresaIds` a lista e a soma varriam todos os tenants do grupo
  // (a RLS de `solicitacoes` recorta por `tenant_in_my_group(tenant_id)`, nao
  // pela empresa em foco), e o console contradizia os cartoes da propria tela.
  const { empresaIds, queryKeyPart } = useEmpresaFilter();

  const filtros = useMemo<SolicitacaoFilters>(
    () => ({
      status: 'pendente',
      pageSize: LOTES_NA_TELA,
      empresaIds: empresaIds ?? undefined,
    }),
    [empresaIds],
  );

  const lista = useQuery({
    queryKey: solicitacoesQueryKey(user?.id, organizationId, filtros),
    queryFn: () => fetchSolicitacoesData(user?.id, organizationId, filtros),
    enabled: !!user && !!organizationId,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });

  const metaQuery = useQuery({
    queryKey: ['sourcing-projects-meta-saving', organizationId, queryKeyPart],
    queryFn: async () => {
      let query = supabase.from('sourcing_projects').select('status, target_saving_pct');
      if (empresaIds) query = query.in('tenant_id', empresaIds);
      const { data, error } = await query;
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!user && !!organizationId,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });

  // Enquanto sessao/organizacao nao resolvem a query fica desabilitada e `isPending`
  // segue true: a tela diz "carregando" em vez de afirmar que nao ha nada.
  const carregando = !user || !organizationId || lista.isPending;
  // Falha de carga nao e lista vazia (mesma regra de src/pages/solicitacoes/Solicitacoes.tsx:293-308).
  const erroLista = lista.error ? (lista.error as Error).message || 'Falha ao consultar solicitações' : null;

  // Guardar os DESMARCADOS (e nao os marcados) deixa tudo selecionado por padrao
  // sem precisar de efeito para sincronizar com a chegada assincrona da lista.
  const [desmarcados, setDesmarcados] = useState<Set<string>>(new Set());

  const solicitacoes = useMemo(() => lista.data?.data ?? [], [lista.data]);
  const totalCount = lista.data?.totalCount ?? 0;

  const lotes = useMemo(
    () =>
      solicitacoes.map((s) => ({
        id: s.id,
        numero: s.numero,
        titulo: s.titulo,
        categoria: s.categoria?.nome ?? null,
        quantidade: s.quantidade ?? null,
        unidade: s.unidade ?? 'un',
        prioridade: s.prioridade,
        valorEstimado: typeof s.valor_estimado === 'number' ? s.valor_estimado : null,
      })),
    [solicitacoes],
  );

  const selecionados = useMemo(
    () => lotes.filter((lote) => !desmarcados.has(lote.id)),
    [lotes, desmarcados],
  );

  const toggleItem = (id: string) => {
    setDesmarcados((atual) => {
      const next = new Set(atual);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const abrirCotacao = (id: string) => navigate(`/cotacao?id=${id}`);

  /** Soma so o que tem valor gravado; os sem valor entram no contador, nao no total. */
  const comValor = useMemo(() => selecionados.filter((l) => l.valorEstimado !== null), [selecionados]);
  const valorPlanejado = useMemo(
    () => comValor.reduce((acc, l) => acc + (l.valorEstimado ?? 0), 0),
    [comValor],
  );

  /** Meta real: media de `target_saving_pct` dos projetos de sourcing em aberto. */
  const metaSaving = useMemo(() => {
    const projetos = metaQuery.data ?? [];
    const abertos = projetos.filter((p) => p.status !== 'completed' && p.status !== 'cancelled');
    const pcts = abertos
      .map((p) => Number(p.target_saving_pct))
      .filter((v) => Number.isFinite(v) && v > 0);
    if (pcts.length === 0) return null;
    return { media: pcts.reduce((a, b) => a + b, 0) / pcts.length, projetos: pcts.length };
  }, [metaQuery.data]);

  const metaTexto = metaQuery.error
    ? 'não foi possível carregar a meta'
    : metaQuery.isPending
      ? 'carregando…'
      : metaSaving
        ? `${metaSaving.media.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% em ${metaSaving.projetos} projeto(s) em aberto`
        : 'nenhum alvo cadastrado';

  const loteUnico = selecionados.length === 1 ? selecionados[0] : null;
  const motivoDisparoBloqueado = loteUnico
    ? null
    : selecionados.length === 0
      ? MOTIVO_SEM_SELECAO
      : MOTIVO_SEM_DISPARO_EM_LOTE;

  return (
    <Card className="border-white/5 bg-white/[0.03] backdrop-blur-2xl rounded-[2.5rem] overflow-hidden group">
      <CardHeader className="pb-4 border-b border-white/5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-violet-500/10 flex items-center justify-center text-violet-400">
              <Calculator className="h-6 w-6" />
            </div>
            <div>
              <CardTitle className="text-lg font-black text-white uppercase tracking-tight">Planning Console</CardTitle>
              <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mt-1">Solicitações aguardando cotação</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block">
              <p className="text-[9px] font-black text-zinc-500 uppercase tracking-widest">Valor Planejado</p>
              {erroLista ? (
                <p className="text-[10px] font-bold text-rose-300 max-w-[14rem]">
                  Indisponível: a consulta das solicitações falhou.
                </p>
              ) : carregando ? (
                <p className="text-[10px] font-bold text-zinc-400">Carregando…</p>
              ) : (
                <>
                  {comValor.length > 0 ? (
                    <>
                      <p className="text-sm font-black text-white">{formatCurrency(valorPlanejado)}</p>
                      <p className="text-[9px] font-bold text-zinc-500">
                        {comValor.length} de {selecionados.length} selecionados com valor estimado
                      </p>
                    </>
                  ) : (
                    <p className="text-[10px] font-bold text-zinc-400 max-w-[14rem]">
                      Sem valor estimado nas solicitações selecionadas
                    </p>
                  )}
                  {lotes.length > 0 && (
                    <p className="text-[9px] font-bold text-zinc-500">
                      {lotes.length} de {totalCount} pendentes carregados
                    </p>
                  )}
                </>
              )}
            </div>
            <Button
              size="sm"
              disabled={!loteUnico}
              title={motivoDisparoBloqueado ?? `Abrir cotação de ${loteUnico?.numero}`}
              aria-label={
                loteUnico
                  ? `Abrir cotação de ${loteUnico.numero}`
                  : `Abrir cotação indisponível: ${motivoDisparoBloqueado}`
              }
              onClick={() => loteUnico && abrirCotacao(loteUnico.id)}
              className="bg-violet-600 hover:bg-violet-500 text-[10px] font-black uppercase tracking-[0.2em] h-11 px-8 rounded-2xl shadow-xl shadow-violet-500/20 border-none relative overflow-hidden disabled:opacity-40"
            >
              <span className="relative z-10 flex items-center gap-2">
                Abrir cotação ({selecionados.length})
                <ArrowRight className="w-4 h-4" />
              </span>
            </Button>

          </div>
        </div>
        {motivoDisparoBloqueado && !erroLista && !carregando && lotes.length > 0 && (
          <p className="text-[10px] font-bold text-amber-300/80 mt-3">{motivoDisparoBloqueado}</p>
        )}
      </CardHeader>

      <CardContent className="p-0">
        <div className="grid grid-cols-1 md:grid-cols-12 divide-x divide-white/5 h-[450px]">
          {/* Lado Esquerdo: Lista de Lotes */}
          <div className="md:col-span-3 flex flex-col">
            <div className="p-4 bg-white/[0.01] border-b border-white/5">
              <span className="text-[9px] font-black text-zinc-500 uppercase tracking-widest">Lotes de Aquisição Ativos</span>
            </div>
            <ScrollArea className="flex-1">
              <div className="p-3 space-y-2">
                {erroLista ? (
                  <div className="p-4 rounded-2xl border border-rose-500/20 bg-rose-500/5 space-y-3">
                    <div className="flex items-center gap-2 text-rose-300">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      <span className="text-[10px] font-black uppercase tracking-widest">Falha ao carregar os lotes</span>
                    </div>
                    <p className="text-[11px] font-medium text-zinc-300">
                      A lista vazia não significa que não há solicitações aguardando cotação: a consulta falhou.
                    </p>
                    <p className="text-[10px] font-mono text-rose-300 bg-rose-500/10 rounded-xl p-2 break-all">{erroLista}</p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => { void lista.refetch(); }}
                      aria-label="Tentar carregar os lotes de novo"
                      className="h-8 gap-2 text-[9px] font-black uppercase tracking-[0.2em] border-white/10 text-zinc-300"
                    >
                      <RefreshCw className="w-3 h-3" /> Tentar de novo
                    </Button>
                  </div>
                ) : carregando ? (
                  <p className="p-4 text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Carregando solicitações…</p>
                ) : lotes.length === 0 ? (
                  <p className="p-4 text-[11px] font-medium text-zinc-400">
                    Nenhuma solicitação aguardando cotação neste recorte.
                  </p>
                ) : null}
                {!erroLista && lotes.map((plan, idx) => (
                  <motion.div
                    key={plan.id}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: idx * 0.1 }}
                    role="button"
                    tabIndex={0}
                    aria-pressed={!desmarcados.has(plan.id)}
                    aria-label={`${plan.numero} — ${desmarcados.has(plan.id) ? 'incluir na seleção' : 'remover da seleção'}`}
                    onClick={() => toggleItem(plan.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        toggleItem(plan.id);
                      }
                    }}
                    className={cn(
                      "p-4 rounded-2xl cursor-pointer transition-all border border-transparent relative overflow-hidden",
                      !desmarcados.has(plan.id)
                        ? "bg-violet-500/10 border-violet-500/20 shadow-[inset_0_0_20px_rgba(139,92,246,0.05)]"
                        : "hover:bg-white/5"
                    )}
                  >
                    {!desmarcados.has(plan.id) && (
                      <motion.div
                        layoutId="active-indicator"
                        className="absolute left-0 top-0 bottom-0 w-1 bg-violet-500"
                      />
                    )}

                    <div className="flex items-center justify-between mb-2">
                      <h4 className="font-bold text-sm text-white">{plan.categoria ?? plan.titulo}</h4>
                      <Badge className={cn(
                        "text-[9px] font-black uppercase tracking-tighter",
                        plan.prioridade === 'urgente' || plan.prioridade === 'alta'
                          ? 'bg-rose-500/20 text-rose-400'
                          : 'bg-emerald-500/20 text-emerald-400'
                      )}>
                        {plan.prioridade}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-tighter">
                        {plan.numero} • {plan.quantidade ?? '—'} {plan.unidade.toUpperCase()}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <div className="flex flex-col items-end">
                          <span className="text-[8px] font-black text-zinc-500 uppercase">Valor estimado</span>
                          <span className="text-[9px] font-bold text-zinc-300">
                            {plan.valorEstimado !== null ? formatCurrency(plan.valorEstimado) : 'não informado'}
                          </span>
                        </div>
                        {/* Atalho da linha: sem ele, abrir a cotacao exigia desmarcar os
                            outros 19 lotes, e por teclado nao havia caminho nenhum. */}
                        <Button
                          variant="outline"
                          size="sm"
                          aria-label={`Abrir cotação do lote ${plan.numero}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            abrirCotacao(plan.id);
                          }}
                          className="h-7 px-2 text-[8px] font-black uppercase tracking-[0.15em] border-white/10 text-zinc-300"
                        >
                          Cotar
                        </Button>
                        <ChevronRight className="h-4 w-4 text-zinc-600" />
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </ScrollArea>
          </div>

          {/* Lado Direito: Inteligência e Resumo */}
          <div className="md:col-span-9 flex flex-col p-8 bg-black/20">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 mb-8">
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-zinc-500/10 text-zinc-400">
                    <TrendingUp className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">Savings Projetado</p>
                    <p className="text-[11px] font-bold text-zinc-400 leading-snug max-w-sm">{SEM_PRECO_ALVO_POR_LOTE}</p>
                  </div>
                </div>
                <div className="p-5 rounded-3xl bg-gradient-to-br from-violet-500/10 to-transparent border border-white/5 relative">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-8 h-8 rounded-xl bg-violet-500/20 flex items-center justify-center">
                      <Brain className="h-4 w-4 text-violet-400" />
                    </div>
                    <span className="text-[10px] font-black text-white uppercase tracking-[0.2em]">IA Strategic Insight</span>
                  </div>
                  <Alert className="bg-transparent border-white/10 text-zinc-300">
                    <Info className="h-4 w-4" />
                    <AlertDescription className="text-[11px] font-medium">
                      Sem análise de IA para estes lotes: correlação de fornecedores e otimização de frete
                      não são calculadas em compras.
                    </AlertDescription>
                  </Alert>
                </div>
              </div>


              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-zinc-500/10 text-zinc-400">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">Compliance de Lote</p>
                    <p className="text-[11px] font-bold text-zinc-400 leading-snug max-w-sm">{SEM_COMPLIANCE_DE_LOTE}</p>
                  </div>
                </div>
                <div className="flex flex-col gap-2">
                   <div className="flex justify-between gap-3 text-[10px] font-black text-zinc-500 uppercase">
                      <span>Metas de Saving</span>
                      <span className={cn('text-right', metaQuery.error ? 'text-rose-300' : 'text-zinc-300')}>{metaTexto}</span>
                   </div>
                   <p className="text-[9px] font-medium text-zinc-500 leading-snug">
                     Média de <span className="font-mono">target_saving_pct</span> em <span className="font-mono">sourcing_projects</span> — meta por projeto de sourcing, não por lote desta fila.
                   </p>
                </div>
              </div>
            </div>

            <div className="mt-auto grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card className="bg-violet-500/5 border-violet-500/10 p-6 rounded-[1.5rem] relative overflow-hidden">
                <div className="absolute top-0 right-0 p-6 opacity-[0.03]">
                  <Sparkles className="h-16 w-16 text-violet-400" />
                </div>
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <h5 className="font-black text-xs text-white uppercase tracking-widest">IA Decision Support</h5>
                    <p className="text-[10px] text-zinc-500 font-medium">{MOTIVO_SEM_VALIDACAO_IA}</p>
                  </div>
                  <Button
                    variant="outline"
                    disabled
                    title={MOTIVO_SEM_VALIDACAO_IA}
                    aria-label={`Validar indisponível: ${MOTIVO_SEM_VALIDACAO_IA}`}
                    className="h-10 text-[9px] font-black uppercase tracking-[0.2em] border-white/10 text-zinc-300 disabled:opacity-40"
                  >
                    VALIDAR
                  </Button>
                </div>
              </Card>

              <Card className="bg-emerald-500/5 border-emerald-500/10 p-6 rounded-[1.5rem] relative overflow-hidden">
                <div className="absolute top-0 right-0 p-6 opacity-[0.03]">
                  <TrendingUp className="h-16 w-16 text-emerald-400" />
                </div>
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <h5 className="font-black text-xs text-white uppercase tracking-widest">Tela de Cotações</h5>
                    <p className="text-[10px] text-zinc-500 font-medium">{DESCRICAO_TELA_COTACAO}</p>
                  </div>
                  <Button
                    variant="outline"
                    title={DESCRICAO_TELA_COTACAO}
                    onClick={() => (loteUnico ? abrirCotacao(loteUnico.id) : navigate('/cotacao'))}
                    aria-label={
                      loteUnico
                        ? `Abrir tela de cotações em ${loteUnico.numero}`
                        : 'Abrir tela de cotações na solicitação mais recente'
                    }
                    className="h-10 text-[9px] font-black uppercase tracking-[0.2em] border-white/10 text-zinc-300"
                  >
                    ABRIR COTAÇÕES
                  </Button>
                </div>
              </Card>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
