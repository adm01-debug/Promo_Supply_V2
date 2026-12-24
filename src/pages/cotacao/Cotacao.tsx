import { useState, useMemo, useEffect, useCallback } from "react";
import { 
  Package, 
  RefreshCw, 
  Search, 
  Plus, 
  Trophy, 
  Loader2, 
  Sparkles, 
  TrendingDown,
  Brain,
  History,
  Info,
  ArrowRight,
  TrendingUp,
  Filter,
  AlertTriangle,
  MessageCircle
} from "lucide-react";
import { IllustratedEmptyState } from "@/components/ui/illustrated-empty-state";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import ReactMarkdown from 'react-markdown';
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { BuscaAutomatica } from "@/components/compras/BuscaAutomatica";
import { RankingCotacoes } from "@/components/compras/RankingCotacoes";
import { CotacaoManualModal } from "@/components/compras/CotacaoManualModal";
import { AISupplierSuggestion } from "@/components/compras/AISupplierSuggestion";
import { ComparadorCotacoes } from "@/components/compras/ComparadorCotacoes";
import { VisualComparadorCotacoes } from "@/components/compras/VisualComparadorCotacoes";
import { PriceHistoryModal } from "@/components/compras/PriceHistoryModal";
import { StrategicQuoteTable } from "@/components/compras/StrategicQuoteTable";
import { NeuralFollowUpMonitor } from "@/components/compras/NeuralFollowUpMonitor";
import { SupplierEcosystemSection } from "@/components/compras/SupplierEcosystemSection";
import { ModuleErrorBoundary } from "@/features/layout/components/ModuleErrorBoundary";
import { useSolicitacoes } from "@/features/solicitacoes";
import { useFornecedores } from "@/hooks/useFornecedores";
import { useCotacoes, useCotacoesComPedido } from "@/features/cotacoes";
import { useAuth } from "@/features/auth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/lib/feedbackToast";
import { adaptCotacoesFromDB, adaptFornecedoresToLegacy, buildQuoteAnalysis, erroDoMotivoDeRecusa, fetchRegisteredQuotes, montarRenovacaoDeCotacao, motivoBloqueioAnalise, motivoBloqueioCotacao, motivoBloqueioRecusa, separarCotacoesExpiradas, separarCotacoesRejeitadas, unirCotacoesPorId, type CotacaoAPI } from "./cotacaoHelpers";
import { avisoDeMoedaDasCotacoes } from "./moedaDaCotacao";
import { CotacoesRejeitadasPanel } from "./CotacoesRejeitadasPanel";
import { CotacoesExpiradasPanel } from "./CotacoesExpiradasPanel";
import { ElitePageWrapper } from "@/components/organisms/ElitePageWrapper";
import { EliteButton } from "@/components/atoms/EliteButton";
import { motion, AnimatePresence } from "framer-motion";
import { cn, formatCurrency } from "@/lib/utils";
import { dispararFollowUpManual, podeDispararFollowUp } from "./followUpManual";
import { OnboardingTour, useOnboardingTour, cotacaoTourSteps } from "@/components/onboarding/OnboardingTour";
import { TransmissaoCotacaoDialog } from "@/components/compras/TransmissaoCotacaoDialog";
import { montarMensagemCotacao, type DemandaParaCotacao } from "./transmissaoFornecedor";
import { buildZappConversaUrl } from "@/lib/zappWeb";

export interface ResumoFollowUpCotacao {
  ultimoFollowUpEm: string | null;
  followUpStatus: string | null;
  horasDeAtraso: number | null;
}

/**
 * Traduz o que o agendador gravou em `cotacoes` (`last_follow_up_at` e
 * `follow_up_status`) para o painel de follow-up. O envio automatico e do cron
 * `cotacao-followup-check`; o disparo manual e `cotacao-followup-request`.
 */
export function resumoFollowUpDaCotacao(
  cotacao?: {
    created_at?: string | null;
    last_follow_up_at?: string | null;
    follow_up_status?: string | null;
  } | null,
  agora: number = Date.now(),
): ResumoFollowUpCotacao {
  if (!cotacao) {
    return { ultimoFollowUpEm: null, followUpStatus: null, horasDeAtraso: null };
  }
  const criadaEm = cotacao.created_at ? new Date(cotacao.created_at).getTime() : Number.NaN;
  const horasDeAtraso = Number.isNaN(criadaEm) ? null : Math.floor((agora - criadaEm) / 36e5);
  return {
    ultimoFollowUpEm: cotacao.last_follow_up_at ?? null,
    followUpStatus: cotacao.follow_up_status ?? null,
    horasDeAtraso,
  };
}

