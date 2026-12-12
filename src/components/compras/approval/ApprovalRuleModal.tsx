import { type Dispatch, type SetStateAction } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus, Trash2, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { type ApprovalRule } from "@/hooks/useApprovalWorkflow";
import { useSolicitacoes } from "@/features/solicitacoes";
import { montarPessoas } from "@/features/solicitacoes/pessoasDaEmpresa";
import { useProdutos } from "@/hooks/useProdutos";
import { supabase } from "@/integrations/supabase/client";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingRule: Partial<ApprovalRule> | null;
  setEditingRule: Dispatch<SetStateAction<Partial<ApprovalRule> | null>>;
  onSave: () => void;
  loading: boolean;
  requerUnanimidade?: boolean;
  onToggleUnanimidade?: (val: boolean) => void;
}

export const ApprovalRuleModal = ({ open, onOpenChange, editingRule, setEditingRule, onSave, loading, requerUnanimidade, onToggleUnanimidade }: Props) => {
  const { costCenters } = useSolicitacoes();
  const { categorias } = useProdutos();
  // O valor gravado e `profiles.user_id`: a RLS de `approval_steps` compara
  // `auth.uid() = aprovador_id` e a de `approval_delegations` compara
  // `auth.uid() = delegante_id`, e `useApprovalWorkflow` monta
  // `aprovador_id: aprovador.user_id` a partir deste JSON.
  const { data: pessoas = [] } = useQuery({
    queryKey: ["aprovadores-disponiveis"],
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("user_id, full_name, display_name, email")
        .order("full_name", { ascending: true })
        .limit(200);
      if (error) throw error;
      return montarPessoas(data ?? []);
    },
  });
  const addApprover = () => {
    if (!editingRule) return;
    const current = editingRule.aprovadores || [];
    setEditingRule({ ...editingRule, aprovadores: [...current, { user_id: '', ordem: current.length + 1 }] });
  };

  const updateApprover = (index: number, userId: string) => {
    if (!editingRule) return;
    const aprovadores = [...(editingRule.aprovadores || [])];
    aprovadores[index] = { ...aprovadores[index], user_id: userId };
    setEditingRule({ ...editingRule, aprovadores });
  };

  const removeApprover = (index: number) => {
    if (!editingRule) return;
    setEditingRule({ ...editingRule, aprovadores: (editingRule.aprovadores || []).filter((_, i) => i !== index) });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent aria-describedby="dialog-desc" className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-primary" />
            {editingRule?.id ? "Editar Regra" : "Nova Regra de Aprovação"}
          </DialogTitle>
          <DialogDescription id="dialog-desc">Configure os critérios de aprovação por valor e categoria</DialogDescription>
        </DialogHeader>

        {editingRule && (
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2 col-span-2">
                <Label htmlFor="campo-approvalrulemodal-nome-da-regra">Nome da Regra *</Label>
                <Input id="campo-approvalrulemodal-nome-da-regra" value={editingRule.nome || ''} onChange={(e) => setEditingRule({ ...editingRule, nome: e.target.value })} placeholder="Ex: Aprovação Gerencial" />
              </div>
              <div className="space-y-2 col-span-2">
                <Label htmlFor="campo-approvalrulemodal-descricao">Descrição</Label>
                <Textarea id="campo-approvalrulemodal-descricao" value={editingRule.descricao || ''} onChange={(e) => setEditingRule({ ...editingRule, descricao: e.target.value })} placeholder="Descreva quando esta regra se aplica..." rows={2} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="campo-approvalrulemodal-valor-minimo-r">Valor Mínimo (R$)</Label>
                <Input id="campo-approvalrulemodal-valor-minimo-r" type="number" value={editingRule.valor_min || 0} onChange={(e) => setEditingRule({ ...editingRule, valor_min: Number(e.target.value) })} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="campo-approvalrulemodal-valor-maximo-r">Valor Máximo (R$)</Label>
                <Input id="campo-approvalrulemodal-valor-maximo-r" type="number" value={editingRule.valor_max === 999999999 ? '' : editingRule.valor_max || ''} onChange={(e) => setEditingRule({ ...editingRule, valor_max: Number(e.target.value) || 999999999 })} placeholder="Sem limite" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="campo-approvalrulemodal-categoria-opcional">Categoria (opcional)</Label>
                <Select value={editingRule.categoria_id || 'all'} onValueChange={(v) => setEditingRule({ ...editingRule, categoria_id: v === 'all' ? undefined : v })}>
                  <SelectTrigger id="campo-approvalrulemodal-categoria-opcional"><SelectValue placeholder="Todas as categorias" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todas as categorias</SelectItem>
                    {categorias.map(cat => <SelectItem key={cat.id} value={cat.id}>{cat.nome}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="campo-approvalrulemodal-centro-de-custo-opcional">Centro de Custo (opcional)</Label>
                <Select value={editingRule.cost_center_id || 'all'} onValueChange={(v) => setEditingRule({ ...editingRule, cost_center_id: v === 'all' ? undefined : v })}>
                  <SelectTrigger id="campo-approvalrulemodal-centro-de-custo-opcional"><SelectValue placeholder="Qualquer Centro de Custo" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Qualquer Centro de Custo</SelectItem>
                    {costCenters.map(cc => <SelectItem key={cc.id} value={cc.id}>{cc.name} ({cc.code})</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="campo-approvalrulemodal-tempo-limite-horas">Tempo Limite (horas)</Label>
                <Input id="campo-approvalrulemodal-tempo-limite-horas" type="number" value={editingRule.tempo_limite_horas || 24} onChange={(e) => setEditingRule({ ...editingRule, tempo_limite_horas: Number(e.target.value) })} />
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span>Aprovadores *</span>
                <Button type="button" size="sm" variant="outline" onClick={addApprover}><Plus className="w-3 h-3 mr-1" />Adicionar</Button>
              </div>
              <div className="space-y-2">
                {pessoas.length === 0 && (
                  <p className="text-xs text-muted-foreground">Nenhum usuário visível para o seu perfil.</p>
                )}
                {editingRule.aprovadores?.map((aprovador, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <Badge variant="secondary" className="w-6 h-6 flex items-center justify-center p-0">{index + 1}</Badge>
                    <Select value={aprovador.user_id} onValueChange={(v) => updateApprover(index, v)}>
                      <SelectTrigger className="flex-1"><SelectValue placeholder="Selecione o aprovador" /></SelectTrigger>
                      <SelectContent>
                        {pessoas.map(user => <SelectItem key={user.id} value={user.id}>{user.nome}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => removeApprover(index)}>
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="campo-approvalrulemodal-escalacao-automatica">Escalação Automática</Label>
                  <p className="text-xs text-muted-foreground">Escalar para outro aprovador se o prazo expirar</p>
                </div>
                <Switch id="campo-approvalrulemodal-escalacao-automatica" checked={editingRule.escalacao_automatica || false} onCheckedChange={(checked) => setEditingRule({ ...editingRule, escalacao_automatica: checked })} />
              </div>
              {editingRule.escalacao_automatica && (
                <div className="space-y-2">
                  <Label htmlFor="campo-approvalrulemodal-escalar-para">Escalar para</Label>
                  <Select value={editingRule.escalacao_para || ''} onValueChange={(v) => setEditingRule({ ...editingRule, escalacao_para: v })}>
                    <SelectTrigger id="campo-approvalrulemodal-escalar-para"><SelectValue placeholder="Selecione o aprovador de escalação" /></SelectTrigger>
                    <SelectContent>
                      {pessoas.map(user => <SelectItem key={user.id} value={user.id}>{user.nome}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>

            <div className="space-y-3 pt-2 border-t">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="campo-approvalrulemodal-requer-unanimidade">Requer Unanimidade</Label>
                  <p className="text-xs text-muted-foreground">Todos os aprovadores devem aprovar para seguir</p>
                </div>
                <Switch id="campo-approvalrulemodal-requer-unanimidade" checked={requerUnanimidade || false} onCheckedChange={onToggleUnanimidade} />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t">
              <div className="space-y-0.5">
                <Label htmlFor="campo-approvalrulemodal-regra-ativa">Regra Ativa</Label>
                <p className="text-xs text-muted-foreground">Regras inativas não serão aplicadas</p>
              </div>
              <Switch id="campo-approvalrulemodal-regra-ativa" checked={editingRule.ativo ?? true} onCheckedChange={(checked) => setEditingRule({ ...editingRule, ativo: checked })} />
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={onSave} disabled={loading}>{editingRule?.id ? "Salvar Alterações" : "Criar Regra"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
