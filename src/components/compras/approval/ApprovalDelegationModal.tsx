import { type Dispatch, type SetStateAction } from "react";
import { useQuery } from "@tanstack/react-query";
import { Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { type ApprovalDelegation } from "@/hooks/useApprovalWorkflow";
import { montarPessoas } from "@/features/solicitacoes/pessoasDaEmpresa";
import { supabase } from "@/integrations/supabase/client";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingDelegation: Partial<ApprovalDelegation> | null;
  setEditingDelegation: Dispatch<SetStateAction<Partial<ApprovalDelegation> | null>>;
  onSave: () => void;
  loading: boolean;
}

export const ApprovalDelegationModal = ({ open, onOpenChange, editingDelegation, setEditingDelegation, onSave, loading }: Props) => {
  // `delegante_id`/`delegado_id` sao uuid e a RLS compara `auth.uid()` com eles,
  // entao a pessoa escolhida tem que ser `profiles.user_id`; sem `user_id` nao
  // existe delegacao possivel.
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

  // A tabela tem CHECK `data_fim > data_inicio`; gravar fora de ordem devolve
  // erro cru do banco.
  const dataInicio = typeof editingDelegation?.data_inicio === "string" ? editingDelegation.data_inicio.split("T")[0] : "";
  const dataFim = typeof editingDelegation?.data_fim === "string" ? editingDelegation.data_fim.split("T")[0] : "";
  const datasInvalidas = Boolean(dataInicio && dataFim && dataFim <= dataInicio);

  return (
  <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent aria-describedby="dialog-desc" className="sm:max-w-lg">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <Users className="w-5 h-5 text-primary" />
          {editingDelegation?.id ? "Editar Delegação" : "Nova Delegação"}
        </DialogTitle>
        <DialogDescription id="dialog-desc">Configure uma delegação temporária de aprovação</DialogDescription>
      </DialogHeader>

      {editingDelegation && (
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="campo-approvaldelegationmodal-delegante-quem-delega">Delegante (Quem delega) *</Label>
            <Select value={editingDelegation.delegante_id || ''} onValueChange={(v) => setEditingDelegation({ ...editingDelegation, delegante_id: v, delegado_id: editingDelegation.delegado_id === v ? '' : editingDelegation.delegado_id })}>
              <SelectTrigger id="campo-approvaldelegationmodal-delegante-quem-delega"><SelectValue placeholder="Selecione quem está delegando" /></SelectTrigger>
              <SelectContent>
                {pessoas.map(user => <SelectItem key={user.id} value={user.id}>{user.nome}</SelectItem>)}
              </SelectContent>
            </Select>
            {pessoas.length === 0 && <p className="text-xs text-muted-foreground">Nenhum usuário visível para o seu perfil.</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="campo-approvaldelegationmodal-delegado-quem-recebe">Delegado (Quem recebe) *</Label>
            <Select value={editingDelegation.delegado_id || ''} onValueChange={(v) => setEditingDelegation({ ...editingDelegation, delegado_id: v })}>
              <SelectTrigger id="campo-approvaldelegationmodal-delegado-quem-recebe"><SelectValue placeholder="Selecione quem irá aprovar" /></SelectTrigger>
              <SelectContent>
                {pessoas.filter(u => u.id !== editingDelegation.delegante_id).map(user => <SelectItem key={user.id} value={user.id}>{user.nome}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="campo-approvaldelegationmodal-data-inicio">Data Início *</Label>
              <Input id="campo-approvaldelegationmodal-data-inicio" type="date" value={dataInicio} onChange={(e) => setEditingDelegation({ ...editingDelegation, data_inicio: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="campo-approvaldelegationmodal-data-fim">Data Fim *</Label>
              <Input id="campo-approvaldelegationmodal-data-fim" type="date" value={dataFim} onChange={(e) => setEditingDelegation({ ...editingDelegation, data_fim: e.target.value })} />
            </div>
          </div>
          {datasInvalidas && (
            <p className="text-xs text-destructive">A data final precisa ser depois da data inicial.</p>
          )}
          <div className="space-y-2">
            <Label htmlFor="campo-approvaldelegationmodal-valor-maximo-opcional">Valor Máximo (opcional)</Label>
            <Input id="campo-approvaldelegationmodal-valor-maximo-opcional" type="number" value={editingDelegation.valor_maximo || ''} onChange={(e) => setEditingDelegation({ ...editingDelegation, valor_maximo: Number(e.target.value) || undefined })} placeholder="Sem limite" />
            <p className="text-xs text-muted-foreground">Limite o valor máximo que o delegado pode aprovar</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="campo-approvaldelegationmodal-motivo">Motivo</Label>
            <Textarea id="campo-approvaldelegationmodal-motivo" value={editingDelegation.motivo || ''} onChange={(e) => setEditingDelegation({ ...editingDelegation, motivo: e.target.value })} placeholder="Ex: Férias, viagem a trabalho..." rows={2} />
          </div>
          <div className="flex items-center justify-between pt-2 border-t">
            <div className="space-y-0.5">
              <Label htmlFor="campo-approvaldelegationmodal-delegacao-ativa">Delegação Ativa</Label>
              <p className="text-xs text-muted-foreground">Delegações inativas não serão consideradas</p>
            </div>
            <Switch id="campo-approvaldelegationmodal-delegacao-ativa" checked={editingDelegation.ativo ?? true} onCheckedChange={(checked) => setEditingDelegation({ ...editingDelegation, ativo: checked })} />
          </div>
        </div>
      )}

      <DialogFooter>
        <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
        <Button onClick={onSave} disabled={loading || datasInvalidas}>{editingDelegation?.id ? "Salvar Alterações" : "Criar Delegação"}</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
  );
};
