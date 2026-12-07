import { useEffect, useState } from "react";
import { CheckCircle2, Loader2, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { useAuth } from "@/features/auth";
import { toast } from "@/lib/feedbackToast";
import { logger } from "@/lib/logger";
import { formatCurrency, formatDate } from "@/lib/utils";
import { getStorageTenantId } from "@/lib/storageFiles";
import type { ContractPenalty } from "@/types/contract";
import {
  PENALTY_STATUS_LABEL,
  aplicarMultaAoPagamento,
  criarMultaManual,
  dispensarOuContestarMulta,
  editarMulta,
  excluirMulta,
  listarPagamentosAbertos,
  multaEmAberto,
  multaExcluivel,
  type PagamentoAberto,
} from "./contractPenaltyActions";

type Acao =
  | { kind: "manual" }
  | { kind: "edit" | "apply" | "waived" | "contested" | "delete"; penalty: ContractPenalty };

interface ContractPenaltiesTabProps {
  contractId: string;
  supplierId: string;
  penalties: ContractPenalty[];
  /** Total das multas que valem (as dispensadas ficam de fora). */
  totalPenalties: number;
  /** admin/coordenador/financeiro: os papéis que a RLS de contract_penalties deixa gravar. */
  canManage: boolean;
  onChanged: () => void;
}

const TITULO: Record<Acao["kind"], string> = {
  manual: "Lançar multa manual",
  edit: "Editar multa",
  apply: "Aplicar multa ao pagamento",
  waived: "Dispensar multa",
  contested: "Contestar multa",
  delete: "Excluir multa",
};

export function ContractPenaltiesTab({
  contractId, supplierId, penalties, totalPenalties, canManage, onChanged,
}: ContractPenaltiesTabProps) {
  const { user, tenantId } = useAuth();
  const [acao, setAcao] = useState<Acao | null>(null);
  const [descricao, setDescricao] = useState("");
  const [valor, setValor] = useState("");
  const [motivo, setMotivo] = useState("");
  const [pagamentoId, setPagamentoId] = useState("");
  const [pagamentos, setPagamentos] = useState<PagamentoAberto[]>([]);
  const [carregandoPagamentos, setCarregandoPagamentos] = useState(false);
  const [erroPagamentos, setErroPagamentos] = useState(false);
  const [salvando, setSalvando] = useState(false);

  const abrir = (nova: Acao) => {
    setDescricao(nova.kind === "edit" ? nova.penalty.description : "");
    setValor(nova.kind === "edit" ? String(nova.penalty.penalty_value) : "");
    setMotivo("");
    setPagamentoId("");
    setAcao(nova);
  };

  const penaltyAcao = acao && acao.kind !== "manual" ? acao.penalty : null;
  const aplicando = acao?.kind === "apply";

  useEffect(() => {
    if (!aplicando || !penaltyAcao) return;
    let ativo = true;
    setCarregandoPagamentos(true);
    setErroPagamentos(false);
    setPagamentos([]);
    listarPagamentosAbertos({ pedidoId: penaltyAcao.pedido_id, fornecedorId: supplierId })
      .then((lista) => { if (ativo) setPagamentos(lista); })
      .catch((error: unknown) => {
        logger.error("Error loading payments for penalty", { error });
        if (ativo) setErroPagamentos(true);
      })
      .finally(() => { if (ativo) setCarregandoPagamentos(false); });
    return () => { ativo = false; };
  }, [aplicando, penaltyAcao, supplierId]);

  const valorNumerico = Number(valor.replace(",", "."));
  const valorValido = Number.isFinite(valorNumerico) && valorNumerico > 0;

  const podeConfirmar = (() => {
    if (!acao || salvando) return false;
    switch (acao.kind) {
      case "manual":
      case "edit":
        return descricao.trim().length > 0 && valorValido;
      case "apply":
        return pagamentoId !== "";
      case "waived":
      case "contested":
        return motivo.trim().length > 0;
      case "delete":
        return true;
    }
  })();

  const confirmar = async () => {
    if (!acao) return;
    setSalvando(true);
    try {
      switch (acao.kind) {
        case "manual": {
          const tenant = user ? await getStorageTenantId(user.id, tenantId) : null;
          if (!tenant) {
            toast.error("Organização não identificada. Faça login novamente.");
            return;
          }
          await criarMultaManual({ contractId, tenantId: tenant, description: descricao.trim(), value: valorNumerico });
          toast.success("Multa lançada.");
          break;
        }
        case "edit":
          await editarMulta(acao.penalty.id, { description: descricao.trim(), value: valorNumerico });
          toast.success("Multa atualizada.");
          break;
        case "apply":
          await aplicarMultaAoPagamento(acao.penalty.id, pagamentoId);
          toast.success("Multa vinculada ao pagamento.");
          break;
        case "waived":
        case "contested":
          await dispensarOuContestarMulta(acao.penalty.id, acao.kind, acao.penalty.description, motivo.trim());
          toast.success(acao.kind === "waived" ? "Multa dispensada." : "Multa marcada como contestada.");
          break;
        case "delete":
          await excluirMulta(acao.penalty.id);
          toast.success("Multa excluída.");
          break;
      }
      setAcao(null);
      onChanged();
    } catch (error: unknown) {
      logger.error("Error saving contract penalty", { error });
      toast.error(error instanceof Error ? error.message : "Erro ao salvar a multa");
    } finally {
      setSalvando(false);
    }
  };

  const botaoNovaMulta = canManage && (
    <Button type="button" variant="outline" size="sm" className="gap-2" onClick={() => abrir({ kind: "manual" })}>
      <Plus className="w-4 h-4" />
      Lançar multa manual
    </Button>
  );

  return (
    <div className="space-y-4">
      {penalties.length === 0 ? (
        <div className="text-center py-8">
          <CheckCircle2 className="w-12 h-12 text-success mx-auto mb-3" />
          <p className="font-medium text-success dark:text-success">Nenhuma penalidade aplicada</p>
          <p className="text-sm text-muted-foreground mt-1">O fornecedor está em conformidade com o contrato.</p>
          {canManage && <div className="mt-4">{botaoNovaMulta}</div>}
        </div>
      ) : (
        <>
          <div className="p-4 bg-destructive/10 rounded-lg flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-destructive">Total de Penalidades</p>
              <p className="text-2xl font-bold text-destructive">{formatCurrency(totalPenalties)}</p>
            </div>
            <div className="flex items-center gap-3">
              {botaoNovaMulta}
              <Badge variant="destructive" className="text-lg px-4 py-2">{penalties.length} ocorrência(s)</Badge>
            </div>
          </div>
          <Table aria-label="Tabela de dados">
            <TableHeader>
              <TableRow>
                <TableHead>Tipo</TableHead>
                <TableHead>Descrição</TableHead>
                <TableHead className="text-right">Dias</TableHead>
                <TableHead className="text-right">%</TableHead>
                <TableHead className="text-right">Valor</TableHead>
                <TableHead className="text-center">Status</TableHead>
                {canManage && <TableHead className="text-right">Ações</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {penalties.map((penalty) => (
                <TableRow key={penalty.id}>
                  <TableCell><Badge variant="outline" className="capitalize">{penalty.penalty_type}</Badge></TableCell>
                  <TableCell className="max-w-[200px] truncate" title={penalty.description}>{penalty.description}</TableCell>
                  <TableCell className="text-right">{penalty.days_late ?? '-'}</TableCell>
                  <TableCell className="text-right">{penalty.penalty_percent != null ? `${penalty.penalty_percent}%` : '-'}</TableCell>
                  <TableCell className="text-right font-medium text-destructive">{formatCurrency(Number(penalty.penalty_value))}</TableCell>
                  <TableCell className="text-center">
                    <Badge variant={penalty.status === 'applied' ? 'destructive' : 'secondary'}>
                      {PENALTY_STATUS_LABEL[penalty.status] ?? penalty.status}
                    </Badge>
                  </TableCell>
                  {canManage && (
                    <TableCell className="text-right">
                      <div className="flex flex-wrap justify-end gap-1">
                        {multaEmAberto(penalty.status) && (
                          <>
                            <Button type="button" size="sm" variant="ghost" onClick={() => abrir({ kind: "apply", penalty })}>Aplicar ao pagamento</Button>
                            <Button type="button" size="sm" variant="ghost" onClick={() => abrir({ kind: "edit", penalty })}>Editar</Button>
                            <Button type="button" size="sm" variant="ghost" onClick={() => abrir({ kind: "waived", penalty })}>Dispensar</Button>
                            {penalty.status === "pending" && (
                              <Button type="button" size="sm" variant="ghost" onClick={() => abrir({ kind: "contested", penalty })}>Contestar</Button>
                            )}
                          </>
                        )}
                        {multaExcluivel(penalty) && (
                          <Button type="button" size="sm" variant="ghost" className="text-destructive" onClick={() => abrir({ kind: "delete", penalty })}>Excluir</Button>
                        )}
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </>
      )}

      {acao && (
      <Dialog open onOpenChange={(aberto) => { if (!aberto && !salvando) setAcao(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{TITULO[acao.kind]}</DialogTitle>
            <DialogDescription>
              {acao.kind === "apply" && "Registra a multa como aplicada e a vincula ao pagamento escolhido. O valor do pagamento não é alterado automaticamente."}
              {acao.kind === "delete" && "Só multas lançadas manualmente e ainda não aplicadas podem ser excluídas. Esta ação não pode ser desfeita."}
              {acao.kind === "waived" && "A multa dispensada deixa de entrar no total de penalidades. O motivo fica registrado na descrição."}
              {acao.kind === "contested" && "A multa contestada continua em aberto e pode ser aplicada ou dispensada depois."}
              {(acao.kind === "manual" || acao.kind === "edit") && "Informe a descrição e o valor da multa."}
            </DialogDescription>
          </DialogHeader>

          {(acao.kind === "manual" || acao.kind === "edit") && (
            <div className="space-y-3">
              <div className="space-y-1">
                <Label htmlFor="multa-descricao">Descrição</Label>
                <Textarea id="multa-descricao" value={descricao} onChange={(e) => setDescricao(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="multa-valor">Valor (R$)</Label>
                <Input id="multa-valor" inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} />
              </div>
            </div>
          )}

          {acao.kind === "apply" && (
            <div className="space-y-1">
              <Label htmlFor="multa-pagamento">Pagamento em aberto</Label>
              {carregandoPagamentos ? (
                <p className="flex items-center text-sm text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin mr-2" />Carregando pagamentos...</p>
              ) : erroPagamentos ? (
                <p className="text-sm text-destructive">Não foi possível carregar os pagamentos. Feche e tente de novo.</p>
              ) : pagamentos.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhum pagamento em aberto para {acao.penalty.pedido_id ? "o pedido desta multa" : "o fornecedor deste contrato"}.</p>
              ) : (
                <select
                  id="multa-pagamento"
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={pagamentoId}
                  onChange={(e) => setPagamentoId(e.target.value)}
                >
                  <option value="">Selecione...</option>
                  {pagamentos.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.numero} · {formatCurrency(Number(p.valor))} · vence {formatDate(p.data_vencimento)} ({p.status})
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {(acao.kind === "waived" || acao.kind === "contested") && (
            <div className="space-y-1">
              <Label htmlFor="multa-motivo">Motivo</Label>
              <Textarea id="multa-motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" disabled={salvando} onClick={() => setAcao(null)}>Cancelar</Button>
            <Button
              type="button"
              variant={acao.kind === "delete" ? "destructive" : "default"}
              disabled={!podeConfirmar}
              onClick={() => void confirmar()}
            >
              {salvando && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
              Confirmar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      )}
    </div>
  );
}
