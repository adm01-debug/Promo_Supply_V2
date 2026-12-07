import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from '@/lib/feedbackToast';
import {
  PROJETO_STATUS, PROJETO_STATUS_LABEL, SAVING_TIPOS, SAVING_TIPO_LABEL, montarProjeto, montarSaving,
  type ProjetoForm, type SavingForm,
} from '@/lib/sourcingPipeline';
import { useCategoriasAtivas } from '@/hooks/useCategoryStrategies';
import {
  useSalvarProjeto, useSalvarSaving, type SavingRow, type SourcingProjectRow,
} from '@/hooks/useSourcingPipeline';

const SEM_VALOR = '__nenhum__';
const texto = (v: number | null | undefined) => (v === null || v === undefined ? '' : String(v));

const PROJETO_VAZIO: ProjetoForm = {
  title: '', categoryId: '', status: 'backlog', targetSavingPct: '', estimatedSpend: '', description: '',
};
const SAVING_VAZIO: SavingForm = {
  title: '', type: 'negotiated', projectId: '', baselineValue: '', negotiatedValue: '', realizedDate: '',
};

interface ProjetoDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Projeto em edição; `null` = projeto novo. */
  projeto: SourcingProjectRow | null;
}

export function SourcingProjetoDialog({ open, onOpenChange, projeto }: ProjetoDialogProps) {
  const [form, setForm] = useState<ProjetoForm>(PROJETO_VAZIO);
  const categorias = useCategoriasAtivas(open);
  const salvar = useSalvarProjeto();

  useEffect(() => {
    if (!open) return;
    setForm(
      projeto
        ? {
            title: projeto.title,
            categoryId: projeto.category_id ?? '',
            status: projeto.status,
            targetSavingPct: texto(projeto.target_saving_pct),
            estimatedSpend: texto(projeto.estimated_spend),
            description: projeto.description ?? '',
          }
        : PROJETO_VAZIO,
    );
  }, [open, projeto]);

  const set = (campo: keyof ProjetoForm) => (valor: string) => setForm((f) => ({ ...f, [campo]: valor }));

  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    const r = montarProjeto(form);
    if (!r.ok) {
      toast.error(r.erro);
      return;
    }
    salvar.mutate({ id: projeto?.id, payload: r.valor }, { onSuccess: () => onOpenChange(false) });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <form onSubmit={enviar} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{projeto ? 'Editar projeto de sourcing' : 'Novo projeto de sourcing'}</DialogTitle>
            <DialogDescription>Projeto de negociação estratégica de uma categoria.</DialogDescription>
          </DialogHeader>

          <div className="space-y-1.5">
            <Label htmlFor="sp-titulo">Título</Label>
            <Input id="sp-titulo" value={form.title} onChange={(e) => set('title')(e.target.value)} />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="sp-categoria">Categoria</Label>
              <Select
                value={form.categoryId || SEM_VALOR}
                onValueChange={(v) => set('categoryId')(v === SEM_VALOR ? '' : v)}
              >
                <SelectTrigger id="sp-categoria"><SelectValue placeholder="Geral" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={SEM_VALOR}>Geral (sem categoria)</SelectItem>
                  {(categorias.data ?? []).map((c) => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sp-status">Status</Label>
              <Select value={form.status} onValueChange={set('status')}>
                <SelectTrigger id="sp-status"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PROJETO_STATUS.map((s) => <SelectItem key={s} value={s}>{PROJETO_STATUS_LABEL[s]}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sp-meta">Meta de saving (%)</Label>
              <Input
                id="sp-meta" inputMode="decimal" placeholder="Ex.: 12,5"
                value={form.targetSavingPct} onChange={(e) => set('targetSavingPct')(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sp-gasto">Gasto estimado (R$)</Label>
              <Input
                id="sp-gasto" inputMode="decimal" placeholder="Ex.: 150.000,00"
                value={form.estimatedSpend} onChange={(e) => set('estimatedSpend')(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sp-descricao">Descrição (opcional)</Label>
            <Textarea
              id="sp-descricao" rows={3}
              value={form.description} onChange={(e) => set('description')(e.target.value)}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={salvar.isPending}>{salvar.isPending ? 'Salvando...' : 'Salvar'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface SavingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Saving em edição; `null` = registro novo. */
  saving: SavingRow | null;
  projetos: readonly SourcingProjectRow[];
}

export function SavingDialog({ open, onOpenChange, saving, projetos }: SavingDialogProps) {
  const [form, setForm] = useState<SavingForm>(SAVING_VAZIO);
  const salvar = useSalvarSaving();

  useEffect(() => {
    if (!open) return;
    setForm(
      saving
        ? {
            title: saving.title,
            type: saving.type,
            projectId: saving.project_id ?? '',
            baselineValue: texto(saving.baseline_value),
            negotiatedValue: texto(saving.negotiated_value),
            realizedDate: saving.realized_date ?? '',
          }
        : SAVING_VAZIO,
    );
  }, [open, saving]);

  const set = (campo: keyof SavingForm) => (valor: string) => setForm((f) => ({ ...f, [campo]: valor }));

  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    const r = montarSaving(form);
    if (!r.ok) {
      toast.error(r.erro);
      return;
    }
    salvar.mutate({ id: saving?.id, payload: r.valor }, { onSuccess: () => onOpenChange(false) });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <form onSubmit={enviar} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{saving ? 'Editar saving' : 'Registrar saving realizado'}</DialogTitle>
            <DialogDescription>
              O saving é a diferença entre o baseline e o valor negociado; a validação é feita pelo Finance.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-1.5">
            <Label htmlFor="sv-titulo">Iniciativa</Label>
            <Input id="sv-titulo" value={form.title} onChange={(e) => set('title')(e.target.value)} />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="sv-tipo">Tipo</Label>
              <Select value={form.type} onValueChange={set('type')}>
                <SelectTrigger id="sv-tipo"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {SAVING_TIPOS.map((t) => <SelectItem key={t} value={t}>{SAVING_TIPO_LABEL[t]}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sv-projeto">Projeto (opcional)</Label>
              <Select
                value={form.projectId || SEM_VALOR}
                onValueChange={(v) => set('projectId')(v === SEM_VALOR ? '' : v)}
              >
                <SelectTrigger id="sv-projeto"><SelectValue placeholder="Sem projeto" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={SEM_VALOR}>Sem projeto</SelectItem>
                  {projetos.map((p) => <SelectItem key={p.id} value={p.id}>{p.title}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sv-baseline">Baseline (R$)</Label>
              <Input
                id="sv-baseline" inputMode="decimal" placeholder="Valor de referência"
                value={form.baselineValue} onChange={(e) => set('baselineValue')(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sv-negociado">Valor negociado (R$)</Label>
              <Input
                id="sv-negociado" inputMode="decimal" placeholder="Valor fechado"
                value={form.negotiatedValue} onChange={(e) => set('negotiatedValue')(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sv-data">Data de realização</Label>
              <Input
                id="sv-data" type="date"
                value={form.realizedDate} onChange={(e) => set('realizedDate')(e.target.value)}
              />
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={salvar.isPending}>{salvar.isPending ? 'Salvando...' : 'Salvar'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
