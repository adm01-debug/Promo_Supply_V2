import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { toast } from '@/lib/feedbackToast';
import {
  IMPACT_LABEL, KRALJIC_QUADRANTS, QUADRANT_LABEL, RISK_LABEL, RISK_LEVELS, SPEND_IMPACTS, montarEstrategia,
  type EstrategiaForm,
} from '@/lib/kraljic';
import {
  useCategoriasAtivas, useExcluirEstrategia, useSalvarEstrategia, type CategoryStrategyRow,
} from '@/hooks/useCategoryStrategies';

const VAZIO: EstrategiaForm = { categoriaId: '', quadrant: '', spendImpact: '', riskLevel: '', descricao: '' };

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Estratégia em edição; `null` = cadastro novo. */
  estrategia: CategoryStrategyRow | null;
  /** Categorias que já têm estratégia (não aparecem no cadastro novo). */
  categoriasComEstrategia: ReadonlySet<string>;
}

export function CategoryStrategyDialog({ open, onOpenChange, estrategia, categoriasComEstrategia }: Props) {
  const [form, setForm] = useState<EstrategiaForm>(VAZIO);
  const [confirmarExclusao, setConfirmarExclusao] = useState(false);
  const categorias = useCategoriasAtivas(open);
  const salvar = useSalvarEstrategia();
  const excluir = useExcluirEstrategia();

  useEffect(() => {
    if (!open) return;
    setForm(
      estrategia
        ? {
            categoriaId: estrategia.categoria_id ?? '',
            quadrant: estrategia.kraljic_quadrant ?? '',
            spendImpact: estrategia.spend_impact ?? '',
            riskLevel: estrategia.risk_level ?? '',
            descricao: estrategia.strategy_description ?? '',
          }
        : VAZIO,
    );
  }, [open, estrategia]);

  const opcoes = (categorias.data ?? []).filter(
    (c) => c.id === estrategia?.categoria_id || !categoriasComEstrategia.has(c.id),
  );
  const set = (campo: keyof EstrategiaForm) => (valor: string) => setForm((f) => ({ ...f, [campo]: valor }));

  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    const r = montarEstrategia(form);
    if (!r.ok) {
      toast.error(r.erro);
      return;
    }
    salvar.mutate({ id: estrategia?.id, payload: r.valor }, { onSuccess: () => onOpenChange(false) });
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-lg">
          <form onSubmit={enviar} className="space-y-4">
            <DialogHeader>
              <DialogTitle>{estrategia ? 'Editar estratégia da categoria' : 'Nova estratégia de categoria'}</DialogTitle>
              <DialogDescription>
                Posiciona a categoria na Matriz de Kraljic por impacto financeiro e risco de fornecimento.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-1.5">
              <Label htmlFor="ks-categoria">Categoria</Label>
              <Select value={form.categoriaId} onValueChange={set('categoriaId')} disabled={!!estrategia}>
                <SelectTrigger id="ks-categoria">
                  <SelectValue placeholder={categorias.isLoading ? 'Carregando...' : 'Escolha a categoria'} />
                </SelectTrigger>
                <SelectContent>
                  {opcoes.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {!estrategia && !categorias.isLoading && opcoes.length === 0 && (
                <p className="text-xs text-muted-foreground">Todas as categorias ativas já estão na matriz.</p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="ks-quadrante">Quadrante</Label>
                <Select value={form.quadrant} onValueChange={set('quadrant')}>
                  <SelectTrigger id="ks-quadrante"><SelectValue placeholder="Quadrante" /></SelectTrigger>
                  <SelectContent>
                    {KRALJIC_QUADRANTS.map((q) => <SelectItem key={q} value={q}>{QUADRANT_LABEL[q]}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ks-impacto">Impacto financeiro</Label>
                <Select value={form.spendImpact} onValueChange={set('spendImpact')}>
                  <SelectTrigger id="ks-impacto"><SelectValue placeholder="Impacto" /></SelectTrigger>
                  <SelectContent>
                    {SPEND_IMPACTS.map((i) => <SelectItem key={i} value={i}>{IMPACT_LABEL[i]}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ks-risco">Risco de fornecimento</Label>
                <Select value={form.riskLevel} onValueChange={set('riskLevel')}>
                  <SelectTrigger id="ks-risco"><SelectValue placeholder="Risco" /></SelectTrigger>
                  <SelectContent>
                    {RISK_LEVELS.map((r) => <SelectItem key={r} value={r}>{RISK_LABEL[r]}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ks-descricao">Estratégia (opcional)</Label>
              <Textarea
                id="ks-descricao"
                value={form.descricao}
                onChange={(e) => set('descricao')(e.target.value)}
                placeholder="Ex.: consolidar volume em 2 fornecedores e renegociar prazo"
                rows={3}
              />
            </div>

            <DialogFooter className="gap-2 sm:justify-between">
              {estrategia ? (
                <Button type="button" variant="destructive" onClick={() => setConfirmarExclusao(true)}>
                  Remover da matriz
                </Button>
              ) : <span />}
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
                <Button type="submit" disabled={salvar.isPending}>
                  {salvar.isPending ? 'Salvando...' : 'Salvar'}
                </Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmarExclusao} onOpenChange={setConfirmarExclusao}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover da matriz de Kraljic?</AlertDialogTitle>
            <AlertDialogDescription>
              A estratégia desta categoria será apagada. A categoria em si não é alterada.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!estrategia) return;
                excluir.mutate(estrategia.id, {
                  onSuccess: () => {
                    setConfirmarExclusao(false);
                    onOpenChange(false);
                  },
                });
              }}
            >
              Remover
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
