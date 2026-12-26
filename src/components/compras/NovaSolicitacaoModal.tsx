import { useState, useCallback, useEffect, useMemo, useRef } from "react";
import { logger } from '@/lib/logger';
import { mensagemDeErroDaEdge } from '@/lib/invokeEdge';
import { SolicitacaoReviewStep } from "./solicitacao/SolicitacaoReviewStep";
import { useUnsavedChangesWarning } from "@/hooks/useUnsavedChangesWarning";
import { 
  Plus, Package, Check, Loader2,
  Building2, DollarSign, ShieldCheck, ArrowRight, ArrowLeft, AlertCircle, Upload, X, Search,
  Undo2, Sparkles, Trash2
} from "lucide-react";
import { EliteButton } from "@/components/atoms/EliteButton";
import { useImageCompression } from "@/hooks/useImageCompression";
import { formatBytes } from "@/lib/imageCompression";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/features/auth";
import { getStorageTenantId, privateStoragePath } from "@/lib/storageFiles";
import DOMPurify from "dompurify";
import { solicitacaoSchema, type SolicitacaoFormData as NovaSolicitacaoData } from "@/schemas/solicitacao.schema";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { toast } from "@/lib/feedbackToast";
import { cn, formatCurrency } from "@/lib/utils";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Step1Identification, Step2Specifications, Step3Values } from "./solicitacao/SolicitacaoFormSteps";
import { useLimiteAlcada } from "@/hooks/useLimiteAlcada";
import { montarEmpresas } from "@/features/solicitacoes/pessoasDaEmpresa";
import { usePessoasDaEmpresa } from "@/features/solicitacoes/hooks/usePessoasDaEmpresa";

const RASCUNHO_KEY = 'nova_solicitacao_draft';
const RASCUNHO_MSG = 'Você tem um rascunho de solicitação preenchido. Fechar agora mantém o rascunho salvo, mas os campos da tela em andamento serão limpos. Deseja sair?';

const initialFormData: NovaSolicitacaoData = {
  empresa: '',
  vendedor: '',
  produto: '',
  categoriaId: '',
  quantidade: 0,
  tipo: 'PE_LISO',
  prazoEntrega: '',
  observacoes: '',
  prioridade: 'normal',
  valorEstimado: 0,
  centroCusto: '',
  costCenterId: '',
  anexos: [],
  pimProductId: '',
  pimVariantId: null,
};

interface BudgetCheckResult {
  available: boolean;
  has_budget: boolean;
  budget_total?: number;
  budget_available?: number;
  budget_committed?: number;
  budget_used?: number;
  requested?: number;
  message: string;
}

const STEPS = [
  { num: 1, label: 'Identificação', icon: Building2 },
  { num: 2, label: 'Especificações', icon: Package },
  { num: 3, label: 'Valores', icon: DollarSign },
  { num: 4, label: 'Revisão', icon: ShieldCheck },
];

export interface AvisoAnexosNaoEnviados {
  titulo: string;
  descricao: string;
}

/**
 * Texto do aviso quando nem todos os anexos chegam ao storage.
 *
 * A solicitacao ja foi gravada e isso continua verdade: o aviso fala apenas dos
 * arquivos que ficaram para tras, com nome e quantidade, para a tela nao
 * anunciar como salvo o que nao esta no servidor.
 */
export const resumoAnexosNaoEnviados = (
  falhas: string[],
  total: number,
  semTenantDeUpload: boolean,
): AvisoAnexosNaoEnviados => {
  const quantidade = falhas.length;
  const pluralFalhas = quantidade > 1;
  const titulo = pluralFalhas
    ? `${quantidade} de ${total} anexos não foram enviados`
    : `${quantidade} de ${total} anexo não foi enviado`;
  const consequencia = pluralFalhas ? 'esses arquivos não estão no servidor' : 'esse arquivo não está no servidor';
  const motivo = semTenantDeUpload
    ? 'Organização não identificada para o upload: faça login novamente.'
    : 'O envio para o storage falhou.';
  return {
    titulo,
    descricao: `${falhas.join(', ')} — a solicitação foi criada, mas ${consequencia}. ${motivo}`,
  };
};

