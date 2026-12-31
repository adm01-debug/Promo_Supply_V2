import React, { useCallback, useState, useEffect, useMemo } from "react";
import {
  Package, Building2, User, Calendar, FileText,
  Upload, AlertCircle, Loader2, Check, DollarSign,
  ShieldCheck, X, Search, Plus, Sparkles, TrendingUp
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useProdutos } from "@/hooks/useProdutos";
import { useCatalogoPim, type PimProdutoCatalogo } from "@/hooks/useCatalogoPim";
import {
  usePersonalizacoesDoProduto,
  rotuloPersonalizacao,
} from "@/hooks/usePersonalizacoesDoProduto";
import { useSolicitacoes } from "@/features/solicitacoes";
import { useAuth } from "@/features/auth";
import { useLimiteAlcada } from "@/hooks/useLimiteAlcada";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn, formatCurrency } from "@/lib/utils";
import { parseLocalDate, isPastDay } from "@/lib/dateUtils";
import { formatBytes } from "@/lib/imageCompression";

import { type SolicitacaoFormData as NovaSolicitacaoData } from "@/schemas/solicitacao.schema";
import type { EmpresaOpcao, PessoaDaEmpresa } from "@/features/solicitacoes/pessoasDaEmpresa";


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

const prioridadeConfig = {
  baixa: { label: 'Baixa', color: 'bg-muted-foreground' },
  normal: { label: 'Normal', color: 'bg-info' },
  alta: { label: 'Alta', color: 'bg-warning' },
  urgente: { label: 'Urgente', color: 'bg-destructive' },
};

const tipoConfig = {
  PE_LISO: { label: 'Pronta Entrega Liso', description: 'Produto em estoque, sem personalização' },
  FAB_LISO: { label: 'Fabricação Liso', description: 'Fabricação sob demanda, sem personalização' },
  FAB_PERSONALIZADO: { label: 'Fabricação Personalizado', description: 'Fabricação com arte personalizada' },
  GRAVACAO_EXTERNA: { label: 'Gravação Externa', description: 'Gravação feita por gravadora parceira (DD-44)' },
};

interface StepProps {
  formData: NovaSolicitacaoData;
  errors: Partial<Record<keyof NovaSolicitacaoData, string>>;
  updateField: <K extends keyof NovaSolicitacaoData>(field: K, value: NovaSolicitacaoData[K]) => void;
}

interface Step1Props extends StepProps {
  empresas: EmpresaOpcao[];
  pessoas: PessoaDaEmpresa[];
  pessoasLoading?: boolean;
}