const CotacaoDaSolicitacao = ({ solicitacaoId }: { solicitacaoId: string }) => {
  const { isOpen: tourAberto, complete: concluirTour, skip: pularTour } = useOnboardingTour('cotacao');
  // Filtro por id no servidor: o `find` sobre a primeira pagina do hook
  // (100 linhas mais recentes) nao achava solicitacao antiga aberta por link.
  const { solicitacoes, loading: loadingSolicitacoes, error: erroSolicitacoes, refetch: recarregarSolicitacao } = useSolicitacoes({ id: solicitacaoId });
  const { fornecedores } = useFornecedores();
  const { cotacoes, createCotacao, updateCotacao, deleteCotacao, selectCotacao, rejectCotacao, reopenCotacao, marcarEmAnalise, refetch: recarregarCotacoes } = useCotacoes({
    solicitacao_id: solicitacaoId,
  });
  const { organizationId, hasRole } = useAuth();
  const idsDasCotacoes = useMemo(() => cotacoes.map(c => c.id), [cotacoes]);
  const { pedidosPorCotacao, verificando: verificandoPedidos, erroVerificacao: erroPedidos } = useCotacoesComPedido(idsDasCotacoes);
  
  const [isAiAnalyzing, setIsAiAnalyzing] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState<string | null>(null);
  const [buscaStatus, setBuscaStatus] = useState<'idle' | 'searching' | 'done'>('idle');
  const [cotacoesAPI, setCotacoesAPI] = useState<CotacaoAPI[]>([]);
  const [showManualModal, setShowManualModal] = useState(false);
  const [showTransmissao, setShowTransmissao] = useState(false);
  const [fornecedorSelecionado, setFornecedorSelecionado] = useState<string | null>(null);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [enviandoFollowUp, setEnviandoFollowUp] = useState(false);
  const [mostrarExpiradas, setMostrarExpiradas] = useState(false);
  const [cotacaoEmEdicaoId, setCotacaoEmEdicaoId] = useState<string | null>(null);
  // O modal so le a cotacao na montagem; trocar a key a cada abertura remonta com o formulario certo.
  const [chaveDoModal, setChaveDoModal] = useState(0);
  const [cotacaoParaExcluirId, setCotacaoParaExcluirId] = useState<string | null>(null);
  const [cotacaoParaAnalisarId, setCotacaoParaAnalisarId] = useState<string | null>(null);
  const [marcandoAnalise, setMarcandoAnalise] = useState(false);
  const [excluindo, setExcluindo] = useState(false);
  const [mostrarRejeitadas, setMostrarRejeitadas] = useState(false);
  const [cotacaoParaRecusarId, setCotacaoParaRecusarId] = useState<string | null>(null);
  const [motivoRecusa, setMotivoRecusa] = useState('');
  const [recusando, setRecusando] = useState(false);

  const solicitacao = useMemo(
    () => solicitacoes.find(s => s.id === solicitacaoId),
    [solicitacoes, solicitacaoId],
  );

  const adaptedCotacoes = useMemo(() => adaptCotacoesFromDB(cotacoes), [cotacoes]);
  const allCotacoes = useMemo(() => unirCotacoesPorId(adaptedCotacoes, cotacoesAPI), [adaptedCotacoes, cotacoesAPI]);
  // Cotacao que o cron expirou (`check-expiry-alerts`) sai da comparacao, do
  // ranking e da analise; aparece so no painel de expiradas.
  const { ativas: naoExpiradas, expiradas: cotacoesExpiradas } = useMemo(() => separarCotacoesExpiradas(allCotacoes), [allCotacoes]);
  // Proposta recusada pelo comprador tambem sai da comparacao, do ranking e da
  // analise; fica no painel de recusadas, com o motivo.
  const { ativas: cotacoesAtivas, rejeitadas: cotacoesRejeitadas } = useMemo(() => separarCotacoesRejeitadas(naoExpiradas), [naoExpiradas]);
  // Proposta em outra moeda: o total, o ranking e os graficos abaixo somam os
  // valores como se todos fossem reais (formatCurrency e BRL fixo), entao o aviso
  // vem antes do comparativo.
  const avisoDeMoeda = useMemo(() => avisoDeMoedaDasCotacoes(cotacoesAtivas), [cotacoesAtivas]);
  const cotacoesDbAtivas = useMemo(() => cotacoes.filter(c => c.status !== 'expirada'), [cotacoes]);
  const followUp = useMemo(() => resumoFollowUpDaCotacao(cotacoesDbAtivas[0]), [cotacoesDbAtivas]);
  const podeRenovar = hasRole(['admin', 'coordinator', 'buyer']);

  // Cotacao vencedora primeiro (mesma ordem de allCotacoes) e depois as demais:
  // o painel cobra a cotacao que o comprador esta analisando.
  const cotacaoDoFollowUp = useMemo(() => {
    if (!fornecedorSelecionado) return cotacoesDbAtivas[0];
    return cotacoesDbAtivas.find(c => c.id === fornecedorSelecionado) ?? cotacoesDbAtivas[0];
  }, [cotacoesDbAtivas, fornecedorSelecionado]);

  const decidirFollowUp = useMemo(() => podeDispararFollowUp(cotacaoDoFollowUp), [cotacaoDoFollowUp]);

  const handleDispararFollowUp = useCallback(async () => {
    if (!cotacaoDoFollowUp?.id || enviandoFollowUp) return;
    const decisao = podeDispararFollowUp(cotacaoDoFollowUp);
    if (!decisao.pode) {
      toast.info(decisao.motivo);
      return;
    }
    setEnviandoFollowUp(true);
    try {
      const resultado = await dispararFollowUpManual(
        (cotacaoId) => supabase.functions.invoke('cotacao-followup-request', {
          body: { cotacao_id: cotacaoId },
        }),
        cotacaoDoFollowUp.id,
      );
      if (resultado.ok) {
        toast.success('Follow-up registrado e enviado ao solicitante.');
        recarregarCotacoes();
      } else {
        toast.error(resultado.motivo);
      }
    } finally {
      setEnviandoFollowUp(false);
    }
  }, [cotacaoDoFollowUp, enviandoFollowUp, recarregarCotacoes]);

  const handleSelecionar = useCallback(async (id: string, justificativa?: string) => {
    // Persist only real DB cotacoes (uuid); simulated api-/manual- ids stay UI-only.
    const isReal = cotacoes.some(c => c.id === id);
    if (isReal && selectCotacao) {
      // Se o RLS barrou a gravacao, nao marca na tela o que o banco recusou.
      const gravou = await selectCotacao(id, justificativa);
      if (!gravou) return;
    }
    setFornecedorSelecionado(id);
  }, [cotacoes, selectCotacao]);

  const motivoBloqueioDaCotacao = useCallback((id: string) => {
    const doBanco = cotacoes.find(c => c.id === id);
    if (!doBanco) return 'Cotação ainda não carregada do banco: recarregue a tela.';
    if (verificandoPedidos) return 'Verificando se há pedido ligado à cotação…';
    if (erroPedidos) return erroPedidos;
    return motivoBloqueioCotacao(
      { selecionada: Boolean(doBanco.selecionada) || fornecedorSelecionado === id },
      solicitacao?.status,
      pedidosPorCotacao[id],
    );
  }, [cotacoes, fornecedorSelecionado, solicitacao?.status, pedidosPorCotacao, verificandoPedidos, erroPedidos]);

  // RB-073: a mensagem de cotacao precisa do item como texto, porque a
  // solicitacao guarda produto/observacoes dentro de descricao
  // ("Produto: X.\nQuantidade: N.\nObservacoes da OS: ...").
  const idsDosFornecedoresQueCotaram = useMemo(
    () => new Set(cotacoes.map(c => c.fornecedor_id).filter((id): id is string => Boolean(id))),
    [cotacoes],
  );

  const demandaDaCotacao = useMemo<DemandaParaCotacao>(() => {
    const descricao = String(solicitacao?.descricao ?? "");
    const produtoDescrito = descricao.match(/Produto:\s*(.+)/i)?.[1]?.trim();
    const observacoesDescritas = descricao.match(/Observa[^:]*:\s*([\s\S]+)/i)?.[1]?.replace(/\s+/g, " ").trim();
    return {
      numeroSolicitacao: solicitacao?.numero ?? null,
      produto: produtoDescrito || String(solicitacao?.titulo ?? ""),
      quantidade: solicitacao?.quantidade ?? null,
      unidade: solicitacao?.unidade ?? null,
      observacoes: observacoesDescritas || null,
    };
  }, [solicitacao]);

  // Fornecedor sem telefone no espelho do Singu nao tem como receber a cotacao
  // pelo Zapp: avisa em vez de abrir conversa vazia.
  const pedirCotacaoNoZapp = useCallback((fornecedorId: string) => {
    const fornecedor = fornecedores.find(f => f.id === fornecedorId);
    if (!fornecedor) return;
    const url = buildZappConversaUrl(fornecedor.telefone, {
      ref: `fornecedor:${fornecedor.id}`,
      texto: montarMensagemCotacao("disponibilidade", demandaDaCotacao, {}, fornecedor.nome_fantasia || fornecedor.razao_social),
    });
    if (!url) {
      toast.error(`${fornecedor.nome_fantasia || fornecedor.razao_social} esta sem telefone valido no cadastro; a cotacao nao pode ir pelo Zapp.`);
      return;
    }
    window.open(url, "_blank", "noopener,noreferrer");
  }, [fornecedores, demandaDaCotacao]);
  const abrirModalManual = useCallback((cotacaoId: string | null) => {
    setCotacaoEmEdicaoId(cotacaoId);
    setChaveDoModal(k => k + 1);
    setShowManualModal(true);
  }, []);

  const handleConfirmarExclusao = useCallback(async () => {
    if (!cotacaoParaExcluirId || excluindo) return;
    const bloqueio = motivoBloqueioDaCotacao(cotacaoParaExcluirId);
    if (bloqueio) {
      toast.error(bloqueio);
      setCotacaoParaExcluirId(null);
      return;
    }
    setExcluindo(true);
    try {
      // deleteCotacao ja avisa erro/permissao; so fecha o dialogo se o banco excluiu.
      if (await deleteCotacao(cotacaoParaExcluirId)) {
        setCotacoesAPI(lista => lista.filter(c => c.id !== cotacaoParaExcluirId));
        setCotacaoParaExcluirId(null);
      }
    } finally {
      setExcluindo(false);
    }
  }, [cotacaoParaExcluirId, excluindo, motivoBloqueioDaCotacao, deleteCotacao]);

  const handleRenovarExpirada = useCallback(async (expirada: CotacaoAPI, validade: string) => {
    const criada = await createCotacao({
      solicitacao_id: solicitacaoId,
      ...montarRenovacaoDeCotacao(expirada, validade),
    });
    return Boolean(criada);
  }, [createCotacao, solicitacaoId]);

  const motivoBloqueioDaAnalise = useCallback((id: string) => {
    const doBanco = cotacoes.find(c => c.id === id);
    if (!doBanco) return 'Cotação ainda não carregada do banco: recarregue a tela.';
    if (verificandoPedidos) return 'Verificando se há pedido ligado à cotação…';
    if (erroPedidos) return erroPedidos;
    return motivoBloqueioAnalise(
      {
        selecionada: Boolean(doBanco.selecionada) || fornecedorSelecionado === id,
        statusCotacao: doBanco.status,
      },
      solicitacao?.status,
      pedidosPorCotacao[id],
    );
  }, [cotacoes, fornecedorSelecionado, solicitacao?.status, pedidosPorCotacao, verificandoPedidos, erroPedidos]);

  const handleConfirmarAnalise = useCallback(async () => {
    if (!cotacaoParaAnalisarId || marcandoAnalise) return;
    const bloqueio = motivoBloqueioDaAnalise(cotacaoParaAnalisarId);
    if (bloqueio) {
      toast.error(bloqueio);
      setCotacaoParaAnalisarId(null);
      return;
    }
    setMarcandoAnalise(true);
    try {
      // marcarEmAnalise ja avisa erro/permissao; so fecha quando o banco gravou.
      if (await marcarEmAnalise(cotacaoParaAnalisarId)) setCotacaoParaAnalisarId(null);
    } finally {
      setMarcandoAnalise(false);
    }
  }, [cotacaoParaAnalisarId, marcandoAnalise, motivoBloqueioDaAnalise, marcarEmAnalise]);

  const motivoBloqueioDaRecusa = useCallback((id: string) => {
    const doBanco = cotacoes.find(c => c.id === id);
    if (!doBanco) return 'Cotação ainda não carregada do banco: recarregue a tela.';
    if (verificandoPedidos) return 'Verificando se há pedido ligado à cotação…';
    if (erroPedidos) return erroPedidos;
    return motivoBloqueioRecusa(
      {
        selecionada: Boolean(doBanco.selecionada) || fornecedorSelecionado === id,
        statusCotacao: doBanco.status,
      },
      solicitacao?.status,
      pedidosPorCotacao[id],
    );
  }, [cotacoes, fornecedorSelecionado, solicitacao?.status, pedidosPorCotacao, verificandoPedidos, erroPedidos]);

  const abrirRecusa = useCallback((id: string) => {
    setMotivoRecusa('');
    setCotacaoParaRecusarId(id);
  }, []);

  const handleConfirmarRecusa = useCallback(async () => {
    if (!cotacaoParaRecusarId || recusando) return;
    const bloqueio = motivoBloqueioDaRecusa(cotacaoParaRecusarId);
    if (bloqueio) {
      toast.error(bloqueio);
      setCotacaoParaRecusarId(null);
      return;
    }
    const problema = erroDoMotivoDeRecusa(motivoRecusa);
    if (problema) {
      toast.error(problema);
      return;
    }
    setRecusando(true);
    try {
      // rejectCotacao ja avisa erro/permissao; so fecha quando o banco gravou.
      if (await rejectCotacao(cotacaoParaRecusarId, motivoRecusa)) {
        setCotacoesAPI(lista => lista.filter(c => c.id !== cotacaoParaRecusarId));
        if (fornecedorSelecionado === cotacaoParaRecusarId) setFornecedorSelecionado(null);
        setCotacaoParaRecusarId(null);
        setMotivoRecusa('');
      }
    } finally {
      setRecusando(false);
    }
  }, [cotacaoParaRecusarId, recusando, motivoRecusa, motivoBloqueioDaRecusa, rejectCotacao, fornecedorSelecionado]);

  const handleReabrirRecusada = useCallback(async (cotacao: CotacaoAPI) => {
    return reopenCotacao(cotacao.id);
  }, [reopenCotacao]);

  const handleAiAnalyze = useCallback(async () => {
    if (!solicitacao || cotacoesAtivas.length === 0) return;
    setIsAiAnalyzing(true);
    try {
      const result = buildQuoteAnalysis(cotacoesAtivas);
      setAiAnalysis(
        result
          ? result.lines.map((line, index) => `${index + 1}. ${line}`).join('\n\n')
          : null
      );
      if (!result) toast.info('Nenhuma cotacao com valor registrado para analisar');
    } finally {
      setIsAiAnalyzing(false);
    }
  }, [solicitacao, cotacoesAtivas]);

  useEffect(() => {
    if (buscaStatus === 'done' && cotacoesAPI.length > 0) handleAiAnalyze();
  }, [buscaStatus, cotacoesAPI, handleAiAnalyze]);

  const handleBuscarCotacoes = async () => {
    setBuscaStatus('searching');
    try {
      const results = await fetchRegisteredQuotes(solicitacaoId, solicitacao?.quantidade || 100, organizationId);
      setCotacoesAPI(results);
      setBuscaStatus('done');
      if (results.length > 0) {
        toast.success(`${results.length} cotacoes registradas encontradas`);
      } else {
        toast.info('Nenhuma cotacao registrada para esta solicitacao');
      }
    } catch {
      setBuscaStatus('idle');
    }
  };

  // `placeholderData: keepPreviousData` e global (src/lib/query-client.ts) e serve a
  // lista da solicitacao ANTERIOR enquanto a nova carrega, com `loading` false.
  // Como a query filtra por `id` no servidor, lista com linhas e nenhuma do id
  // pedido so pode ser dado anterior -- tratar como carregando, senao a tela diz
  // "nao encontrada" para uma solicitacao que existe.
  const servindoOutraSolicitacao = solicitacoes.length > 0 && !solicitacao;

  if (loadingSolicitacoes || servindoOutraSolicitacao) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-64 bg-white/5 animate-pulse rounded-xl" />
        <div className="h-48 w-full bg-white/5 animate-pulse rounded-[2.5rem]" />
      </div>
    );
  }

  // Falha de leitura (rede, RLS, timeout) tambem deixa a lista vazia. Dizer
  // "nao existe ou esta fora do seu acesso" nesse caso e afirmar algo que o
  // codigo nao sabe, e manda o comprador procurar um problema que nao existe.
  if (erroSolicitacoes) {
    return (
      <ElitePageWrapper>
        <IllustratedEmptyState
          type="orders"
          title="Não foi possível carregar a solicitação"
          description="A leitura falhou — isso não significa que a solicitação não existe nem que você não tem acesso. Tente de novo."
          action={{ label: "Tentar de novo", onClick: () => { void recarregarSolicitacao(); } }}
        />
      </ElitePageWrapper>
    );
  }

  if (!solicitacao) {
    return (
      <ElitePageWrapper>
        <IllustratedEmptyState
          type="orders"
          title="Solicitação não encontrada"
          description="O link aponta para uma solicitação que não existe ou está fora do seu acesso. Abra a cotação a partir da lista de solicitações."
          action={{ label: "Ir para Solicitações", onClick: () => window.location.href = '/solicitacoes' }}
        />
      </ElitePageWrapper>
    );
  }

  return (
    <>
    <ModuleErrorBoundary module="cotacoes">
      <ElitePageWrapper>
        <div className="space-y-10 pb-20">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div className="flex items-center gap-5">
              <div className="w-16 h-16 bg-amber-500/10 rounded-[2rem] flex items-center justify-center text-amber-400 shadow-inner">
                <Search className="w-8 h-8" />
              </div>
              <div>
                <h1 className="text-4xl font-black text-white tracking-tight uppercase leading-none" style={{ fontFamily: 'Outfit, sans-serif' }}>Quotation Cockpit</h1>
                <div className="flex items-center gap-3 mt-3">
                   <Badge variant="outline" className="text-[10px] font-black uppercase tracking-widest border-amber-500/30 text-amber-400 px-3 py-1">#{solicitacao.numero}</Badge>
                   <span className="text-[10px] text-zinc-500 uppercase font-black tracking-widest opacity-50">• Competitive Market Analysis</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <EliteButton onClick={() => abrirModalManual(null)} data-tour="cotacao-manual" className="h-11 px-8 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 border-none shadow-lg shadow-violet-500/20 font-black text-[10px] tracking-widest uppercase">
                <Plus className="w-4 h-4 mr-2" /> ADD QUOTE
              </EliteButton>
              <EliteButton
                variant="outline"
                onClick={() => setShowTransmissao(true)}
                data-tour="cotacao-zapp"
                className="h-11 px-6 rounded-xl font-black text-[10px] tracking-widest uppercase text-zinc-200"
              >
                <MessageCircle className="w-4 h-4 mr-2" /> PEDIR PELO ZAPP
              </EliteButton>
            </div>
          </div>

          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            data-tour="cotacao-produto"
            className="bg-white/[0.03] p-8 rounded-[2.5rem] border border-white/5 backdrop-blur-2xl relative overflow-hidden shadow-2xl"
          >
            <div className="absolute top-0 right-0 p-8 opacity-5 rotate-12">
              <Package className="w-40 h-40 text-violet-500" />
            </div>
            
            <div className="flex flex-col md:flex-row gap-10 relative z-10">
              <div className="flex-1">
                <div className="flex items-center gap-4 mb-6">
                  <h2 className="text-2xl font-black uppercase text-white tracking-tight leading-none">{solicitacao.titulo}</h2>
                  <Badge className="bg-violet-500/10 text-violet-400 border border-violet-500/20 rounded-lg px-3 py-1 text-[10px] font-black uppercase tracking-widest">{solicitacao.tipo}</Badge>
                </div>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-8">
                  <div className="space-y-1">
                    <span className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">Quantity</span>
                    <p className="text-lg font-bold text-zinc-100">{solicitacao.quantidade} {solicitacao.unidade}</p>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">Target Price</span>
                    <p className="text-lg font-black text-violet-400">
                      {solicitacao.valor_estimado ? formatCurrency(solicitacao.valor_estimado) : 'TBD'}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">Priority</span>
                    <div>
                       <Badge className={cn(
                         "font-black uppercase text-[9px] tracking-widest border-none px-3 py-1",
                         solicitacao.prioridade === 'urgente' ? "bg-rose-500/20 text-rose-400" : "bg-amber-500/20 text-amber-400"
                       )}>{solicitacao.prioridade}</Badge>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">Department</span>
                    <p className="text-sm font-bold text-zinc-300">{solicitacao.departamento || 'OPERATIONAL'}</p>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>

          <AnimatePresence mode="sync">
            {(isAiAnalyzing || aiAnalysis) && (
              <motion.div
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.4 }}
              >
                <Card className="p-8 border-violet-500/20 bg-violet-500/5 backdrop-blur-xl relative rounded-[2rem] overflow-hidden group">
                  <div className="absolute top-0 right-0 p-4 opacity-[0.03] group-hover:opacity-[0.08] transition-opacity">
                    <Sparkles className="h-24 w-24 text-violet-400" />
                  </div>
                  <div className="flex gap-6">
                    <div className="w-12 h-12 rounded-[1.25rem] bg-violet-500/20 flex items-center justify-center text-violet-400 shadow-lg shadow-violet-500/10 shrink-0">
                      {isAiAnalyzing ? <Loader2 className="w-6 h-6 animate-spin" /> : <Brain className="w-6 h-6" />}
                    </div>
                    <div className="flex-1">
                      <p className="text-[11px] font-black text-violet-400 uppercase tracking-[0.2em] mb-3 flex items-center gap-2">
                        Promo Strategic Intelligence <Sparkles className="w-3.5 h-3.5" />
                      </p>
                      {isAiAnalyzing ? (
                        <p className="text-sm text-violet-300/70 font-bold uppercase tracking-widest animate-pulse">Processing competitive scenarios and risk matrix...</p>
                      ) : (
                        <div className="prose prose-sm prose-invert max-w-none font-medium text-zinc-300 leading-relaxed">
                          <ReactMarkdown>{aiAnalysis || ''}</ReactMarkdown>
                        </div>
                      )}
                    </div>
                  </div>
                </Card>
              </motion.div>
            )}
          </AnimatePresence>

          {avisoDeMoeda.texto && (
            <div
              className="flex items-start gap-3 rounded-2xl border border-amber-400/30 bg-amber-500/10 p-5"
              data-testid="aviso-moeda-cotacoes"
              role="status"
            >
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" aria-hidden="true" />
              <p className="text-sm font-semibold text-amber-200">{avisoDeMoeda.texto}</p>
            </div>
          )}

          <StrategicQuoteTable cotacoes={cotacoesAtivas} quantidade={solicitacao.quantidade} onSelecionar={handleSelecionar} />

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-10">
              <Card className="rounded-[2.5rem] border-white/5 bg-white/[0.03] backdrop-blur-3xl overflow-hidden shadow-2xl">
                <div className="p-8 border-b border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                  <div className="flex items-center gap-4">
                    <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-400 shadow-inner">
                      <Trophy className="w-6 h-6" />
                    </div>
                    <h3 className="font-black uppercase tracking-tight text-white text-lg">Quotation Benchmarking ({cotacoesAtivas.length})</h3>
                  </div>
                  <div className="flex gap-3">
                    <ComparadorCotacoes cotacoes={cotacoesAtivas} quantidade={solicitacao.quantidade} onSelecionar={handleSelecionar} />
                    <VisualComparadorCotacoes cotacoes={cotacoesAtivas} quantidade={solicitacao.quantidade} onSelecionar={handleSelecionar} />
                  </div>
                </div>
                <div className="p-8">
                  {cotacoesAtivas.length > 0 ? (
                    <RankingCotacoes 
                      cotacoes={cotacoesAtivas}
                      quantidade={solicitacao.quantidade}
                      onSelecionar={handleSelecionar}
                      selecionado={fornecedorSelecionado}
                      acoes={podeRenovar ? {
                        onEditar: abrirModalManual,
                        onExcluir: setCotacaoParaExcluirId,
                        onRecusar: abrirRecusa,
                        onAnalisar: setCotacaoParaAnalisarId,
                        motivoBloqueio: motivoBloqueioDaCotacao,
                        motivoBloqueioRecusa: motivoBloqueioDaRecusa,
                        motivoBloqueioAnalise: motivoBloqueioDaAnalise,
                      } : undefined}
                    />
                  ) : (
                    <div className="py-20 text-center space-y-6">
                      <div className="w-16 h-16 bg-white/5 rounded-[2rem] flex items-center justify-center mx-auto text-zinc-600">
                         <Package className="w-8 h-8 opacity-20" />
                      </div>
                      <p className="text-sm font-bold uppercase tracking-[0.2em] text-zinc-500">Awaiting offers for competitive analysis</p>
                      <EliteButton variant="outline" onClick={handleBuscarCotacoes} loading={buscaStatus === 'searching'} className="rounded-xl h-12 px-8 border-white/10 text-zinc-400 hover:text-violet-400 font-black tracking-widest uppercase text-[10px]">
                        <RefreshCw className="w-4 h-4 mr-2" /> BUSCAR COTAÇÕES
                      </EliteButton>
                    </div>
                  )}
                </div>
              </Card>

              <CotacoesExpiradasPanel
                expiradas={cotacoesExpiradas}
                mostrar={mostrarExpiradas}
                onAlternar={() => setMostrarExpiradas(v => !v)}
                podeRenovar={podeRenovar}
                onRenovar={handleRenovarExpirada}
              />

              <CotacoesRejeitadasPanel
                rejeitadas={cotacoesRejeitadas}
                mostrar={mostrarRejeitadas}
                onAlternar={() => setMostrarRejeitadas(v => !v)}
                podeReabrir={podeRenovar}
                onReabrir={handleReabrirRecusada}
              />

              <Card className="p-8 rounded-[2.5rem] border-white/5 bg-white/[0.02] backdrop-blur-2xl shadow-xl overflow-hidden" data-tour="cotacao-busca">
                 <div className="flex items-center gap-4 mb-8">
                    <div className="p-2.5 rounded-xl bg-violet-500/10 text-violet-400">
                      <RefreshCw className="w-5 h-5" />
                    </div>
                    <h3 className="font-black uppercase tracking-tight text-white">Automated Inquiry Status</h3>
                 </div>
                 <BuscaAutomatica status={buscaStatus} resultados={cotacoesAPI.filter(c => !c.expirada)} />
              </Card>

              {/* O gate era `solicitacao.produto_id`, coluna que nenhum fluxo de
                  criacao de solicitacao grava (nem os 2 inserts do front, nem as
                  2 edges, nem os 9 triggers da tabela): o bloco nunca entrava na
                  arvore. O componente so precisa da solicitacao e ja trata
                  carregando e lista vazia. */}
              <SupplierEcosystemSection
                produtoId={solicitacao.produto_id}
                produtoNome={solicitacao.titulo}
                solicitacaoId={solicitacao.id}
              />

              <NeuralFollowUpMonitor 
                supplierName={cotacoesAtivas[0]?.fornecedor || "Strategic Partner"} 
                itemName={solicitacao.titulo}
                ultimoFollowUpEm={followUp.ultimoFollowUpEm}
                followUpStatus={followUp.followUpStatus}
                horasDeAtraso={followUp.horasDeAtraso}
                disparoManual={{
                  disponivel: decidirFollowUp.pode && Boolean(cotacaoDoFollowUp?.id),
                  bloqueio: decidirFollowUp.pode ? null : decidirFollowUp.motivo,
                  enviando: enviandoFollowUp,
                  onDisparar: handleDispararFollowUp,
                }}
              />
            </div>

            <div className="space-y-10">
              <Card className="p-8 rounded-[2.5rem] border-white/5 bg-white/[0.03] backdrop-blur-3xl shadow-2xl relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-8 opacity-[0.02] group-hover:opacity-[0.05] transition-opacity rotate-12">
                   <History className="w-40 h-40 text-violet-500" />
                </div>
                <div className="flex items-center gap-4 mb-8 relative z-10">
                  <div className="p-2.5 rounded-xl bg-violet-500/10 text-violet-400">
                    <Brain className="w-5 h-5" />
                  </div>
                  <h3 className="font-black uppercase tracking-tight text-white">Market Intelligence</h3>
                </div>
                <div className="space-y-5 relative z-10">
                  <EliteButton variant="outline" className="w-full justify-start h-16 rounded-2xl border-white/10 bg-white/[0.02] hover:bg-white/[0.05] hover:border-violet-500/40 transition-all group" onClick={() => setShowHistoryModal(true)}>
                    <TrendingDown className="w-6 h-6 mr-5 text-emerald-400 group-hover:scale-110 transition-transform" />
                    <div className="text-left">
                      <p className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-500">Historical Benchmarks</p>
                      <p className="text-xs font-bold text-zinc-200">Price Variation Analysis</p>
                    </div>
                  </EliteButton>
                  <AISupplierSuggestion />
                </div>
                <div className="mt-10 p-5 bg-white/[0.02] rounded-2xl border border-white/5 relative z-10">
                  <div className="flex gap-4">
                    <Info className="w-5 h-5 text-violet-400 shrink-0 mt-0.5" />
                    <p className="text-[10px] leading-relaxed text-zinc-500 font-bold uppercase tracking-wider">
                      System monitors market fluctuations in real-time. Enable auto-search to capture peak global opportunities.
                    </p>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        </div>
      </ElitePageWrapper>

      <CotacaoManualModal 
        key={chaveDoModal}
        cotacao={cotacoes.find(c => c.id === cotacaoEmEdicaoId) ?? null}
        open={showManualModal} 
        onOpenChange={setShowManualModal} 
        fornecedores={adaptFornecedoresToLegacy(fornecedores)}
        quantidadeSolicitada={solicitacao.quantidade}
        onPedirCotacaoNoZapp={pedirCotacaoNoZapp}
        onSave={async (data) => {
          if (cotacaoEmEdicaoId) {
            const bloqueio = motivoBloqueioDaCotacao(cotacaoEmEdicaoId);
            if (bloqueio) {
              toast.error(bloqueio);
              return;
            }
            // Mesmo calculo do createCotacao: total = unitario x quantidade cotada + frete.
            const gravou = await updateCotacao(cotacaoEmEdicaoId, {
              fornecedor_id: data.fornecedor_id,
              valor_unitario: data.valorUnitario,
              quantidade: data.quantidadeDisponivel,
              valor_total: (data.valorUnitario * data.quantidadeDisponivel) + (data.frete || 0),
              valor_frete: data.frete || 0,
              prazo_entrega: data.prazoEntrega,
              condicao_pagamento: data.condicaoPagamento,
              validade_proposta: data.validadeProposta ?? null,
              observacoes: data.observacoes ?? null,
            });
            if (gravou) setShowManualModal(false);
            return;
          }
          const criada = await createCotacao({
            solicitacao_id: solicitacao.id,
            fornecedor_id: data.fornecedor_id,
            valor_unitario: data.valorUnitario,
            // A quantidade cotada e a que o fornecedor ofertou, nao a da
            // solicitacao: usar a da solicitacao inflava o valor_total quando
            // a oferta era parcial (saldo/lote minimo) e o comparativo passava
            // a escolher por um total que o fornecedor nunca ofertou.
            quantidade: data.quantidadeDisponivel,
            valor_frete: data.frete || 0,
            prazo_entrega: data.prazoEntrega || 7,
            condicao_pagamento: data.condicaoPagamento,
            validade_proposta: data.validadeProposta,
            observacoes: data.observacoes,
          });
          // Sem isso o modal fechava como se tivesse salvo mesmo quando o
          // insert voltou erro/permissao negada (createCotacao -> null).
          if (criada) setShowManualModal(false);
        }} 
      />
      <TransmissaoCotacaoDialog
        open={showTransmissao}
        onOpenChange={setShowTransmissao}
        fornecedores={fornecedores.filter(f => f.status === "ativo").map(f => ({
          id: f.id,
          nome: f.nome_fantasia || f.razao_social,
          telefone: f.telefone,
          email: f.email,
          cidade: f.cidade,
          estado: f.estado,
          segmento: f.segmento,
        }))}
        demanda={demandaDaCotacao}
        jaCotaram={idsDosFornecedoresQueCotaram}
      />
      <PriceHistoryModal open={showHistoryModal} onOpenChange={setShowHistoryModal} />
      <AlertDialog
        open={cotacaoParaRecusarId !== null}
        onOpenChange={(aberto) => { if (!aberto && !recusando) setCotacaoParaRecusarId(null); }}
      >
        <AlertDialogContent data-testid="confirmacao-recusa">
          <AlertDialogHeader>
            <AlertDialogTitle>Recusar esta proposta?</AlertDialogTitle>
            <AlertDialogDescription>
              {(() => {
                const c = allCotacoes.find(x => x.id === cotacaoParaRecusarId);
                return c ? `A proposta de ${c.fornecedor} (${formatCurrency(c.total)}) sai do comparativo. ` : '';
              })()}
              O motivo fica no histórico da compra. Dá para reabrir depois, no painel de recusadas.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-2">
            <Label htmlFor="motivo-recusa">Motivo da recusa</Label>
            <Textarea
              id="motivo-recusa"
              value={motivoRecusa}
              onChange={(e) => setMotivoRecusa(e.target.value)}
              placeholder="Preço acima do orçamento aprovado para esta compra"
              rows={3}
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={recusando}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={recusando}
              onClick={(e) => { e.preventDefault(); void handleConfirmarRecusa(); }}
            >
              {recusando ? 'Recusando...' : 'Recusar proposta'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={cotacaoParaExcluirId !== null} onOpenChange={(aberto) => { if (!aberto && !excluindo) setCotacaoParaExcluirId(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir cotação?</AlertDialogTitle>
            <AlertDialogDescription>
              {(() => {
                const c = allCotacoes.find(x => x.id === cotacaoParaExcluirId);
                return c ? `A cotação de ${c.fornecedor} (${formatCurrency(c.total)}) será removida do comparativo. ` : '';
              })()}
              Isso não tem volta.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={excluindo}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={excluindo}
              onClick={(e) => { e.preventDefault(); void handleConfirmarExclusao(); }}
            >
              {excluindo ? 'Excluindo...' : 'Excluir'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {/* 'analisando' e caminho so de ida: o trigger nao admite voltar para
          'pendente'. Por isso confirma antes de gravar. */}
      <AlertDialog open={cotacaoParaAnalisarId !== null} onOpenChange={(aberto) => { if (!aberto && !marcandoAnalise) setCotacaoParaAnalisarId(null); }}>
        <AlertDialogContent data-testid="confirmacao-analise-cotacao">
          <AlertDialogHeader>
            <AlertDialogTitle>Marcar proposta como em análise?</AlertDialogTitle>
            <AlertDialogDescription>
              {(() => {
                const c = allCotacoes.find(x => x.id === cotacaoParaAnalisarId);
                return c ? `A cotação de ${c.fornecedor} passa a aparecer como "Em análise" para todo mundo. ` : '';
              })()}
              Ela continua podendo ser escolhida ou recusada, mas não volta a "Pendente".
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={marcandoAnalise}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={marcandoAnalise}
              data-testid="confirmar-analise-cotacao"
              onClick={(e) => { e.preventDefault(); void handleConfirmarAnalise(); }}
            >
              {marcandoAnalise ? 'Marcando...' : 'Marcar em análise'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <OnboardingTour
        steps={cotacaoTourSteps}
        isOpen={tourAberto}
        onComplete={concluirTour}
        onSkip={pularTour}
      />
    </ModuleErrorBoundary>
    </>
  );
};

/**
 * Sem `id` no link (menu lateral, atalho, bottom nav do celular) nao da para
 * adivinhar a solicitacao. Cair em `solicitacoes[0]` - a mais recente
 * da organizacao, em qualquer status - fazia a cotacao digitada entrar na
 * compra errada, com o numero de outra solicitacao no cabecalho.
 */
const EscolhaDaSolicitacao = () => {
  const navigate = useNavigate();
  // A lista traz 100 linhas por pagina. Numa organizacao com mais solicitacoes que
  // isso -- exatamente o cenario que este fix atende -- a que o comprador quer
  // cotar pode nao estar entre as mais recentes, e sem busca nao havia saida.
  // A busca roda no SERVIDOR (titulo, numero, descricao, departamento).
  const [busca, setBusca] = useState('');
  const [buscaAplicada, setBuscaAplicada] = useState('');
  const { solicitacoes, totalCount, loading, error, refetch } = useSolicitacoes(
    buscaAplicada ? { search: buscaAplicada } : undefined,
  );

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-64 bg-white/5 animate-pulse rounded-xl" />
        <div className="h-48 w-full bg-white/5 animate-pulse rounded-[2.5rem]" />
      </div>
    );
  }

  // Erro de leitura nao e "nao ha solicitacoes": a tela nao sabe quantas existem.
  if (error) {
    return (
      <ElitePageWrapper>
        <IllustratedEmptyState
          type="orders"
          title="Não foi possível carregar as solicitações"
          description="A leitura falhou — isso não significa que não há solicitações para cotar. Tente de novo."
          action={{ label: "Tentar de novo", onClick: () => { void refetch(); } }}
        />
      </ElitePageWrapper>
    );
  }

  if (solicitacoes.length === 0) {
    return (
      <ElitePageWrapper>
        <IllustratedEmptyState
          type="orders"
          title={buscaAplicada ? "Nenhuma solicitação encontrada" : "Nenhuma solicitação para cotar"}
          description={
            buscaAplicada
              ? `Nada corresponde a "${buscaAplicada}". Tente outro título, número ou departamento.`
              : "Escolha uma solicitação na lista de solicitações para começar a cotação."
          }
          action={
            buscaAplicada
              ? { label: "Limpar busca", onClick: () => { setBusca(''); setBuscaAplicada(''); } }
              : { label: "Ir para Solicitações", onClick: () => navigate('/solicitacoes') }
          }
        />
      </ElitePageWrapper>
    );
  }

  return (
    <ElitePageWrapper>
      <div className="space-y-8 pb-20">
        <div>
          <h1 className="text-4xl font-black text-white tracking-tight uppercase leading-none" style={{ fontFamily: 'Outfit, sans-serif' }}>Quotation Cockpit</h1>
          <p className="mt-3 text-[11px] font-black uppercase tracking-[0.2em] text-zinc-500">
            Escolha a solicitação que você vai cotar
          </p>
        </div>

        <form
          className="flex flex-col sm:flex-row gap-3"
          onSubmit={(e) => { e.preventDefault(); setBuscaAplicada(busca.trim()); }}
        >
          <Input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por título, número ou departamento"
            aria-label="Buscar solicitação para cotar"
            className="h-12 rounded-xl bg-white/[0.03] border-white/10 text-zinc-200"
          />
          <EliteButton type="submit" variant="outline" className="rounded-xl h-12 px-8 border-white/10 text-zinc-300 font-black tracking-widest uppercase text-[10px]">
            Buscar
          </EliteButton>
          {buscaAplicada && (
            <EliteButton
              type="button"
              variant="outline"
              onClick={() => { setBusca(''); setBuscaAplicada(''); }}
              className="rounded-xl h-12 px-6 border-white/10 text-zinc-400 font-black tracking-widest uppercase text-[10px]"
            >
              Limpar
            </EliteButton>
          )}
        </form>

        {totalCount > solicitacoes.length && (
          <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-amber-400/80">
            Mostrando {solicitacoes.length} de {totalCount} solicitações — use a busca para achar a que falta
          </p>
        )}

        <Card className="rounded-[2.5rem] border-white/5 bg-white/[0.03] backdrop-blur-3xl overflow-hidden shadow-2xl">
          <CardContent className="p-4 divide-y divide-white/5">
            {solicitacoes.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => navigate(`/cotacao?id=${s.id}`)}
                className="w-full flex items-center justify-between gap-6 p-4 text-left hover:bg-white/[0.04] rounded-2xl transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-3">
                    <Badge variant="outline" className="text-[10px] font-black uppercase tracking-widest border-amber-500/30 text-amber-400 px-3 py-1">#{s.numero}</Badge>
                    <Badge className="bg-violet-500/10 text-violet-400 border border-violet-500/20 rounded-lg px-3 py-1 text-[10px] font-black uppercase tracking-widest">{s.status}</Badge>
                  </div>
                  <p className="mt-2 text-sm font-bold text-zinc-200 truncate">{s.titulo}</p>
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <span className="text-sm font-black text-violet-400">
                    {s.valor_estimado ? formatCurrency(s.valor_estimado) : 'TBD'}
                  </span>
                  <ArrowRight className="w-4 h-4 text-zinc-500" />
                </div>
              </button>
            ))}
          </CardContent>
        </Card>

        <EliteButton variant="outline" onClick={() => navigate('/solicitacoes')} className="rounded-xl h-12 px-8 border-white/10 text-zinc-400 font-black tracking-widest uppercase text-[10px]">
          <Filter className="w-4 h-4 mr-2" /> Ver todas as solicitações
        </EliteButton>

        {/* RB-040: produto fora do catalogo e preco de gravadora nao passam por
            solicitacao de material -- tem entrada propria, com ranking e historico. */}
        <button
          type="button"
          onClick={() => navigate('/cotacao/comercial')}
          className="w-full text-left rounded-2xl border border-white/10 bg-white/[0.02] p-4 hover:bg-white/[0.05] transition-colors"
        >
          <p className="text-[11px] font-black uppercase tracking-[0.2em] text-amber-400">
            Cotacao comercial e de gravacao
          </p>
          <p className="mt-1 text-sm text-zinc-400">
            Precisa de preco para produto fora do catalogo ou para uma gravadora? Registre aqui, sem solicitacao.
          </p>
        </button>
      </div>
    </ElitePageWrapper>
  );
};

/**
 * `/cotacao/:id` existe nas rotas e era ignorado: a tela lia so `?id=`.
 */
const Cotacao = () => {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const solicitacaoId = id || searchParams.get("id");

  if (!solicitacaoId) return <EscolhaDaSolicitacao />;
  return <CotacaoDaSolicitacao solicitacaoId={solicitacaoId} />;
};

export default Cotacao;