/**
 * QA J1-07: a resposta da consulta de orcamento era `null` em dois casos
 * diferentes -- "ainda nao checado" e "a checagem falhou" -- e o FINALIZAR
 * ficava liberado nos dois. Sem resposta do orcamento nao se envia nada:
 * devolve o motivo da recusa, ou `null` quando pode seguir.
 */
export const motivoParaNaoEnviarSolicitacao = (
  exigeOrcamento: boolean,
  saldo: Pick<BudgetCheckResult, 'available'> | null,
): string | null => {
  if (!exigeOrcamento) return null;
  if (!saldo) {
    return 'Nao foi possivel conferir o saldo do centro de custo. A solicitacao nao foi enviada -- tente de novo.';
  }
  if (!saldo.available) {
    return 'Saldo insuficiente no centro de custo: a solicitacao nao foi enviada.';
  }
  return null;
};

/**
 * Mensagem para a falha ao gravar o valor na triagem.
 *
 * A trava de orcamento no UPDATE (migration 20261207040000) recusa com
 * ERRCODE P0001 e a mensagem ja traz o saldo do centro de custo. Sem este
 * recorte o comprador lia "tente novamente" para um estouro de teto -- e
 * tentava de novo, com o mesmo valor, para sempre.
 */
export const mensagemDeFalhaAoGravarValor = (erro: unknown): string => {
  // O `throw error` do supabase-js joga um PostgrestError, que NAO e Error:
  // `String(obj)` daria "[object Object]" e a mensagem do banco se perderia.
  const texto =
    typeof erro === 'object' && erro !== null && 'message' in erro
      ? String((erro as { message?: unknown }).message ?? '')
      : String(erro ?? '');
  const motivoOrcamento = /orcamento_insuficiente:\s*(.+)/i.exec(texto);
  if (motivoOrcamento) return motivoOrcamento[1].trim();
  return 'Nao foi possivel gravar o valor. Tente novamente.';
};

