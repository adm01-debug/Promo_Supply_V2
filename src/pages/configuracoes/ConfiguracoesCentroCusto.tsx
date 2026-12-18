import React, { useMemo, useState } from 'react';
import { PageTransition } from '@/features/layout/transitions';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useSolicitacoes, type CostCenter } from '@/features/solicitacoes';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/features/auth';
import { resolverTenantId } from '@/lib/tenant';
import { toast } from '@/lib/feedbackToast';
import { logger } from '@/lib/logger';
import { formatCurrency } from '@/lib/utils';
import {
  mensagemCodigoCentroCustoJaCadastrado,
  mensagemDuplicidadeCentroCusto,
  mensagemExclusaoCentroCusto,
} from '@/lib/unicidadeCadastro';
import { ExtratoCentroCustoDialog } from './ExtratoCentroCustoDialog';
import { 
  Building2, Plus, Edit2, Trash2, Search, CheckCircle2, XCircle, Loader2, History
} from 'lucide-react';
import { useQueryClient, useQuery } from '@tanstack/react-query';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

// `parent_id` é uuid; "Nenhum" precisa de um sentinela que nunca vá para o banco.
// Sem isso o form gravava a string "none" e o Postgres rejeitava com 22P02.
const NON_PARENT = "__none__";

/** Resposta de `check_budget_availability` que esta tela consome. */
export type SaldoDoCentroCusto = {
  has_budget?: boolean | null;
  budget_total?: number | string | null;
  budget_available?: number | string | null;
};

/**
 * `cost_centers.committed_amount/used_amount` sao colunas mortas: o unico
 * gatilho que as alimenta dispara em `budget_transactions`, tabela que nunca
 * recebeu uma linha. Lidas direto, mostravam 100% do teto como disponivel.
 * A fonte certa e `check_budget_availability`, a MESMA funcao que trava a
 * solicitacao (linha anual de `department_budgets`, teto mensal quando existe,
 * fallback para o cadastro quando nao ha orcamento do periodo).
 */
export const saldoExibidoDoCentroCusto = (
  saldo: SaldoDoCentroCusto | undefined,
  tetoCadastrado: number | null | undefined,
) => {
  const teto = Number(tetoCadastrado ?? 0);
  if (!saldo) return { apurado: false, temOrcamento: false, teto, disponivel: null as number | null };
  const temOrcamento = saldo.has_budget !== false && Number(saldo.budget_total ?? 0) > 0;
  return {
    apurado: true,
    temOrcamento,
    teto: temOrcamento ? Number(saldo.budget_total ?? 0) : teto,
    disponivel: temOrcamento ? Number(saldo.budget_available ?? 0) : null,
  };
};