export function Step1Identification({ formData, errors, updateField, empresas, pessoas, pessoasLoading }: Step1Props) {
  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-500 px-8">
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <div className="space-y-3">
          <Label htmlFor="empresa" className="text-[10px] font-black uppercase text-zinc-500 tracking-widest flex items-center gap-2">
            <Building2 className="w-3.5 h-3.5 text-violet-400" />
            Entidade Solicitante *
          </Label>
          <div className="relative">
            <Select
              value={formData.empresa}
              onValueChange={(v) => {
                updateField('empresa', v);
                // O gestor pertence a empresa: trocar a empresa invalida a escolha.
                updateField('vendedor', '');
              }}
            >
              <SelectTrigger
                id="empresa"
                aria-invalid={!!errors.empresa}
                aria-describedby={errors.empresa ? "empresa-erro" : undefined}
                className={cn("bg-white/5 border-white/10 h-12 rounded-xl text-white font-bold transition-all hover:bg-white/[0.08]", errors.empresa && "border-rose-500/50")}>
                <SelectValue placeholder="Selecione a empresa" />
              </SelectTrigger>
              <SelectContent className="bg-[#0a0a0f] border-white/10 rounded-2xl backdrop-blur-3xl">
                {empresas.length === 0 ? (
                  <div className="px-3 py-2 text-[10px] font-bold uppercase tracking-tight text-zinc-500">
                    Nenhuma empresa vinculada ao seu usuário
                  </div>
                ) : empresas.map(e => (
                  <SelectItem key={e.id} value={e.nome} className="text-xs font-bold py-3">
                    <div className="flex items-center justify-between w-full gap-8">
                      <span>{e.nome}</span>
                      {e.cnpj && <Badge variant="outline" className="text-[8px] border-white/10 text-zinc-400">{e.cnpj}</Badge>}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {errors.empresa && <p id="empresa-erro" role="alert" className="text-[10px] text-rose-400 font-black uppercase tracking-tighter flex items-center gap-1.5"><AlertCircle className="w-3 h-3" />{errors.empresa}</p>}
        </div>
        <div className="space-y-3">
          <Label htmlFor="vendedor" className="text-[10px] font-black uppercase text-zinc-500 tracking-widest flex items-center gap-2">
            <User className="w-3.5 h-3.5 text-violet-400" />
            Gestor Responsável *
          </Label>
          <Select value={formData.vendedor} onValueChange={(v) => updateField('vendedor', v)} disabled={!formData.empresa}>
            <SelectTrigger
              id="vendedor"
              aria-invalid={!!errors.vendedor}
              aria-describedby={errors.vendedor ? "vendedor-erro" : undefined}
              className={cn("bg-white/5 border-white/10 h-12 rounded-xl text-white font-bold transition-all hover:bg-white/[0.08]", errors.vendedor && "border-rose-500/50")}>
              <SelectValue placeholder="Selecione o gestor" />
            </SelectTrigger>
            <SelectContent className="bg-[#0a0a0f] border-white/10 rounded-2xl backdrop-blur-3xl">
              {pessoas.length === 0 ? (
                <div className="px-3 py-2 text-[10px] font-bold uppercase tracking-tight text-zinc-500">
                  {!formData.empresa
                    ? 'Selecione a empresa primeiro'
                    : pessoasLoading ? 'Carregando pessoas da empresa...' : 'Nenhum gestor cadastrado nesta empresa'}
                </div>
              ) : pessoas.map(p => (
                <SelectItem key={p.id} value={p.id} className="text-xs font-bold py-3">{p.nome}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errors.vendedor && <p id="vendedor-erro" role="alert" className="text-[10px] text-rose-400 font-black uppercase tracking-tighter flex items-center gap-1.5"><AlertCircle className="w-3 h-3" />{errors.vendedor}</p>}
        </div>
      </div>
      <div className="space-y-4">
        <span id="prioridade-label" className="text-[10px] font-black uppercase text-zinc-500 tracking-widest block">Nível de Prioridade</span>
        <div role="group" aria-labelledby="prioridade-label" className="grid grid-cols-2 gap-3 sm:flex sm:gap-3">
          {Object.entries(prioridadeConfig).map(([key, config]) => (
            <button key={key} type="button"
              className={cn("py-3 px-4 sm:flex-1 rounded-xl border-2 transition-all text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-2",
                formData.prioridade === key 
                  ? "border-violet-500 bg-violet-500/10 text-white shadow-[0_0_15px_rgba(139,92,246,0.2)]" 
                  : "border-white/5 bg-white/[0.02] text-zinc-500 hover:border-white/10 hover:bg-white/5")}
              onClick={() => updateField('prioridade', key as NovaSolicitacaoData['prioridade'])}>
              <div className={cn("w-1.5 h-1.5 rounded-full shadow-[0_0_8px_currentColor]", config.color)} />
              {config.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function Step2Specifications({ formData, errors, updateField }: StepProps) {
  const { categorias } = useProdutos();
  const { buscarProdutos } = useCatalogoPim();
  const [open, setOpen] = useState(false);
  const [produtosPim, setProdutosPim] = useState<PimProdutoCatalogo[]>([]);
  // Produto escolhido no catalogo: descobre as personalizacoes que o PIM
  // publica para ele. Texto livre nao tem produto, entao nao ha o que listar.
  const [produtoSelecionado, setProdutoSelecionado] = useState<PimProdutoCatalogo | null>(null);
  const { personalizacoes, isLoading: carregandoPersonalizacoes } =
    usePersonalizacoesDoProduto(produtoSelecionado?.pim_product_id ?? null);

  useEffect(() => {
    let vivo = true;
    buscarProdutos({ limit: 100 }).then((lista) => {
      if (vivo) setProdutosPim(lista);
    });
    return () => {
      vivo = false;
    };
  }, [buscarProdutos]);

  const predictedDelivery = useMemo(() => {
    if (!formData.prazoEntrega) return null;
    // `prazoEntrega` vem do <input type="date"> no formato AAAA-MM-DD, sem hora:
    // `new Date()` ancorava em UTC (meia-noite do dia anterior em Sao Paulo) e o
    // prazo de hoje ja aparecia como risco de atraso.
    const date = parseLocalDate(formData.prazoEntrega);
    if (!date) return null;
    const hoje = new Date();
    const diffDays = isPastDay(date, hoje)
      ? -1
      : Math.round((date.getTime() - new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate()).getTime()) / 86_400_000);
    
    if (diffDays < 3) return { label: 'Risco de Atraso', color: 'text-rose-400', bg: 'bg-rose-500/10', border: 'border-rose-500/20' };
    if (diffDays < 7) return { label: 'Prazo Otimizado', color: 'text-warning', bg: 'bg-warning/10', border: 'border-warning/20' };
    return { label: 'Prazo Seguro (Histórico)', color: 'text-emerald-400', bg: 'bg-emerald-500/10', border: 'border-emerald-500/20' };
  }, [formData.prazoEntrega]);

  const onProductSelect = (p: PimProdutoCatalogo) => {
    updateField('produto', p.name);
    updateField('pimProductId', p.pim_product_id);
    updateField('pimVariantId', p.pim_variant_id ?? null);
    setProdutoSelecionado(p);
    if (p.sale_price != null) {
      updateField('valorEstimado', p.sale_price);
    }
    setOpen(false);
  };

  // Edicao manual do nome depois de escolher no catalogo quebra o vinculo: o
  // texto livre digitado pode nao ser mais o produto do PIM que foi selecionado.
  const onProdutoManualChange = (value: string) => {
    updateField('produto', value);
    if (produtoSelecionado) {
      updateField('pimProductId', '');
      updateField('pimVariantId', null);
      setProdutoSelecionado(null);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-500 px-8">
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <div className="space-y-3">
          <Label htmlFor="categoria" className="text-[10px] font-black uppercase text-zinc-500 tracking-widest flex items-center gap-2">
            <FileText className="w-3.5 h-3.5 text-violet-400" />
            Categoria Inteligente *
          </Label>
          <Select value={formData.categoriaId} onValueChange={(v) => updateField('categoriaId', v)}>
            <SelectTrigger
              id="categoria"
              aria-invalid={!!errors.categoriaId}
              aria-describedby={errors.categoriaId ? "categoriaId-erro" : undefined}
              className={cn("bg-white/5 border-white/10 h-12 rounded-xl text-white font-bold transition-all hover:bg-white/[0.08]", errors.categoriaId && "border-rose-500/50")}>
              <SelectValue placeholder="Selecione a categoria" />
            </SelectTrigger>
            <SelectContent className="bg-[#0a0a0f] border-white/10 rounded-2xl backdrop-blur-3xl">
              {categorias.map(c => <SelectItem key={c.id} value={c.id} className="text-xs font-bold py-3">{c.nome}</SelectItem>)}
            </SelectContent>
          </Select>
          {errors.categoriaId && <p id="categoriaId-erro" role="alert" className="text-[10px] text-rose-400 font-black uppercase tracking-tighter flex items-center gap-1.5"><AlertCircle className="w-3 h-3" />{errors.categoriaId}</p>}
        </div>
        <div className="space-y-3">
          <Label htmlFor="produto" className="text-[10px] font-black uppercase text-zinc-500 tracking-widest flex items-center gap-2">
            <Package className="w-3.5 h-3.5 text-violet-400" />
            Item ou Serviço <Sparkles className="w-3 h-3 text-violet-300 animate-pulse" />
          </Label>
          
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                id="produto"
                role="combobox"
                aria-expanded={open}
                aria-invalid={!!errors.produto}
                aria-describedby={errors.produto ? "produto-erro" : undefined}
                className={cn("w-full justify-between h-12 rounded-xl bg-white/5 border-white/10 text-white font-bold hover:bg-white/[0.08]", !formData.produto && "text-zinc-500", errors.produto && "border-rose-500/50")}
              >
                {formData.produto || "Selecionar ou digitar..."}
                <Search className="ml-2 h-4 w-4 shrink-0 opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[400px] p-0 bg-[#0a0a0f] border-white/10 rounded-2xl backdrop-blur-3xl shadow-2xl" align="start">
              <Command className="bg-transparent">
                <CommandInput placeholder="Buscar no catálogo..." className="text-white h-12" />
                <CommandList>
                  <CommandEmpty>
                    <p className="text-sm p-4">Nenhum produto encontrado no catálogo.</p>
                    <Button 
                      variant="ghost" 
                      className="w-full justify-start font-normal text-primary"
                      onClick={() => setOpen(false)}
                    >
                      <Plus className="w-4 h-4 mr-2" />
                      Usar termo pesquisado como nome
                    </Button>
                  </CommandEmpty>
                  <CommandGroup heading="Catálogo (Promo Gifts)">
                    {produtosPim.filter(p => !p.is_stockout).map((p) => (
                      <CommandItem
                        key={p.pim_variant_id ?? p.pim_product_id}
                        value={`${p.name} ${p.sku}`}
                        onSelect={() => onProductSelect(p)}
                      >
                        <div className="flex items-center justify-between w-full">
                          <div className="flex items-center">
                            <Check
                              className={cn(
                                "mr-2 h-4 w-4",
                                formData.produto === p.name ? "opacity-100" : "opacity-0"
                              )}
                            />
                            <div className="flex flex-col">
                              <span>{p.name}</span>
                              <span className="text-xs text-muted-foreground">
                                {p.sku}{p.color_name ? ` · ${p.color_name}` : ''}
                                {p.sale_price != null ? ` — Ref: ${formatCurrency(p.sale_price)}` : ''}
                              </span>
                            </div>
                          </div>
                          <Badge variant="outline" className="text-[8px] border-violet-500/20 text-violet-400">
                            {p.supplier_name}
                          </Badge>
                        </div>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>

          <div className="mt-2">
            <Input 
              id="produto-manual" 
              value={formData.produto}
              onChange={(e) => onProdutoManualChange(e.target.value)}
              placeholder="Ou digite manualmente aqui..." 
              className={cn("text-xs h-8", errors.produto && "border-destructive")} 
            />
          </div>

          {errors.produto && <p id="produto-erro" role="alert" className="text-xs text-destructive flex items-center gap-1"><AlertCircle className="w-3 h-3" />{errors.produto}</p>}
        </div>
      </div>
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <div className="space-y-3">
          <Label htmlFor="quantidade" className="text-[10px] font-black uppercase text-zinc-500 tracking-widest">Quantidade Precisa *</Label>
          <Input id="quantidade" aria-invalid={!!errors.quantidade} aria-describedby={errors.quantidade ? "quantidade-erro" : undefined} type="number" min="1" value={formData.quantidade || ''}
            onChange={(e) => updateField('quantidade', parseInt(e.target.value, 10) || 0)}
            placeholder="0" className={cn("bg-white/5 border-white/10 h-12 rounded-xl text-white font-bold", errors.quantidade && "border-rose-500/50")} />
          {errors.quantidade && <p id="quantidade-erro" role="alert" className="text-[10px] text-rose-400 font-black uppercase tracking-tighter flex items-center gap-1.5"><AlertCircle className="w-3 h-3" />{errors.quantidade}</p>}
        </div>
        <div className="space-y-3">
          <Label htmlFor="prazoEntrega" className="text-[10px] font-black uppercase text-zinc-500 tracking-widest flex items-center gap-2">
            <Calendar className="w-3.5 h-3.5 text-violet-400" />
            Limite de Entrega *
          </Label>
          <div className="space-y-2">
            <Input id="prazoEntrega" aria-invalid={!!errors.prazoEntrega} aria-describedby={errors.prazoEntrega ? "prazoEntrega-erro" : undefined} type="date" value={formData.prazoEntrega}
              onChange={(e) => updateField('prazoEntrega', e.target.value)}
              className={cn("bg-white/5 border-white/10 h-12 rounded-xl text-white font-bold", errors.prazoEntrega && "border-rose-500/50")} />
            
            {predictedDelivery && (
              <div className={cn("px-3 py-2 rounded-xl border flex items-center gap-2 animate-in fade-in zoom-in duration-500", predictedDelivery.bg, predictedDelivery.border)}>
                <TrendingUp className={cn("w-3 h-3", predictedDelivery.color)} />
                <span className={cn("text-[8px] font-black uppercase tracking-widest", predictedDelivery.color)}>
                  {predictedDelivery.label}
                </span>
              </div>
            )}
          </div>
          {errors.prazoEntrega && <p id="prazoEntrega-erro" role="alert" className="text-[10px] text-rose-400 font-black uppercase tracking-tighter flex items-center gap-1.5"><AlertCircle className="w-3 h-3" />{errors.prazoEntrega}</p>}
        </div>
      </div>
      {produtoSelecionado && (
        <div className="space-y-3 rounded-2xl border border-white/5 bg-white/[0.02] p-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 text-violet-400" />
            <span className="text-[10px] font-black uppercase text-zinc-500 tracking-widest">
              Personalizações disponíveis
            </span>
            {personalizacoes.length > 0 && (
              <Badge variant="outline" className="text-[8px] border-violet-500/20 text-violet-400">
                {personalizacoes.length} opção{personalizacoes.length > 1 ? 'ões' : ''}
              </Badge>
            )}
          </div>
          {carregandoPersonalizacoes ? (
            <p className="text-[11px] text-muted-foreground flex items-center gap-2">
              <Loader2 className="w-3 h-3 animate-spin" /> Carregando do catálogo…
            </p>
          ) : personalizacoes.length === 0 ? (
            <p className="text-[11px] text-muted-foreground">
              O catálogo não publica personalização para este produto.
            </p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {personalizacoes.map((tec) => (
                <div
                  key={tec.id}
                  className="rounded-xl border border-white/5 bg-white/[0.02] px-3 py-2"
                >
                  <p className="text-xs font-bold text-white">{rotuloPersonalizacao(tec)}</p>
                  <div className="mt-1 space-y-0.5">
                    {tec.faixas.map((f) => (
                      <p
                        key={`${f.qty_min}-${f.qty_max ?? 'inf'}`}
                        className="text-[10px] text-zinc-400 font-bold uppercase tracking-tight flex justify-between gap-2"
                      >
                        <span>{f.qty_max == null ? `${f.qty_min}+ un.` : `${f.qty_min}–${f.qty_max} un.`}</span>
                        <span className="text-violet-300">{formatCurrency(f.unit_cost)}/un.</span>
                      </p>
                    ))}
                  </div>
                  {tec.handling_cost != null && (
                    <p className="text-[9px] text-zinc-600 font-bold uppercase tracking-tight mt-1">
                      Preparo {formatCurrency(tec.handling_cost)}
                      {tec.table_max_area_cm2 != null ? ` · área máx. ${tec.table_max_area_cm2} cm²` : ''}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      <div className="space-y-4">
        <span id="tipo-label" className="text-[10px] font-black uppercase text-zinc-500 tracking-widest block">Metodologia de Suprimento *</span>
        <div role="group" aria-labelledby="tipo-label" className="grid gap-3">
          {Object.entries(tipoConfig).map(([key, config]) => (
            <button key={key} type="button"
              className={cn("p-4 rounded-2xl border-2 text-left transition-all duration-300",
                formData.tipo === key 
                  ? "border-violet-500 bg-violet-500/10 shadow-[0_0_20px_rgba(139,92,246,0.1)]" 
                  : "border-white/5 bg-white/[0.02] hover:border-white/10 hover:bg-white/5")}
              onClick={() => updateField('tipo', key as NovaSolicitacaoData['tipo'])}>
              <p className="font-black text-xs text-white uppercase tracking-widest mb-1">{config.label}</p>
              <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-tight">{config.description}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

interface Step3Props extends StepProps {
  budgetCheck: BudgetCheckResult | null;
  isCheckingBudget: boolean;
  /** Devolve o saldo para quem precisa decidir na hora; `null` = nao deu para checar. */
  checkBudget: () => Promise<BudgetCheckResult | null>;
  /** QA J1-07: a ultima consulta de saldo falhou. Diferente de "nao checado". */
  checagemDeSaldoFalhou: boolean;
  isCompressing: boolean;
  handleFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  removeFile: (index: number) => void;
}

export function Step3Values({ formData, errors, updateField, budgetCheck, isCheckingBudget, checkBudget, checagemDeSaldoFalhou, isCompressing, handleFileUpload, removeFile }: Step3Props) {
  const { costCenters, loadingCostCenters } = useSolicitacoes();
  const { organizationId } = useAuth();
  // B3-478: o limite de aprovacao automatica vem do banco (Matriz de Alcada +
  // centro de custo), nao de um R$ 1.000 escrito na tela.
  const { limite: limiteAlcada } = useLimiteAlcada(organizationId, formData.costCenterId || null);
  const limiteFastTrack = limiteAlcada?.limite ?? null;

  return (
    <div className="space-y-4 animate-in fade-in slide-in-from-right-4 duration-300">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
        <div className="space-y-2">
          <Label htmlFor="valorEstimado" className="flex items-center gap-2"><DollarSign className="w-4 h-4" />Valor Estimado (R$) *</Label>
          <Input id="valorEstimado" aria-invalid={!!errors.valorEstimado} aria-describedby={errors.valorEstimado ? "valorEstimado-erro" : undefined} type="number" min="0" step="0.01" value={formData.valorEstimado || ''}
            onChange={(e) => updateField('valorEstimado', parseFloat(e.target.value) || 0)}
            placeholder="0,00" className={cn(errors.valorEstimado && "border-destructive")} />
          {errors.valorEstimado && <p id="valorEstimado-erro" role="alert" className="text-xs text-destructive flex items-center gap-1"><AlertCircle className="w-3 h-3" />{errors.valorEstimado}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="costCenterId">Centro de Custo *</Label>
          <Select 
            value={formData.costCenterId} 
            onValueChange={(v) => {
              updateField('costCenterId', v);
              const cc = costCenters.find(c => c.id === v);
              if (cc) updateField('centroCusto', cc.name);
            }}
          >
            <SelectTrigger
              id="costCenterId"
              aria-invalid={!!errors.costCenterId}
              aria-describedby={errors.costCenterId ? "costCenterId-erro" : undefined}
              className={cn(errors.costCenterId && "border-destructive")}>
              <SelectValue placeholder={loadingCostCenters ? "Carregando..." : "Selecione o centro de custo"} />
            </SelectTrigger>
            <SelectContent>
              {costCenters.map(cc => (
                <SelectItem key={cc.id} value={cc.id}>{cc.name} ({cc.code})</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errors.costCenterId && <p id="costCenterId-erro" role="alert" className="text-xs text-destructive flex items-center gap-1"><AlertCircle className="w-3 h-3" />{errors.costCenterId}</p>}
          
          {formData.costCenterId && formData.valorEstimado > 0 && (
            <div className="space-y-4">
              <Button type="button" variant="outline" size="sm" onClick={() => { void checkBudget(); }} disabled={isCheckingBudget} className="w-full mt-1 border-violet-500/20 hover:bg-violet-500/5">
                {isCheckingBudget ? <><Loader2 className="w-3 h-3 mr-1 animate-spin" /> Verificando...</> : <><ShieldCheck className="w-3 h-3 mr-1" /> Verificar Orçamento</>}
              </Button>

              {checagemDeSaldoFalhou && (
                <p role="alert" className="text-xs text-destructive flex items-start gap-1">
                  <AlertCircle className="w-3 h-3 mt-0.5 shrink-0" />
                  Não foi possível conferir o saldo deste centro de custo. Tente de novo: a solicitação não pode ser enviada sem essa conferência.
                </p>
              )}

              {budgetCheck && (
                <div className="space-y-3 animate-in fade-in slide-in-from-bottom-2 duration-500">
                  <div className="flex justify-between text-[10px] font-black uppercase tracking-widest">
                    <div className="flex items-center gap-1.5 text-zinc-500">
                      <ShieldCheck className={cn("w-3.5 h-3.5", budgetCheck.available ? "text-emerald-400" : "text-rose-400")} />
                      Integridade Orçamentária
                    </div>
                    <span className={cn(
                      "px-2 py-0.5 rounded-full border",
                      budgetCheck.available 
                        ? "text-emerald-400 border-emerald-500/20 bg-emerald-500/5 shadow-[0_0_10px_rgba(16,185,129,0.1)]" 
                        : "text-rose-400 border-rose-500/20 bg-rose-500/5"
                    )}>
                      {budgetCheck.available ? "SEGURO" : "RISCO CRÍTICO"}
                    </span>
                  </div>
                  <div className="h-3 w-full bg-white/5 rounded-full overflow-hidden border border-white/5 p-[1px]">
                    <div 
                      className={cn(
                        "h-full transition-all duration-1000 ease-out rounded-full",
                        budgetCheck.available ? "bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.5)]" : "bg-rose-500 shadow-[0_0_10px_rgba(244,63,94,0.5)]"
                      )}
                      style={{ width: `${Math.min(100, (formData.valorEstimado / (budgetCheck.budget_total || 1)) * 100)}%` }}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="p-2 bg-white/[0.02] rounded-lg border border-white/5">
                      <p className="text-[8px] text-zinc-500 font-black uppercase">Disponível</p>
                      <p className="text-[10px] text-white font-bold">{formatCurrency(budgetCheck.budget_available)}</p>
                    </div>
                    <div className="p-2 bg-white/[0.02] rounded-lg border border-white/5">
                      <p className="text-[8px] text-zinc-500 font-black uppercase">Comprometido</p>
                      <p className="text-[10px] text-white font-bold">{formatCurrency(budgetCheck.budget_committed)}</p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {formData.valorEstimado > 0 && limiteFastTrack !== null && formData.valorEstimado < limiteFastTrack && (
        <div className="bg-blue-500/5 border border-blue-500/20 rounded-2xl p-4 flex items-center gap-3 animate-in slide-in-from-left-2 duration-500">
          <div className="w-8 h-8 rounded-full flex items-center justify-center border border-blue-500/30 bg-blue-500/10 text-blue-400">
            <Check className="w-4 h-4" />
          </div>
          <div>
            <p className="text-[8px] font-black uppercase tracking-widest text-blue-300">Fast Track Habilitado</p>
            <p className="text-[10px] font-bold text-blue-100">Aprovação automática até {formatCurrency(limiteFastTrack)}.</p>
          </div>
        </div>
      )}

      <div className="space-y-2">
        <Label htmlFor="observacoes" className="flex items-center gap-2"><FileText className="w-4 h-4" />Observações</Label>
        <Textarea id="observacoes" value={formData.observacoes} onChange={(e) => updateField('observacoes', e.target.value)} placeholder="Informações adicionais sobre o pedido..." rows={3} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="file-upload" className="flex items-center gap-2">
          <Upload className="w-4 h-4" />Anexos
          {isCompressing && <span className="text-xs text-muted-foreground flex items-center gap-1"><Loader2 className="w-3 h-3 animate-spin" />Comprimindo...</span>}
        </Label>
        <div className={cn("border-2 border-dashed rounded-lg p-4 transition-colors", isCompressing ? "border-primary bg-primary/5" : "border-muted hover:border-primary/50")}>
          <input type="file" multiple accept="image/*,.pdf,.doc,.docx,.xls,.xlsx" onChange={handleFileUpload} className="sr-only" id="file-upload" aria-label="Anexar arquivos" disabled={isCompressing} />
          <label htmlFor="file-upload" className={cn("flex flex-col items-center justify-center cursor-pointer", isCompressing && "pointer-events-none opacity-50")}>
            {isCompressing ? <Loader2 className="w-8 h-8 text-primary mb-2 animate-spin" /> : <Upload className="w-8 h-8 text-muted-foreground mb-2" />}
            <span className="text-sm text-muted-foreground">{isCompressing ? "Comprimindo imagens..." : "Clique para anexar arquivos"}</span>
            <span className="text-xs text-muted-foreground mt-1">Imagens são comprimidas automaticamente em WebP</span>
          </label>
        </div>
        {formData.anexos.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-2">
            {formData.anexos.map((file, index) => (
              <Badge key={`${file.name}-${file.size}-${file.lastModified}`} variant="secondary" className="gap-1 pr-1">
                <span className="max-w-[120px] truncate">{file.name}</span>
                <span className="text-[10px] text-muted-foreground">{formatBytes(file.size)}</span>
                {file.type === 'image/webp' && <Check className="w-3 h-3 text-emerald-500" />}
                <button onClick={() => removeFile(index)} className="ml-1 hover:text-destructive"><X className="w-3 h-3" /></button>
              </Badge>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