export function NovaSolicitacaoModal({ onSuccess, solicitacaoParaCorrigir }: { onSuccess?: () => void; solicitacaoParaCorrigir?: { id: string; valorEstimado: number | null } | null }) {
  const { user, organizationId, tenantId, availableEmpresas, selectedEmpresaId } = useAuth();
  const empresas = useMemo(() => montarEmpresas(availableEmpresas), [availableEmpresas]);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(1);
  /**
   * Corrigindo uma solicitacao existente (ex.: pedido que chegou sem valor
   * estimado e por isso nunca entra na alçada). Sem id o modal so cria.
   */
  const [corrigindo, setCorrigindo] = useState<{ id: string; valorEstimado: number | null } | null>(null);
  const [salvandoValor, setSalvandoValor] = useState(false);
  const [valorCorrecao, setValorCorrecao] = useState('0,00');
  const [formData, setFormData] = useState<NovaSolicitacaoData>(() => {
    try {
      const saved = localStorage.getItem('nova_solicitacao_draft');
      return saved ? JSON.parse(saved) : initialFormData;
    } catch {
      return initialFormData;
    }
  });
  const empresaSelecionada = useMemo(
    () => empresas.find((e) => e.nome === formData.empresa) ?? null,
    [empresas, formData.empresa],
  );
  const { pessoas, loading: pessoasLoading } = usePessoasDaEmpresa(empresaSelecionada?.id ?? null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isProcessingNeural, setIsProcessingNeural] = useState(false);
  const [neuralInput, setNeuralInput] = useState("");
  const { limite: limiteAlcada } = useLimiteAlcada(organizationId, formData.costCenterId || null);
  const [errors, setErrors] = useState<Partial<Record<keyof NovaSolicitacaoData, string>>>({});
  const [budgetCheck, setBudgetCheck] = useState<BudgetCheckResult | null>(null);
  const [isCheckingBudget, setIsCheckingBudget] = useState(false);
  // QA J1-07: quando a consulta de saldo falhava (rede, RLS, timeout) o codigo
  // fazia setBudgetCheck(null), e `null` significa "nao checado" -- a mesma
  // coisa que o estado inicial. O FINALIZAR voltava a ficar liberado e a
  // solicitacao entrava como se houvesse saldo. "Nao deu para checar" tem de
  // ser um estado proprio, e ele bloqueia.
  const [checagemDeSaldoFalhou, setChecagemDeSaldoFalhou] = useState(false);
  const [history, setHistory] = useState<NovaSolicitacaoData[]>([]);
  const [temRascunho, setTemRascunho] = useState<boolean>(() => Boolean(localStorage.getItem(RASCUNHO_KEY)));
  // Fechar a aba ou navegar para outra rota com o formulario preenchido tambem
  // custa o trabalho nao enviado: o aviso do navegador cobre esse caminho.
  useUnsavedChangesWarning(temRascunho, RASCUNHO_MSG);
  const isInternalUpdate = useRef(false);

  useEffect(() => {
    if (formData !== initialFormData && !isInternalUpdate.current) {
      localStorage.setItem(RASCUNHO_KEY, JSON.stringify(formData));
      setTemRascunho(true);
    }
  }, [formData]);

  // Sem escolha salva no rascunho: abre na empresa em foco (ou na unica do usuario).
  useEffect(() => {
    if (formData.empresa || empresas.length === 0) return;
    const alvo = empresas.find((e) => e.id === selectedEmpresaId) ?? (empresas.length === 1 ? empresas[0] : null);
    if (alvo) setFormData((prev) => (prev.empresa ? prev : { ...prev, empresa: alvo.nome }));
  }, [empresas, selectedEmpresaId, formData.empresa]);

  const pushToHistory = useCallback((data: NovaSolicitacaoData) => {
    setHistory(prev => [...prev.slice(-9), data]); // Keep last 10 versions
  }, []);

  const handleUndo = useCallback(() => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    isInternalUpdate.current = true;
    setFormData(prev);
    setHistory(prevH => prevH.slice(0, -1));
    toast.success("Ação desfeita");
    setTimeout(() => { isInternalUpdate.current = false; }, 100);
  }, [history]);

  const processNeuralDraft = useCallback(async () => {
    if (!neuralInput.trim()) return;
    setIsProcessingNeural(true);
    try {
      const { data, error } = await supabase.functions.invoke('process-solicitacao-neural', {
        body: { input: neuralInput }
      });
      if (error) throw new Error(await mensagemDeErroDaEdge(error, "Falha ao interpretar o texto."));
      const fields = (data?.fields ?? data) as Partial<NovaSolicitacaoData> | null | undefined;
      if (!fields || typeof fields !== "object" || Array.isArray(fields)) {
        throw new Error("A interpretação do texto não retornou campos preenchíveis");
      }
      setFormData(prev => ({ ...prev, ...fields }));
      toast.success("Dados preenchidos a partir do texto!");
    } catch (error) {
      toast.error("Não foi possível interpretar o texto da solicitação.");
    } finally {
      setIsProcessingNeural(false);
    }
  }, [neuralInput]);

  const updateField = useCallback(<K extends keyof NovaSolicitacaoData>(field: K, value: NovaSolicitacaoData[K]) => {
    pushToHistory(formData);
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: undefined }));
    }
    if (field === 'valorEstimado' || field === 'costCenterId') {
      setBudgetCheck(null);
    }
  }, [pushToHistory, formData, errors]);

  const validateWithSchema = (currentStep: number) => {
    const result = solicitacaoSchema.safeParse(formData);
    if (result.success) return true;

    const newErrors: Partial<Record<keyof NovaSolicitacaoData, string>> = {};
    result.error.issues.forEach(issue => {
      const path = issue.path[0] as keyof NovaSolicitacaoData;
      if (currentStep === 1 && (path === 'empresa' || path === 'vendedor')) {
        newErrors[path] = issue.message;
      } else if (currentStep === 2 && (path === 'produto' || path === 'quantidade' || path === 'prazoEntrega')) {
        newErrors[path] = issue.message;
      } else if (currentStep === 3 && (path === 'valorEstimado' || path === 'costCenterId')) {
        newErrors[path] = issue.message;
      }
    });

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const checkBudget = async (): Promise<BudgetCheckResult | null> => {
    if (!formData.costCenterId || formData.valorEstimado <= 0) return null;
    setIsCheckingBudget(true);
    try {
      const { data, error } = await supabase.rpc('check_budget_availability', {
        p_cost_center_id: formData.costCenterId,
        p_valor: formData.valorEstimado,
      });
      if (error) throw error;
      const resultado = data as unknown as BudgetCheckResult;
      setBudgetCheck(resultado);
      setChecagemDeSaldoFalhou(false);
      return resultado;
    } catch (error: unknown) {
      logger.error('Budget check error', { error });
      setBudgetCheck(null);
      setChecagemDeSaldoFalhou(true);
      return null;
    } finally {
      setIsCheckingBudget(false);
    }
  };

  const handleNext = async () => {
    if (validateWithSchema(step)) {
      if (step === 3) {
        if (formData.costCenterId && formData.valorEstimado > 0) {
          await checkBudget();
        }
      }
      setStep(prev => prev + 1);
    }
  };

  const handleBack = () => {
    if (step > 1) setStep(step - 1);
  };

  const handleSubmit = async () => {
    if (!user || !organizationId) {
      toast.error('Você precisa estar logado em uma organização');
      return;
    }
    // A checagem da etapa 3 pode ter falhado, ou o valor pode ter mudado depois
    // dela: o insert nunca sai sem uma resposta fresca do orcamento.
    const exigeOrcamento = Boolean(formData.costCenterId) && formData.valorEstimado > 0;
    const recusa = motivoParaNaoEnviarSolicitacao(
      exigeOrcamento,
      exigeOrcamento ? await checkBudget() : null,
    );
    if (recusa) {
      toast.error(recusa);
      return;
    }

    setIsSubmitting(true);
    
    try {
      const sanitizedTitulo = DOMPurify.sanitize(formData.produto);
      const sanitizedDescricao = DOMPurify.sanitize(formData.observacoes || '');

      const { data: numData } = await supabase.rpc('generate_sequential_number', {
        prefix: 'SOL',
        table_name: 'solicitacoes',
      });
      const numero = numData || `SOL-${Date.now()}`;

      const tipoMap: Record<string, string> = {
        PE_LISO: 'material',
        FAB_LISO: 'material',
        FAB_PERSONALIZADO: 'servico',
        // Gravacao externa (DD-44) e servico: o produto vem de terceiro e o
        // Supply so compra a gravacao. O caminho real vai em grupo_producao.
        GRAVACAO_EXTERNA: 'servico',
      };

      // Grupo de producao do MANUAL P18: e o que a tela de compras usa para
      // decidir o caminho. Antes o caminho existia so no rotulo e o banco
      // recebia `material`/`servico`, o que jogava gravacao externa e
      // fabricado personalizado em "PE LISO".
      const grupoProducaoMap: Record<string, string> = {
        PE_LISO: 'pronta_entrega_liso',
        FAB_LISO: 'fabricado_liso',
        FAB_PERSONALIZADO: 'fabricado_personalizado',
        GRAVACAO_EXTERNA: 'gravacao_externa',
      };

      const prioridadeMap: Record<string, string> = {
        baixa: 'baixa',
        normal: 'media',
        alta: 'alta',
        urgente: 'urgente',
      };

      const grupoProducao = grupoProducaoMap[formData.tipo] ?? null;
      const comGrupo = !!grupoProducao;

      // `grupo_producao` nasce na migration 20261221130000 e ainda nao esta no
      // types.ts gerado; o cast entrega o objeto como o PostgREST aceita.
      const montarInsert = (incluirGrupo: boolean) => supabase
        .from('solicitacoes')
        .insert({
          numero,
          titulo: sanitizedTitulo,
          descricao: sanitizedDescricao || null,
          tipo: tipoMap[formData.tipo] || 'material',
          prioridade: prioridadeMap[formData.prioridade] || 'media',
          quantidade: formData.quantidade,
          valor_estimado: formData.valorEstimado > 0 ? formData.valorEstimado : null,
          centro_custo: formData.centroCusto || null,
          cost_center_id: formData.costCenterId || null,
          data_necessidade: formData.prazoEntrega || null,
          solicitante_id: user.id,
          aprovador_id: formData.vendedor || null,
          departamento: formData.empresa,
          categoria_id: formData.categoriaId || null,
          organization_id: organizationId,
          tenant_id: organizationId,
          pim_product_id: formData.pimProductId || null,
          pim_variant_id: formData.pimVariantId || null,
          ...(incluirGrupo && grupoProducao ? { grupo_producao: grupoProducao } : {}),
        } as never)
        .select('id, numero')
        .single();

      let { data, error } = await montarInsert(comGrupo);

      // A migration do grupo de producao vai pela PR; o front pelo deploy
      // automatico. Se ela ainda nao chegou, a solicitacao nasce sem o grupo
      // (como antes) em vez de o usuario perder o preenchimento do formulario.
      if (
        comGrupo && error &&
        (error.code === '42703' || error.code === 'PGRST204') &&
        /grupo_producao/.test(error.message ?? '')
      ) {
        const retry = await montarInsert(false);
        data = retry.data;
        error = retry.error;
      }

      if (error) throw error;

      // Anexo que nao sobe nao pode passar em silencio: antes o erro ia so para o
      // log e o toast de sucesso falava como se os arquivos tivessem sido salvos.
      const anexosDaSolicitacao = formData.anexos ?? [];
      const falhasDeAnexo: string[] = [];
      let semTenantDeUpload = false;
      if (anexosDaSolicitacao.length > 0 && data?.id) {
        const storageTenantId = (await getStorageTenantId(user.id, tenantId).catch(() => null)) ?? '';
        semTenantDeUpload = !storageTenantId;
        if (semTenantDeUpload) {
          falhasDeAnexo.push(...anexosDaSolicitacao.map((file) => file.name));
        }
        for (const file of semTenantDeUpload ? [] : anexosDaSolicitacao) {
          // Path convention enforced by storage RLS: {tenantId}/{userId}/...
          const filePath = privateStoragePath(storageTenantId, user.id, 'solicitacoes', data.id, `${Date.now()}-${file.name}`);
          const { error: uploadError } = await supabase.storage
            .from('documentos')
            .upload(filePath, file);
          if (uploadError) {
            logger.error('File upload error', { error: uploadError });
            falhasDeAnexo.push(file.name);
          }
        }
      } else if (anexosDaSolicitacao.length > 0) {
        // Sem id da solicitacao nao existe caminho no storage: todos ficam para tras.
        falhasDeAnexo.push(...anexosDaSolicitacao.map((file) => file.name));
      }

      toast.success(`Solicitação ${data?.numero ?? numero} criada com sucesso!`, {
        description: `${sanitizedTitulo} - ${formData.quantidade} un. | ${formatCurrency(formData.valorEstimado)}`,
      });

      if (falhasDeAnexo.length > 0) {
        const aviso = resumoAnexosNaoEnviados(falhasDeAnexo, anexosDaSolicitacao.length, semTenantDeUpload);
        toast.warning(aviso.titulo, { description: aviso.descricao, duration: 12000 });
      }
      
      localStorage.removeItem(RASCUNHO_KEY);
      setTemRascunho(false);
      setFormData(initialFormData);
      setStep(1);
      setBudgetCheck(null);
      setOpen(false);
      onSuccess?.();

    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Erro desconhecido';
      toast.error('Erro ao criar solicitação: ' + msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const { compressAndReplace, isCompressing } = useImageCompression({
    maxWidth: 1920,
    maxHeight: 1080,
    quality: 0.8,
    convertToWebP: true,
  });

  const handleFileUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const processedFiles = await compressAndReplace(files);
    updateField('anexos', [...(formData.anexos || []), ...processedFiles]);
    e.target.value = '';
  }, [compressAndReplace, formData.anexos, updateField]);

  const removeFile = (index: number) => {
    updateField('anexos', (formData.anexos || []).filter((_, i) => i !== index));
  };

  const handleOpenChange = (newOpen: boolean) => {
    // Rascunho preenchido some ao fechar por engano (Esc, clique fora, X) e nao
    // volta para a tela: o auto-save guarda no localStorage, mas o formulario
    // reaberto parte do `initialFormData`. Perguntar antes e' a unica forma de
    // o comprador nao perder os campos.
    if (!newOpen && temRascunho && !window.confirm(RASCUNHO_MSG)) return;
    setOpen(newOpen);
    if (!newOpen) {
      setFormData(initialFormData);
      setStep(1);
      setErrors({});
      setBudgetCheck(null);
      setCorrigindo(null);
    }
  };

  // O rascunho ficava preso para sempre: nada na tela apagava
  // `nova_solicitacao_draft`, entao o selo "RASCUNHO" no botao nunca saia.
  const handleDescartarRascunho = () => {
    localStorage.removeItem(RASCUNHO_KEY);
    setTemRascunho(false);
    isInternalUpdate.current = true;
    setFormData(initialFormData);
    setHistory([]);
    setStep(1);
    setErrors({});
    setBudgetCheck(null);
    setTimeout(() => { isInternalUpdate.current = false; }, 100);
    toast.success("Rascunho descartado");
  };

  // Aberto pelo comprador a partir de um pedido sem valor: o modal vira a tela
  // de correcao daquela solicitacao (so o valor, que e' o que falta).
  useEffect(() => {
    if (!solicitacaoParaCorrigir) return;
    setCorrigindo(solicitacaoParaCorrigir);
    setValorCorrecao(
      solicitacaoParaCorrigir.valorEstimado != null
        ? solicitacaoParaCorrigir.valorEstimado.toFixed(2).replace('.', ',')
        : '',
    );
    setOpen(true);
  }, [solicitacaoParaCorrigir]);

  const salvarValorDaCorrecao = async () => {
    if (!corrigindo) return;
    // "1.234,56" -> 1234.56. Remover o ponto antes da virgula virava 1,23456
    // (cerca de mil vezes menos que o valor digitado).
    const valor = Number(valorCorrecao.trim().replace(/\./g, '').replace(',', '.'));
    // A alçada so decide com valor > 0: zero seria aprovar por R$ 0,00.
    if (!Number.isFinite(valor) || valor <= 0) {
      toast.error('Informe um valor maior que zero.');
      return;
    }
    setSalvandoValor(true);
    try {
      // O banco decide a alçada no UPDATE (`b0_recalcular_ao_informar_valor`):
      // abaixo do piso auto-aprova, acima abre o fluxo. A mensagem segue o que
      // realmente ficou gravado, e não o palpite da tela.
      const { error } = await supabase
        .from('solicitacoes')
        .update({ valor_estimado: valor, triagem_motivo: null, triagem_em: null })
        .eq('id', corrigindo.id)
        .select('status')
        .single();
      if (error) throw error;
      // A decisao fica no banco (trigger `b0_recalcular_ao_informar_valor`), mas
      // a alçada por etapa roda no app: sem esta chamada o pedido grande ficava
      // em cotacao sem aprovador. Falhar aqui nao desfaz o valor gravado.
      const { data: gravada } = await supabase
        .from('solicitacoes')
        .select('status, valor_estimado, categoria_id')
        .eq('id', corrigindo.id)
        .single();
      toast.success(
        gravada?.status === 'aprovada'
          ? 'Valor registrado. O pedido foi auto-aprovado por estar abaixo da alçada.'
          : gravada?.status === 'em_cotacao'
            ? 'Valor registrado. O pedido seguiu para cotação com o fluxo de aprovação.'
            : 'Valor registrado. A aprovação foi recalculada pela alçada.',
      );
      handleOpenChange(false);
      onSuccess?.();
    } catch (err) {
      logger.error('NovaSolicitacaoModal: falha ao gravar valor de triagem', { erro: String(err) });
      toast.error(mensagemDeFalhaAoGravarValor(err));
    } finally {
      setSalvandoValor(false);
    }
  };

  if (corrigindo) {
    return (
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent aria-describedby="dialog-desc" className="w-[95vw] max-w-lg p-0 bg-[#0a0a0f] border-white/5 rounded-[2.5rem] overflow-hidden backdrop-blur-3xl shadow-2xl">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500" />
          <DialogHeader className="p-8 pb-4">
            <DialogTitle className="text-xl font-black text-white tracking-tighter uppercase font-mono">
              Informar valor estimado
            </DialogTitle>
          </DialogHeader>
          <div className="px-8 pb-8 space-y-4">
            <p id="dialog-desc" className="text-xs text-zinc-400 leading-relaxed">
              Este pedido chegou sem valor estimado. Sem valor, a compra não pode ser aprovada
              automaticamente nem seguir a alçada — ela fica parada na fila.
            </p>
            <div className="space-y-2">
              <Label htmlFor="valor-triagem" className="text-[10px] font-black uppercase tracking-widest text-zinc-500">
                Valor estimado (R$)
              </Label>
              <input
                id="valor-triagem"
                aria-label="Valor estimado (R$)"
                inputMode="decimal"
                value={valorCorrecao}
                onChange={(e) => setValorCorrecao(e.target.value)}
                placeholder="0,00"
                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white font-mono"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" onClick={() => handleOpenChange(false)} disabled={salvandoValor}>
                Cancelar
              </Button>
              <EliteButton onClick={salvarValorDaCorrecao} disabled={salvandoValor}>
                {salvandoValor ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                Gravar valor
              </EliteButton>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button className="relative" data-tour="solicitacoes-nova">
          <Plus className="w-4 h-4 mr-2" />
          Nova Solicitação
          {temRascunho && (
            <Badge variant="destructive" className="absolute -top-2 -right-2 h-4 px-1 text-[8px] animate-bounce">RASCUNHO</Badge>
          )}
        </Button>
      </DialogTrigger>

      <DialogContent aria-describedby="dialog-desc" className="w-[95vw] max-w-2xl max-h-[85vh] overflow-y-auto p-0 bg-[#0a0a0f] border-white/5 rounded-[2.5rem] overflow-hidden backdrop-blur-3xl shadow-2xl">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-violet-600 via-fuchsia-600 to-sky-600" />
        
        <DialogHeader className="p-8 pb-4">
          <DialogTitle className="flex items-center gap-4 text-2xl font-black text-white tracking-tighter uppercase font-mono">
            <div className="w-12 h-12 bg-violet-500/10 rounded-2xl flex items-center justify-center text-violet-400 border border-violet-500/10 shadow-inner">
              <Package className="w-6 h-6" />
            </div>
            Nova Solicitação de Compra
            {history.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleUndo}
                className="ml-auto mr-4 text-[10px] font-black uppercase text-zinc-500 hover:text-white"
              >
                <Undo2 className="w-3 h-3 mr-1.5" /> Desfazer
              </Button>
            )}
          </DialogTitle>
        </DialogHeader>

        <div className="px-8 pb-8">
          {step === 1 && (
            <div className="mb-8 bg-violet-500/5 border border-violet-500/20 rounded-3xl overflow-hidden animate-in fade-in zoom-in duration-700">
              <div className="bg-violet-500/10 px-6 py-2 border-b border-violet-500/20 flex items-center justify-between">
                <span className="text-[10px] font-black uppercase text-violet-300 tracking-widest flex items-center gap-2">
                  <Sparkles className="w-3.5 h-3.5 text-violet-400" />
                  Preencher pelo texto
                </span>
                <Badge variant="outline" className="text-[8px] border-violet-500/20 text-violet-400 bg-violet-500/5">Autopreenche</Badge>
              </div>
              <div className="p-6">
              <div className="relative">
                <Textarea 
                  value={neuralInput}
                  onChange={(e) => setNeuralInput(e.target.value)}
                  placeholder="Ex: Preciso de 50 camisetas brancas para o RH com entrega até sexta-feira."
                  className="w-full h-24 bg-white/5 border-white/5 rounded-2xl resize-none text-white p-4 focus:border-violet-500 transition-colors"
                />
                <Button 
                  onClick={processNeuralDraft}
                  disabled={isProcessingNeural}
                  className="absolute bottom-2 right-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-[10px] uppercase font-black tracking-widest"
                >
                  {isProcessingNeural ? <Loader2 className="animate-spin w-3 h-3" /> : "Processar"}
                </Button>
              </div>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between mb-8 bg-white/[0.02] p-4 rounded-3xl border border-white/5">
            {STEPS.map((s, i) => {
              const Icon = s.icon;
              return (
                <div key={s.num} className="flex items-center flex-1">
                  <div className="flex items-center gap-1.5">
                    <div className={cn(
                      "w-10 h-10 rounded-xl flex items-center justify-center text-sm font-black transition-all duration-500",
                      step > s.num && "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 shadow-[0_0_15px_rgba(16,185,129,0.2)]",
                      step === s.num && "bg-violet-500 text-white shadow-[0_0_20px_rgba(139,92,246,0.4)] scale-110",
                      step < s.num && "bg-white/5 text-zinc-600 border border-white/5 opacity-50"
                    )}>
                      {step > s.num ? <Check className="w-5 h-5" /> : <Icon className="w-5 h-5" />}
                    </div>
                    <span className={cn(
                      "text-[10px] hidden lg:block font-black uppercase tracking-widest ml-2",
                      step === s.num ? "text-white" : "text-zinc-500"
                    )}>
                      {s.label}
                    </span>
                  </div>
                  {i < STEPS.length - 1 && (
                    <div className={cn(
                      "flex-1 h-[2px] mx-4 transition-all duration-1000",
                      step > s.num ? "bg-gradient-to-r from-emerald-500/50 to-violet-500/50" : "bg-white/5"
                    )} />
                  )}
                </div>
              );
            })}
          </div>

        <Separator className="mb-8 bg-white/5" />

        {step === 1 && (
          <Step1Identification
            formData={formData}
            errors={errors}
            updateField={updateField}
            empresas={empresas}
            pessoas={pessoas}
            pessoasLoading={pessoasLoading}
          />
        )}
        {step === 2 && <Step2Specifications formData={formData} errors={errors} updateField={updateField} />}
        {step === 3 && <Step3Values formData={formData} errors={errors} updateField={updateField}
          budgetCheck={budgetCheck} isCheckingBudget={isCheckingBudget} checkBudget={checkBudget}
          checagemDeSaldoFalhou={checagemDeSaldoFalhou}
          isCompressing={isCompressing} handleFileUpload={handleFileUpload} removeFile={removeFile} />}

        {step === 4 && (
          <SolicitacaoReviewStep formData={formData} budgetCheck={budgetCheck} limiteFastTrack={limiteAlcada?.limite ?? null} />
        )}
        <DialogFooter className="p-8 pt-0 flex gap-4 sm:justify-between items-center bg-white/[0.01]">
          {step > 1 ? (
            <Button 
              type="button" 
              variant="ghost" 
              onClick={handleBack} 
              disabled={isSubmitting}
              className="rounded-xl font-black text-[10px] uppercase tracking-widest text-zinc-500 hover:text-white hover:bg-white/5 h-12 px-6"
            >
              <ArrowLeft className="w-4 h-4 mr-2" /> Voltar
            </Button>
          ) : temRascunho ? (
            <Button
              type="button"
              variant="ghost"
              onClick={handleDescartarRascunho}
              disabled={isSubmitting}
              className="rounded-xl font-black text-[10px] uppercase tracking-widest text-zinc-500 hover:text-destructive hover:bg-destructive/10 h-12 px-6"
            >
              <Trash2 className="w-4 h-4 mr-2" /> Descartar rascunho
            </Button>
          ) : (
            <div />
          )}
          
          {step < 4 ? (
            <EliteButton onClick={handleNext} className="h-12 px-10 rounded-xl bg-violet-600 hover:bg-violet-500 font-black text-[10px] tracking-widest uppercase">
              PRÓXIMO <ArrowRight className="w-4 h-4 ml-2" />
            </EliteButton>
          ) : (
            <EliteButton 
              onClick={handleSubmit} 
              disabled={isSubmitting || isCheckingBudget || checagemDeSaldoFalhou || (budgetCheck !== null && !budgetCheck.available)}
              className="h-12 px-10 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 font-black text-[10px] tracking-widest uppercase border-none shadow-lg shadow-emerald-500/20"
            >
              {isSubmitting ? (
                <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> PROCESSANDO...</>
              ) : (
                <><Check className="w-4 h-4 mr-2" /> FINALIZAR SOLICITAÇÃO</>
              )}
            </EliteButton>
          )}
        </DialogFooter>
      </div>
      </DialogContent>
    </Dialog>
  );
}