const ConfiguracoesCentroCusto = () => {
  const { costCenters, loadingCostCenters } = useSolicitacoes();
  const { tenantId, organizationId } = useAuth();
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingCC, setEditingCC] = useState<CostCenter | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [extratoCC, setExtratoCC] = useState<CostCenter | null>(null);
  const [form, setForm] = useState({ 
    name: '', 
    code: '', 
    is_active: true,
    manager_id: '',
    department: '',
    parent_id: '',
    total_budget: '',
    approval_threshold: ''
  });

  const { data: profiles = [] } = useQuery({
    queryKey: ['profiles-list'],
    queryFn: async () => {
      const { data, error } = await supabase.from('profiles').select('id, full_name').order('full_name');
      if (error) throw error;
      return data;
    }
  });

  const idsDosCentros = useMemo(
    () => costCenters.map(cc => cc.id).sort(),
    [costCenters],
  );
  const { data: saldos } = useQuery({
    queryKey: ['centros-custo-saldo', idsDosCentros],
    enabled: idsDosCentros.length > 0,
    queryFn: async () => {
      const pares = await Promise.all(
        idsDosCentros.map(async (id) => {
          const { data, error } = await supabase.rpc('check_budget_availability', {
            p_cost_center_id: id,
            p_valor: 0,
          });
          if (error) throw error;
          return [id, data as unknown as SaldoDoCentroCusto] as const;
        }),
      );
      return new Map(pares);
    },
  });

  const filteredCCs = costCenters.filter(cc => 
    cc.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    (cc.code || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleOpenDialog = (cc?: CostCenter) => {
    if (cc) {
      setEditingCC(cc);
      setForm({ 
        name: cc.name, 
        code: cc.code || '', 
        is_active: !!cc.is_active,
        manager_id: cc.manager_id || '',
        department: cc.department || '',
        parent_id: cc.parent_id || '',
        total_budget: cc.total_budget?.toString() || '',
        approval_threshold: cc.approval_threshold?.toString() || ''
      });
    } else {
      setEditingCC(null);
      setForm({ 
        name: '', 
        code: '', 
        is_active: true,
        manager_id: '',
        department: '',
        parent_id: '',
        total_budget: '',
        approval_threshold: ''
      });
    }
    setIsDialogOpen(true);
  };

  const handleSave = async () => {
    if (!form.name || !form.code) {
      toast.error('Preencha nome e código');
      return;
    }

    // cost_centers.code e unico POR EMPRESA (uq_cost_centers_tenant_code,
    // (tenant_id, code)), mas a RLS e por grupo: sem filtrar a empresa, o codigo de
    // outra empresa do grupo bloquearia o cadastro sem motivo. Na edicao vale o
    // tenant do proprio registro; sem tenant conhecido nao ha como filtrar, e o 23505
    // do catch cobre o duplicado real. Nao usar resolverTenantId aqui: ele lanca sem
    // empresa e quebraria a edicao.
    const codigo = form.code.trim();
    const tenantDaChecagem = editingCC?.tenant_id ?? tenantId ?? organizationId;
    setIsSaving(true);
    try {
      let consulta = supabase
        .from('cost_centers')
        .select('id, name')
        .eq('code', codigo);
      if (tenantDaChecagem) consulta = consulta.eq('tenant_id', tenantDaChecagem);
      const { data: codigoExistente, error: erroChecagem } = await consulta.maybeSingle();
      if (erroChecagem) {
        logger.warn('Nao foi possivel checar codigo de centro de custo duplicado', { error: erroChecagem });
      } else if (codigoExistente && codigoExistente.id !== editingCC?.id) {
        toast.error(mensagemCodigoCentroCustoJaCadastrado(codigo, codigoExistente.name));
        return;
      }

      const payload = {
        name: form.name,
        code: codigo,
        is_active: form.is_active,
        manager_id: form.manager_id || null,
        department: form.department || null,
        parent_id: form.parent_id || null,
        total_budget: form.total_budget ? parseFloat(form.total_budget) : 0,
        approval_threshold: form.approval_threshold ? parseFloat(form.approval_threshold) : 0
      };

      if (editingCC) {
        const { error } = await supabase
          .from('cost_centers')
          .update(payload)
          .eq('id', editingCC.id);
        if (error) throw error;
        toast.success('Centro de custo atualizado');
      } else {
        const { error } = await supabase
          .from('cost_centers')
          .insert({ ...payload, tenant_id: resolverTenantId(tenantId, organizationId) });
        if (error) throw error;
        toast.success('Centro de custo criado');
      }
      queryClient.invalidateQueries({ queryKey: ['cost-centers'] });
      setIsDialogOpen(false);
    } catch (error: unknown) {
          toast.error(mensagemDuplicidadeCentroCusto(error, codigo) ?? 'Erro ao salvar: ' + (error as Error).message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Deseja realmente excluir este centro de custo? Os lançamentos do extrato de orçamento dele também serão apagados. Se ele já foi usado, prefira desativar.')) return;
    try {
      const { error } = await supabase.from('cost_centers').delete().eq('id', id);
      if (error) throw error;
      toast.success('Centro de custo excluído');
      queryClient.invalidateQueries({ queryKey: ['cost-centers'] });
    } catch (error: unknown) {
      toast.error(mensagemExclusaoCentroCusto(error) ?? 'Erro ao excluir: ' + (error as Error).message);
    }
  };

  return (
    
      <PageTransition className="space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
              <Building2 className="w-6 h-6 text-primary" />
              Centros de Custo
            </h1>
            <p className="text-sm text-muted-foreground">Gerencie as unidades de custo da organização</p>
          </div>
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button onClick={() => handleOpenDialog()}><Plus className="w-4 h-4 mr-2" />Novo Centro de Custo</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{editingCC ? 'Editar Centro de Custo' : 'Novo Centro de Custo'}</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="campo-configuracoescentrocusto-nome">Nome</Label>
                  <Input id="campo-configuracoescentrocusto-nome" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="Ex: Marketing" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="campo-configuracoescentrocusto-codigo">Código</Label>
                    <Input id="campo-configuracoescentrocusto-codigo" value={form.code} onChange={e => setForm(p => ({ ...p, code: e.target.value }))} placeholder="Ex: CC-001" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="campo-configuracoescentrocusto-departamento">Departamento</Label>
                    <Input id="campo-configuracoescentrocusto-departamento" value={form.department} onChange={e => setForm(p => ({ ...p, department: e.target.value }))} placeholder="Ex: Financeiro" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="campo-configuracoescentrocusto-orcamento-total-r">Orçamento Total (R$)</Label>
                    <Input id="campo-configuracoescentrocusto-orcamento-total-r" type="number" value={form.total_budget} onChange={e => setForm(p => ({ ...p, total_budget: e.target.value }))} placeholder="0.00" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="campo-configuracoescentrocusto-alcada-de-aprovacao-r">Alçada de Aprovação (R$)</Label>
                    <Input id="campo-configuracoescentrocusto-alcada-de-aprovacao-r" type="number" value={form.approval_threshold} onChange={e => setForm(p => ({ ...p, approval_threshold: e.target.value }))} placeholder="0.00" />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="campo-configuracoescentrocusto-gestor-responsavel">Gestor Responsável</Label>
                  <Select value={form.manager_id} onValueChange={v => setForm(p => ({ ...p, manager_id: v }))}>
                    <SelectTrigger id="campo-configuracoescentrocusto-gestor-responsavel">
                      <SelectValue placeholder="Selecione um gestor" />
                    </SelectTrigger>
                    <SelectContent>
                      {profiles.map(profile => (
                        <SelectItem key={profile.id} value={profile.id}>
                          {profile.full_name || 'Sem nome'}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="campo-configuracoescentrocusto-centro-de-custo-pai-opcional">Centro de Custo Pai (Opcional)</Label>
                  <Select
                    value={form.parent_id}
                    onValueChange={v => setForm(p => ({ ...p, parent_id: v === NON_PARENT ? '' : v }))}
                  >
                    <SelectTrigger id="campo-configuracoescentrocusto-centro-de-custo-pai-opcional">
                      <SelectValue placeholder="Nenhum" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NON_PARENT}>Nenhum</SelectItem>
                      {costCenters.filter(cc => cc.id !== editingCC?.id).map(cc => (
                        <SelectItem key={cc.id} value={cc.id}>
                          {cc.code} - {cc.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center gap-2">
                  <Switch checked={form.is_active} onCheckedChange={v => setForm(p => ({ ...p, is_active: v }))} />
                  <span>Ativo</span>
                </div>
                <Button className="w-full" onClick={handleSave} disabled={isSaving}>
                  {isSaving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                  {editingCC ? 'Salvar Alterações' : 'Criar Centro de Custo'}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        <Card className="p-4">
          <div className="relative mb-6">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input 
              className="pl-9" 
              placeholder="Buscar por nome ou código..." 
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
            />
          </div>

          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Código</TableHead>
                  <TableHead>Nome</TableHead>
                  <TableHead>Orçamento</TableHead>
                  <TableHead>Disponível</TableHead>
                  <TableHead>Gestor</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loadingCostCenters ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center py-8">
                      <Loader2 className="w-6 h-6 animate-spin mx-auto text-primary" />
                    </TableCell>
                  </TableRow>
                ) : filteredCCs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center py-8 text-muted-foreground">
                      Nenhum centro de custo encontrado
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredCCs.map((cc) => (
                    <TableRow key={cc.id}>
                      <TableCell className="font-medium">{cc.code}</TableCell>
                      <TableCell>
                        <div>
                          <div className="font-medium">{cc.name}</div>
                          <div className="text-[10px] text-muted-foreground uppercase">{cc.department || '-'}</div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">
                          {formatCurrency(saldoExibidoDoCentroCusto(saldos?.get(cc.id), cc.total_budget).teto)}
                        </div>
                      </TableCell>
                      <TableCell>
                        {(() => {
                          const s = saldoExibidoDoCentroCusto(saldos?.get(cc.id), cc.total_budget);
                          if (!s.apurado) {
                            return <div className="text-sm text-muted-foreground">Apurando...</div>;
                          }
                          if (!s.temOrcamento) {
                            return (
                              <div className="text-sm text-muted-foreground" title="Centro de custo sem orcamento cadastrado para o periodo">
                                Sem orcamento
                              </div>
                            );
                          }
                          return (
                            <div className={`text-sm font-bold ${(s.disponivel ?? 0) < 0 ? 'text-destructive' : 'text-emerald-600'}`}>
                              {formatCurrency(s.disponivel ?? 0)}
                            </div>
                          );
                        })()}
                      </TableCell>
                      <TableCell>{cc.manager?.full_name || '-'}</TableCell>
                      <TableCell>
                        {cc.is_active ? (
                          <div className="flex items-center gap-1 text-emerald-500 text-xs font-medium">
                            <CheckCircle2 className="w-3 h-3" /> Ativo
                          </div>
                        ) : (
                          <div className="flex items-center gap-1 text-muted-foreground text-xs font-medium">
                            <XCircle className="w-3 h-3" /> Inativo
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button variant="ghost" size="icon" aria-label="Extrato do orçamento" title="Extrato do orçamento" onClick={() => setExtratoCC(cc)}>
                            <History className="w-4 h-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => handleOpenDialog(cc)}>
                            <Edit2 className="w-4 h-4" />
                          </Button>
                          <Button variant="ghost" size="icon" className="text-destructive" onClick={() => handleDelete(cc.id)}>
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </Card>
        <ExtratoCentroCustoDialog centro={extratoCC} onClose={() => setExtratoCC(null)} />
      </PageTransition>

  );
};

export default ConfiguracoesCentroCusto;
