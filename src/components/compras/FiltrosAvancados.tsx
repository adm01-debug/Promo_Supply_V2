import { useMemo, useState } from "react";
import { 
  Filter, 
  Calendar,
  DollarSign,
  Building2,
  User,
  Tag,
  RotateCcw,
  Sparkles
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  SheetFooter,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import { Slider } from "@/components/ui/slider";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { cn, formatCurrency } from '@/lib/utils';
import { useAuth } from "@/features/auth";
import { montarEmpresas } from "@/features/solicitacoes/pessoasDaEmpresa";

export interface AdvancedFilters {
  dateRange: { from: string; to: string };
  valorMin: number;
  valorMax: number;
  empresas: string[];
  /**
   * Ids de GESTOR/aprovador. A chave guarda o nome antigo porque os filtros ja
   * salvos por usuario usam `vendedores`.
   */
  vendedores: string[];
  /** Vendedor da venda (Champions). Ausente em filtro salvo antes do campo existir. */
  vendedoresDaVenda?: string[];
  fornecedores: string[];
  tipos: string[];
  prioridades: string[];
  status: string[];
}

export const initialFilters: AdvancedFilters = {
  dateRange: { from: '', to: '' },
  valorMin: 0,
  valorMax: 100000,
  empresas: [],
  vendedores: [],
  vendedoresDaVenda: [],
  fornecedores: [],
  tipos: [],
  prioridades: [],
  status: [],
};

const tiposOptions = [
  { value: 'PE_LISO', label: 'P.E. Liso' },
  { value: 'FAB_LISO', label: 'Fab. Liso' },
  { value: 'FAB_PERSONALIZADO', label: 'Fab. Personalizado' },
  { value: 'GRAVACAO_EXTERNA', label: 'Gravação Externa' },
];

const prioridadesOptions = [
  { value: 'baixa', label: 'Baixa', color: 'bg-zinc-600' },
  { value: 'normal', label: 'Normal', color: 'bg-indigo-500' },
  { value: 'alta', label: 'Alta', color: 'bg-amber-500' },
  { value: 'urgente', label: 'Urgente', color: 'bg-rose-500' },
];

const statusOptions = [
  { value: 'AGUARDANDO_COTACAO', label: 'Pendente' },
  { value: 'EM_COTACAO', label: 'Em Cotação' },
  { value: 'FORNECEDOR_SELECIONADO', label: 'Aprovada' },
  { value: 'AGUARDANDO_PAGAMENTO', label: 'Em Andamento' },
  { value: 'ENTREGUE', label: 'Finalizada' },
  { value: 'REJEITADA', label: 'Rejeitada' },
];

interface FiltrosAvancadosProps {
  filters: AdvancedFilters;
  onFiltersChange: (filters: AdvancedFilters) => void;
  onApply: () => void;
  /** Gestores/aprovadores que constam nas solicitacoes carregadas. */
  gestoresDisponiveis?: { id: string; nome: string }[];
  /** Vendedores da venda (Champions) que constam nas solicitacoes carregadas. */
  vendedoresDisponiveis?: { id: string; nome: string }[];
  /** Nomes de fornecedor que constam nas solicitacoes carregadas. */
  fornecedoresDisponiveis?: string[];
}

export function FiltrosAvancados({ filters, onFiltersChange, onApply, gestoresDisponiveis = [], vendedoresDisponiveis = [], fornecedoresDisponiveis = [] }: FiltrosAvancadosProps) {
  const [open, setOpen] = useState(false);
  // E052: o painel guardava `localFilters` so na montagem. Depois de aplicar um
  // filtro, reabrir mostrava o estado antigo e "Limpar" restaurava os filtros da
  // PRIMEIRA abertura -- clicar em Aplicar devolvia os filtros velhos. Agora a
  // abertura copia o que esta aplicado, e a copia e a base de toda edicao.
  const [localFilters, setLocalFilters] = useState<AdvancedFilters>(filters);
  const abrirPainel = (proximo: boolean) => {
    if (proximo) setLocalFilters(filters);
    setOpen(proximo);
  };
  const { availableEmpresas } = useAuth();
  const empresasOptions = useMemo(
    () => montarEmpresas(availableEmpresas).map((e) => e.nome),
    [availableEmpresas],
  );

  const updateFilter = <K extends keyof AdvancedFilters>(key: K, value: AdvancedFilters[K]) => {
    setLocalFilters(prev => ({ ...prev, [key]: value }));
  };

  const toggleArrayValue = (key: keyof AdvancedFilters, value: string) => {
    const current = (localFilters[key] as string[] | undefined) ?? [];
    const newValue = current.includes(value) ? current.filter(v => v !== value) : [...current, value];
    updateFilter(key, newValue as AdvancedFilters[typeof key]);
  };

  const handleApply = () => {
    onFiltersChange(localFilters);
    onApply();
    setOpen(false);
  };

  const handleReset = () => {
    setLocalFilters(initialFilters);
  };

  const activeFiltersCount = [
    localFilters.dateRange.from || localFilters.dateRange.to ? 1 : 0,
    localFilters.valorMin > 0 || localFilters.valorMax < 100000 ? 1 : 0,
    localFilters.empresas.length,
    localFilters.vendedores.length,
    localFilters.vendedoresDaVenda?.length ?? 0,
    localFilters.fornecedores.length,
    localFilters.tipos.length,
    localFilters.prioridades.length,
  ].reduce((a, b) => a + b, 0);

  return (
    <Sheet open={open} onOpenChange={abrirPainel}>
      <SheetTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          title="Filtros Avançados"
          aria-label="Filtros Avançados"
          className="h-12 w-12 rounded-xl bg-white/[0.03] border-white/5 hover:border-violet-500/40 relative shadow-lg"
        >
          <span className="relative inline-flex">
            <Filter className="w-5 h-5 text-violet-400" />
            {activeFiltersCount > 0 && (
              <Badge
                className="absolute -top-2 -right-2 h-5 w-5 p-0 text-[10px] flex items-center justify-center bg-violet-500 border-none rounded-full"
              >
                {activeFiltersCount}
              </Badge>
            )}
          </span>
        </Button>
      </SheetTrigger>
      
      <SheetContent className="w-[400px] sm:w-[540px] bg-[#0a0a0f]/95 border-white/10 backdrop-blur-3xl">
        <SheetHeader className="pb-6 border-b border-white/5">
          <SheetTitle className="flex items-center gap-3 text-white font-black uppercase tracking-tight">
            <div className="p-2 rounded-lg bg-violet-500/10 text-violet-400">
              <Sparkles className="w-5 h-5" />
            </div>
            Advanced Filtering
          </SheetTitle>
        </SheetHeader>

        <div className="py-6 space-y-4 overflow-y-auto max-h-[calc(100vh-200px)]">
          <Accordion type="multiple" defaultValue={['periodo', 'valor']} className="w-full space-y-4">
            <AccordionItem value="periodo" className="border-white/5">
              <AccordionTrigger className="hover:no-underline py-4 hover:bg-white/[0.02] px-4 rounded-xl">
                <div className="flex items-center gap-3 text-white font-black uppercase tracking-widest text-xs">
                  <Calendar className="w-4 h-4 text-violet-400" />
                  Timeframe
                  {(localFilters.dateRange.from || localFilters.dateRange.to) && (
                    <Badge className="bg-violet-500/10 text-violet-400 border-none rounded-full px-2 text-[9px] uppercase tracking-widest">Active</Badge>
                  )}
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-4">
                <div className="grid grid-cols-2 gap-4 pt-2">
                  <div className="space-y-2">
                    <Label htmlFor="campo-filtrosavancados-start-date" className="text-[9px] font-black uppercase text-zinc-600">Start Date</Label>
                    <Input id="campo-filtrosavancados-start-date"
                      type="date"
                      value={localFilters.dateRange.from}
                      onChange={(e) => updateFilter('dateRange', { ...localFilters.dateRange, from: e.target.value })}
                      className="bg-white/5 border-white/10 rounded-xl h-10 text-zinc-300"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="campo-filtrosavancados-end-date" className="text-[9px] font-black uppercase text-zinc-600">End Date</Label>
                    <Input id="campo-filtrosavancados-end-date"
                      type="date"
                      value={localFilters.dateRange.to}
                      onChange={(e) => updateFilter('dateRange', { ...localFilters.dateRange, to: e.target.value })}
                      className="bg-white/5 border-white/10 rounded-xl h-10 text-zinc-300"
                    />
                  </div>
                </div>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value="valor" className="border-white/5">
              <AccordionTrigger className="hover:no-underline py-4 hover:bg-white/[0.02] px-4 rounded-xl">
                <div className="flex items-center gap-3 text-white font-black uppercase tracking-widest text-xs">
                  <DollarSign className="w-4 h-4 text-violet-400" />
                  Value Range
                  {(localFilters.valorMin > 0 || localFilters.valorMax < 100000) && (
                    <Badge className="bg-violet-500/10 text-violet-400 border-none rounded-full px-2 text-[9px] uppercase tracking-widest">Active</Badge>
                  )}
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-4">
                <div className="pt-2 space-y-6">
                  <div className="flex justify-between text-[10px] font-black uppercase tracking-widest text-zinc-500">
                    <span>{formatCurrency(localFilters.valorMin)}</span>
                    <span>{formatCurrency(localFilters.valorMax)}</span>
                  </div>
                  <Slider
                    min={0}
                    max={100000}
                    step={1000}
                    value={[localFilters.valorMin, localFilters.valorMax]}
                    onValueChange={([min, max]) => {
                      updateFilter('valorMin', min);
                      updateFilter('valorMax', max);
                    }}
                    className="py-4"
                  />
                </div>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value="empresas" className="border-white/5">
              <AccordionTrigger className="hover:no-underline py-4 hover:bg-white/[0.02] px-4 rounded-xl">
                <div className="flex items-center gap-3 text-white font-black uppercase tracking-widest text-xs">
                  <Building2 className="w-4 h-4 text-violet-400" />
                  Entities
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-4">
                <div className="pt-2 space-y-2">
                  {empresasOptions.map(empresa => (
                    <div key={empresa} className="flex items-center gap-3">
                      <Checkbox
                        id={`empresa-${empresa}`}
                        checked={localFilters.empresas.includes(empresa)}
                        onCheckedChange={() => toggleArrayValue('empresas', empresa)}
                      />
                      <Label htmlFor={`empresa-${empresa}`} className="text-xs font-medium text-zinc-300 cursor-pointer">{empresa}</Label>
                    </div>
                  ))}
                </div>
              </AccordionContent>
            </AccordionItem>

            {/* E052 (B3-452): o contrato ja tinha vendedor e fornecedor, mas
                nenhum dos dois existia na interface -- o filtro nunca podia ser
                usado. As opcoes saem das solicitacoes carregadas. */}
            <AccordionItem value="gestores" className="border-white/5">
              <AccordionTrigger className="hover:no-underline py-4 hover:bg-white/[0.02] px-4 rounded-xl">
                <div className="flex items-center gap-3 text-white font-black uppercase tracking-widest text-xs">
                  <User className="w-4 h-4 text-violet-400" />
                  Gestor/Aprovador
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-4">
                <div className="pt-2 space-y-2 max-h-48 overflow-y-auto">
                  {gestoresDisponiveis.length === 0 && (
                    <p className="text-[11px] text-zinc-500">Nenhum gestor nas solicitações carregadas.</p>
                  )}
                  {gestoresDisponiveis.map(gestor => (
                    <div key={gestor.id} className="flex items-center gap-3">
                      <Checkbox
                        id={`gestor-${gestor.id}`}
                        checked={localFilters.vendedores.includes(gestor.id)}
                        onCheckedChange={() => toggleArrayValue('vendedores', gestor.id)}
                      />
                      <Label htmlFor={`gestor-${gestor.id}`} className="text-xs font-medium text-zinc-300 cursor-pointer">{gestor.nome}</Label>
                    </div>
                  ))}
                </div>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value="vendedores" className="border-white/5">
              <AccordionTrigger className="hover:no-underline py-4 hover:bg-white/[0.02] px-4 rounded-xl">
                <div className="flex items-center gap-3 text-white font-black uppercase tracking-widest text-xs">
                  <User className="w-4 h-4 text-violet-400" />
                  Vendedor
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-4">
                <div className="pt-2 space-y-2 max-h-48 overflow-y-auto">
                  {vendedoresDisponiveis.length === 0 && (
                    <p className="text-[11px] text-zinc-500">Nenhum vendedor nas solicitações carregadas.</p>
                  )}
                  {vendedoresDisponiveis.map(vendedor => (
                    <div key={vendedor.id} className="flex items-center gap-3">
                      <Checkbox
                        id={`vendedor-${vendedor.id}`}
                        checked={(localFilters.vendedoresDaVenda ?? []).includes(vendedor.id)}
                        onCheckedChange={() => toggleArrayValue('vendedoresDaVenda', vendedor.id)}
                      />
                      <Label htmlFor={`vendedor-${vendedor.id}`} className="text-xs font-medium text-zinc-300 cursor-pointer">{vendedor.nome}</Label>
                    </div>
                  ))}
                </div>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value="fornecedores" className="border-white/5">
              <AccordionTrigger className="hover:no-underline py-4 hover:bg-white/[0.02] px-4 rounded-xl">
                <div className="flex items-center gap-3 text-white font-black uppercase tracking-widest text-xs">
                  <Building2 className="w-4 h-4 text-violet-400" />
                  Fornecedor
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-4">
                <div className="pt-2 space-y-2 max-h-48 overflow-y-auto">
                  {fornecedoresDisponiveis.length === 0 && (
                    <p className="text-[11px] text-zinc-500">Nenhuma cotação com fornecedor nas solicitações carregadas.</p>
                  )}
                  {fornecedoresDisponiveis.map(fornecedor => (
                    <div key={fornecedor} className="flex items-center gap-3">
                      <Checkbox
                        id={`fornecedor-${fornecedor}`}
                        checked={localFilters.fornecedores.includes(fornecedor)}
                        onCheckedChange={() => toggleArrayValue('fornecedores', fornecedor)}
                      />
                      <Label htmlFor={`fornecedor-${fornecedor}`} className="text-xs font-medium text-zinc-300 cursor-pointer">{fornecedor}</Label>
                    </div>
                  ))}
                </div>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value="prioridades" className="border-white/5">
              <AccordionTrigger className="hover:no-underline py-4 hover:bg-white/[0.02] px-4 rounded-xl">
                <div className="flex items-center gap-3 text-white font-black uppercase tracking-widest text-xs">
                  <Tag className="w-4 h-4 text-violet-400" />
                  Priorities
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-4">
                <div className="pt-2 space-y-2">
                  {prioridadesOptions.map(prioridade => (
                    <div key={prioridade.value} className="flex items-center gap-3">
                      <Checkbox
                        id={`prioridade-${prioridade.value}`}
                        checked={localFilters.prioridades.includes(prioridade.value)}
                        onCheckedChange={() => toggleArrayValue('prioridades', prioridade.value)}
                      />
                      <Label htmlFor={`prioridade-${prioridade.value}`} className="text-xs font-medium text-zinc-300 cursor-pointer flex items-center gap-2">
                        <span className={cn("w-2 h-2 rounded-full", prioridade.color)} />
                        {prioridade.label}
                      </Label>
                    </div>
                  ))}
                </div>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>

        <SheetFooter className="border-t border-white/5 pt-6 gap-3">
          <Button variant="ghost" onClick={handleReset} className="h-12 rounded-xl font-black uppercase tracking-widest text-[10px] text-zinc-500 hover:text-white hover:bg-white/5">
            <RotateCcw className="w-4 h-4 mr-2" />
            Reset
          </Button>
          <Button onClick={handleApply} className="h-12 rounded-xl font-black uppercase tracking-widest text-[10px] bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 border-none shadow-lg shadow-violet-500/20 px-8">
            Apply Filters
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

