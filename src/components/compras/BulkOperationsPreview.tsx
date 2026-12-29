import { useState, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Trash2,
  FileDown,
  RefreshCw,
  CheckSquare,
  Square,
  ArrowRight,
  Eye,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Package,
  CreditCard,
  FileText,
  Building2,
  ChevronDown,
  ChevronUp,
  Loader2,
  Undo2,
  Sparkles,
  Brain,
  TrendingUp as TrendingUpIcon
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Progress } from '@/components/ui/progress';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { cn, formatCurrency } from '@/lib/utils';
import { toast } from '@/lib/feedbackToast';

import {
  type BulkItem,
  type BulkAction,
  type BulkPreviewChange,
  type BulkOperationsPreviewProps,
  entityConfig,
} from './bulk-operations/bulkOperationsTypes';
import { montarSnapshotDeStatus, voltaPermitida } from './bulk-operations/bulkUndo';

export type { BulkItem, BulkAction, BulkPreviewChange };

export function BulkOperationsPreview({
  entityType,
  selectedItems,
  availableActions,
  statusOptions,
  onExecute,
  onClose,
  onExport,
}: BulkOperationsPreviewProps) {
  const [selectedAction, setSelectedAction] = useState<BulkAction | null>(null);
  const [targetStatus, setTargetStatus] = useState<string>('');
  const [motivoCancelamento, setMotivoCancelamento] = useState('');
  const [isExecuting, setIsExecuting] = useState(false);
  const [executionProgress, setExecutionProgress] = useState(0);
  const [showPreview, setShowPreview] = useState(false);
  const [excludedItems, setExcludedItems] = useState<Set<string>>(new Set());
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set(['affected']));
  // Snapshot of pre-execution statuses for undo after a change-status action
  const [undoSnapshot, setUndoSnapshot] = useState<Record<string, string> | null>(null);
  // Ref mirror so the toast action closure sees the latest snapshot
  const undoSnapshotRef = useRef<Record<string, string> | null>(null);

  const config = entityConfig[entityType];
  const EntityIcon = config.icon;

  // Mesma regra do cancelamento individual: pedido só é cancelado com motivo (o banco recusa sem).
  const pedeMotivo =
    entityType === 'pedidos' &&
    (selectedAction?.id === 'change-status' ? targetStatus : selectedAction?.targetStatus) === 'cancelado';

  // Items that will be affected (not excluded)
  const affectedItems = useMemo(() => 
    selectedItems.filter(item => !excludedItems.has(item.id)),
    [selectedItems, excludedItems]
  );

  // Group items by current status for preview
  const groupedByStatus = useMemo(() => {
    const groups: Record<string, BulkItem[]> = {};
    affectedItems.forEach(item => {
      if (!groups[item.status]) groups[item.status] = [];
      groups[item.status].push(item);
    });
    return groups;
  }, [affectedItems]);

  // Calculate preview changes
  const previewChanges = useMemo((): BulkPreviewChange[] => {
    if (!selectedAction) return [];

    if (selectedAction.id === 'change-status' && targetStatus) {
      return affectedItems
        .filter(item => item.status !== targetStatus)
        .map(item => ({
          itemId: item.id,
          field: 'status',
          oldValue: item.status,
          newValue: targetStatus,
        }));
    }

    if (selectedAction.id === 'delete') {
      return affectedItems.map(item => ({
        itemId: item.id,
        field: 'deleted',
        oldValue: 'active',
        newValue: 'deleted',
      }));
    }

    return [];
  }, [selectedAction, targetStatus, affectedItems]);

  const toggleItemExclusion = (itemId: string) => {
    setExcludedItems(prev => {
      const newSet = new Set(prev);
      if (newSet.has(itemId)) {
        newSet.delete(itemId);
      } else {
        newSet.add(itemId);
      }
      return newSet;
    });
  };

  const toggleGroup = (groupId: string) => {
    setExpandedGroups(prev => {
      const newSet = new Set(prev);
      if (newSet.has(groupId)) {
        newSet.delete(groupId);
      } else {
        newSet.add(groupId);
      }
      return newSet;
    });
  };

  const handleSelectAction = (action: BulkAction) => {
    setSelectedAction(action);
    setShowPreview(true);
    if (action.targetStatus) {
      setTargetStatus(action.targetStatus);
    }
  };

  const handleExecute = async () => {
    if (!selectedAction || affectedItems.length === 0) return;

    // Quem já está no destino não muda: fica fora do envio e da contagem (e uma
    // aprovação repetida não regrava data nem trilha).
    const destino = selectedAction.id === 'change-status' ? targetStatus : selectedAction.targetStatus;
    const aMudar = affectedItems.filter(i => !destino || i.status !== destino);
    if (aMudar.length === 0) {
      toast.info('Os itens selecionados já estão neste status.');
      return;
    }

    setIsExecuting(true);
    setExecutionProgress(0);

    try {
      // Simulate progress for UX
      const progressInterval = setInterval(() => {
        setExecutionProgress(prev => Math.min(prev + 10, 90));
      }, 100);

      const success = await onExecute(
        selectedAction,
        aMudar.map(i => i.id),
        { targetStatus, ...(pedeMotivo ? { motivoCancelamento } : {}) }
      );

      clearInterval(progressInterval);
      setExecutionProgress(100);

      if (success) {
        // Na exclusão o aviso é de quem executa, que sabe quantas linhas saíram.
        if (selectedAction.id === 'delete') {
          onClose();
          return;
        }
        const enviados = Array.isArray(success)
          ? aMudar.filter(i => success.includes(i.id))
          : aMudar;
        // QA (botoes/mocks 6): mark-paid/mark-shipped/mark-delivered/approve/
        // deactivate tambem sao mudanca de status (useBulkOperations.ts:33-40
        // manda as cinco para o mesmo onUpdateStatus), entao as cinco tambem
        // tem estado anterior para voltar. Antes so `change-status` tinha
        // snapshot e o "Desfazer" das outras respondia "Nada para desfazer".
        const anterior = montarSnapshotDeStatus(selectedAction, targetStatus, enviados);
        const snapshot =
          anterior && destino && voltaPermitida(entityType, destino, Object.values(anterior))
            ? anterior
            : null;
        setUndoSnapshot(snapshot);
        undoSnapshotRef.current = snapshot;
        // O botao "Desfazer" so aparece quando existe snapshot: oferecer o botao
        // e responder "Nada para desfazer" no clique e' a mesma promessa falsa
        // que o item de QA aponta.
        toast.success(
          `${enviados.length} ${config.label.toLowerCase()} atualizado(s) com sucesso!`,
          {
            description: `Ação: ${selectedAction.label}`,
            ...(snapshot
              ? {
                  action: {
                    label: 'Desfazer',
                    onClick: () => {
                      const snap = undoSnapshotRef.current;
                      if (!snap || Object.keys(snap).length === 0) return;
                      void handleUndo(snap);
                    },
                  },
                }
              : {}),
          }
        );
        onClose();
      }
    } catch (error) {
      toast.error('Erro ao executar ação em massa', {
        description: 'Tente novamente ou contate o suporte',
      });
    } finally {
      setIsExecuting(false);
    }
  };

  // Restore previous statuses recorded in the snapshot by grouping ids per old status
  const handleUndo = async (snapshot: Record<string, string>) => {
    const groups = new Map<string, string[]>();
    Object.entries(snapshot).forEach(([itemId, oldStatus]) => {
      const list = groups.get(oldStatus) ?? [];
      list.push(itemId);
      groups.set(oldStatus, list);
    });
    try {
      let incompleto = false;
      for (const [oldStatus, ids] of groups) {
        const ok = await onExecute(
          { id: 'change-status', label: 'Desfazer', icon: RefreshCw, targetStatus: oldStatus },
          ids,
          { targetStatus: oldStatus }
        );
        if (!ok) {
          toast.error('Falha ao desfazer parte da operacao');
          return;
        }
        if (Array.isArray(ok) && ok.length < ids.length) incompleto = true;
      }
      if (incompleto) {
        toast.error('Falha ao desfazer parte da operacao');
        return;
      }
      toast.success('Operacao desfeita com sucesso');
      setUndoSnapshot(null);
      undoSnapshotRef.current = null;
    } catch (error) {
      toast.error('Erro ao desfazer a operacao', {
        description: 'Tente novamente ou contate o suporte',
      });
    }
  };

  const getStatusLabel = (status: string) => {
    return statusOptions.find(s => s.value === status)?.label || status;
  };

  const getStatusColor = (status: string) => {
    return statusOptions.find(s => s.value === status)?.color || 'bg-muted';
  };

  return (
    <Dialog open={true} onOpenChange={() => !isExecuting && onClose()}>
      <DialogContent aria-describedby="dialog-desc" className="max-w-3xl max-h-[90vh] overflow-hidden flex flex-col bg-[#05020a] border-white/10 rounded-[2.5rem] shadow-[0_0_100px_rgba(139,92,246,0.1)]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <EntityIcon className={cn("w-5 h-5", config.color)} />
            Operações em Massa - {config.label}
          </DialogTitle>
          <DialogDescription id="dialog-desc">
            {selectedItems.length} item(ns) selecionado(s) • {affectedItems.length} serão afetado(s)
          </DialogDescription>
        </DialogHeader>

        {/* Main Content */}
        <div className="flex-1 overflow-hidden flex flex-col gap-4">
          {/* Enhanced Summary with AI insights */}
          <div className="mx-6 mt-2 grid grid-cols-2 gap-4 p-6 bg-violet-500/5 rounded-[2rem] border border-violet-500/10 relative overflow-hidden">
            <div className="absolute top-0 right-0 p-6 opacity-[0.03]">
              <Sparkles className="w-24 h-24 text-violet-400" />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Brain className="w-4 h-4 text-violet-400" />
                <p className="text-[10px] font-black uppercase text-violet-400 tracking-widest">Resumo da selecao</p>
              </div>
              <p className="text-zinc-400 text-[11px] font-medium leading-relaxed">
                {affectedItems.length} item(ns) serao afetados por esta acao. Confira a previa antes de aplicar.
              </p>
            </div>
            <div className="flex flex-col items-end justify-center">
              <p className="text-[10px] font-black uppercase text-zinc-500 tracking-widest">Valor Acumulado</p>
              <p className="text-2xl font-black text-white tracking-tighter">
                {formatCurrency(selectedItems.reduce((acc, i) => acc + (i.value || 0), 0))}
              </p>
            </div>
          </div>
          {/* Action Selection */}
          {!showPreview && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-4"
            >
              <h3 className="text-sm font-medium">Selecione uma ação:</h3>
              <div className="grid grid-cols-2 gap-3">
                {availableActions.map((action) => {
                  const ActionIcon = action.icon;
                  return (
                    <Button
                      key={action.id}
                      variant="outline"
                      className={cn(
                        "h-auto p-6 flex flex-col items-start gap-3 justify-start bg-white/[0.02] border-white/5 rounded-2xl hover:bg-violet-500/10 hover:border-violet-500/20 transition-all group",
                        action.variant === 'destructive' && "border-destructive/50 hover:bg-destructive/10",
                        action.variant === 'warning' && "border-orange-500/50 hover:bg-warning/10"
                      )}
                      onClick={() => handleSelectAction(action)}
                    >
                      <div className="flex items-center gap-2">
                        <ActionIcon className={cn(
                          "w-5 h-5",
                          action.variant === 'destructive' && "text-destructive",
                          action.variant === 'warning' && "text-warning"
                        )} />
                        <span className="font-medium">{action.label}</span>
                      </div>
                      {action.requiresConfirmation && (
                        <Badge variant="outline" className="text-xs">
                          Requer confirmação
                        </Badge>
                      )}
                    </Button>
                  );
                })}
              </div>

              {/* Quick Export */}
              {onExport && (
                <>
                  <Separator />
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-muted-foreground">Exportar selecionados:</span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onExport('excel', selectedItems.map(i => i.id))}
                    >
                      <FileDown className="w-4 h-4 mr-1" />
                      Excel
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onExport('pdf', selectedItems.map(i => i.id))}
                    >
                      <FileDown className="w-4 h-4 mr-1" />
                      PDF
                    </Button>
                  </div>
                </>
              )}
            </motion.div>
          )}

          {/* Preview Panel */}
          <AnimatePresence>
            {showPreview && selectedAction && (
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="flex-1 overflow-hidden flex flex-col gap-4"
              >
                {/* Back Button */}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setShowPreview(false);
                    setSelectedAction(null);
                    setTargetStatus('');
                    setMotivoCancelamento('');
                  }}
                  className="w-fit"
                >
                  ← Voltar para ações
                </Button>

                {/* Action Config */}
                <div className="p-4 rounded-lg bg-muted/50 space-y-3">
                  <div className="flex items-center gap-2">
                    <selectedAction.icon className={cn(
                      "w-5 h-5",
                      selectedAction.variant === 'destructive' && "text-destructive"
                    )} />
                    <span className="font-medium">{selectedAction.label}</span>
                  </div>

                  {selectedAction.id === 'change-status' && (
                    <div className="flex items-center gap-3">
                      <span className="text-sm">Novo status:</span>
                      <Select value={targetStatus} onValueChange={setTargetStatus}>
                        <SelectTrigger className="w-[200px]">
                          <SelectValue placeholder="Selecione o status" />
                        </SelectTrigger>
                        <SelectContent>
                          {statusOptions.map(option => (
                            <SelectItem key={option.value} value={option.value}>
                              <div className="flex items-center gap-2">
                                <div className={cn("w-2 h-2 rounded-full", option.color || 'bg-muted')} />
                                {option.label}
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  {pedeMotivo && (
                    <div className="space-y-2">
                      <p className="text-xs text-muted-foreground">
                        Pedido cancelado nao pode mais ser excluido. O motivo fica registrado no pedido.
                      </p>
                      <Textarea
                        value={motivoCancelamento}
                        onChange={(e) => setMotivoCancelamento(e.target.value)}
                        placeholder="Motivo do cancelamento"
                        aria-label="Motivo do cancelamento"
                        disabled={isExecuting}
                      />
                    </div>
                  )}
                </div>

                {/* Preview Changes */}
                <div className="flex-1 overflow-hidden">
                  <Collapsible
                    open={expandedGroups.has('affected')}
                    onOpenChange={() => toggleGroup('affected')}
                  >
                    <CollapsibleTrigger asChild>
                      <Button variant="ghost" className="w-full justify-between p-2">
                        <span className="inline-flex items-center gap-2">
                          <Eye className="w-4 h-4" />
                          <span className="flex items-center gap-2">
                            Preview das alterações ({previewChanges.length} mudanças)
                          </span>
                        </span>
                        <span className="inline-flex items-center">
                          {expandedGroups.has('affected') ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                        </span>
                      </Button>
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <ScrollArea className="h-[250px] rounded-md border p-3">
                        {Object.entries(groupedByStatus).map(([status, items]) => (
                          <div key={status} className="mb-4">
                            <div className="flex items-center gap-2 mb-2">
                              <Badge variant="outline" className={getStatusColor(status)}>
                                {getStatusLabel(status)}
                              </Badge>
                              <span className="text-xs text-muted-foreground">
                                {items.length} item(ns)
                              </span>
                              {targetStatus && targetStatus !== status && (
                                <>
                                  <ArrowRight className="w-3 h-3 text-muted-foreground" />
                                  <Badge className={getStatusColor(targetStatus)}>
                                    {getStatusLabel(targetStatus)}
                                  </Badge>
                                </>
                              )}
                            </div>
                            <div className="space-y-1 ml-2">
                              {items.map(item => (
                                <div
                                  key={item.id}
                                  className={cn(
                                    "flex items-center gap-2 p-2 rounded text-sm",
                                    excludedItems.has(item.id) 
                                      ? "bg-muted/30 opacity-50" 
                                      : "bg-muted/50"
                                  )}
                                >
                                  <Checkbox
                                    checked={!excludedItems.has(item.id)}
                                    onCheckedChange={() => toggleItemExclusion(item.id)}
                                  />
                                  <div className="flex-1 truncate">
                                    <span className="font-medium">{item.title}</span>
                                    {item.subtitle && (
                                      <span className="text-muted-foreground ml-2">
                                        • {item.subtitle}
                                      </span>
                                    )}
                                  </div>
                                  {item.value !== undefined && (
                                    <span className="text-muted-foreground">
                                      {formatCurrency(item.value)}
                                    </span>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </ScrollArea>
                    </CollapsibleContent>
                  </Collapsible>
                </div>

                {/* Warnings */}
                {selectedAction.variant === 'destructive' && (
                  <div className="flex items-start gap-2 p-3 rounded-lg bg-destructive/10 border border-destructive/20">
                    <AlertTriangle className="w-5 h-5 text-destructive flex-shrink-0" />
                    <div className="text-sm">
                      <p className="font-medium text-destructive">Atenção!</p>
                      <p className="text-muted-foreground">
                        Esta ação não pode ser desfeita. {affectedItems.length} item(ns) serão 
                        permanentemente afetados.
                      </p>
                    </div>
                  </div>
                )}

                {/* Execution Progress */}
                {isExecuting && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-sm">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Executando ação em massa...</span>
                    </div>
                    <Progress value={executionProgress} className="h-2" />
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Footer */}
        <DialogFooter className="flex-shrink-0">
          <Button variant="outline" onClick={onClose} disabled={isExecuting}>
            Cancelar
          </Button>
          {showPreview && selectedAction && (
            <Button
              onClick={handleExecute}
              disabled={
                isExecuting || 
                affectedItems.length === 0 ||
                (selectedAction.id === 'change-status' && !targetStatus) ||
                (pedeMotivo && !motivoCancelamento.trim())
              }
              variant={selectedAction.variant === 'destructive' ? 'destructive' : 'default'}
              className="gap-2"
            >
              {isExecuting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Processando...
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  Confirmar ({affectedItems.length})
                </>
              )}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
