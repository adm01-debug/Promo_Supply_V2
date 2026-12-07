import { useState, useRef, useCallback } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card } from "@/components/ui/card";
import { ThreeWayMatchPanel } from "@/components/pagamentos/ThreeWayMatchPanel";
import {
  CreditCard, Upload, CheckCircle2, Building2, Copy, Calendar,
  FileText, QrCode, DollarSign, Clock, AlertTriangle, Banknote, Image
} from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/features/auth";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns/format";
import type { Pagamento } from "@/hooks/usePagamentos";
import { formatCurrency } from "@/lib/utils";
import { calcularAbatimentoCredito, mensagemAbatimentoBloqueado, statusAbatimentoAlcancavel, statusAlvoAbatimento } from "@/lib/creditoFornecedor";
import { getStorageTenantId, privateStoragePath, resolveStoredFileUrl } from "@/lib/storageFiles";
import { resolverTenantId } from "@/lib/tenant";

interface Props {
  pagamento: Pagamento | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirmarPagamento: (id: string, valorParcial?: number) => Promise<boolean>;
    onAprovarPagamento?: (id: string) => Promise<boolean>;
}

  export const PagamentoDetailModal = ({ pagamento, open, onOpenChange, onConfirmarPagamento, onAprovarPagamento }: Props) => {
  const { user, tenantId, organizationId } = useAuth();
  const queryClient = useQueryClient();
  const [valorParcial, setValorParcial] = useState("");
  const [uploading, setUploading] = useState(false);
  const [processing, setProcessing] = useState(false);
    const [approving, setApproving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Fetch credits for this supplier
  const { data: creditos = [], refetch: recarregarCreditos } = useQuery({
    queryKey: ['creditos-fornecedor', pagamento?.fornecedor_id],
    queryFn: async () => {
      if (!pagamento?.fornecedor_id) return [];
      const { data, error } = await supabase
        .from('creditos_fornecedor')
        .select('*')
        .eq('fornecedor_id', pagamento.fornecedor_id)
        .eq('status', 'ativo')
        .gt('saldo', 0);
      if (error) throw error;
      return data || [];
    },
    enabled: !!pagamento?.fornecedor_id && open,
  });

  // Fetch payment history
  const { data: historico = [] } = useQuery({
    queryKey: ['payment-history', pagamento?.id],
    queryFn: async () => {
      if (!pagamento?.id) return [];
      const { data, error } = await supabase
        .from('payment_history')
        .select('*')
        .eq('pagamento_id', pagamento.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!pagamento?.id && open,
  });

  // comprovante_url guarda o caminho (ou a URL pública antiga): abre por URL assinada.
  const comprovanteRef = pagamento?.comprovante_url ?? null;
  const { data: comprovanteHref, isError: comprovanteErro } = useQuery({
    queryKey: ['comprovante-url', comprovanteRef],
    queryFn: () => resolveStoredFileUrl('comprovantes', comprovanteRef as string),
    enabled: !!comprovanteRef && open,
    staleTime: 30 * 60 * 1000,
    // A URL assinada vale 1 h: renova antes de expirar enquanto o modal estiver aberto.
    refetchInterval: 50 * 60 * 1000,
    // Sem isso o default keepPreviousData mostraria o link do pagamento anterior enquanto assina o novo.
    placeholderData: undefined,
  });

  const totalCreditos = creditos.reduce((s: number, c) => s + (c.saldo || 0), 0);
  const saldoRestante = pagamento ? pagamento.valor - (pagamento.valor_pago || 0) : 0;
  const percentPago = pagamento ? ((pagamento.valor_pago || 0) / pagamento.valor) * 100 : 0;
  const isPago = pagamento?.status === 'pago';
  const dadosBancarios = pagamento?.dados_bancarios as Record<string, string> | null;

  const handleUploadComprovante = useCallback(async (file: File) => {
    if (!pagamento || !user) return;
    setUploading(true);
    try {
      const storageTenantId = await getStorageTenantId(user.id, tenantId);
      if (!storageTenantId) {
        toast({ title: 'Organização não identificada', description: 'Faça login novamente.', variant: 'destructive' });
        return;
      }
      const ext = file.name.split('.').pop();
      // Path convention enforced by storage RLS: {tenantId}/{userId}/...
      const path = privateStoragePath(storageTenantId, user.id, pagamento.id, `${Date.now()}.${ext}`);
      const { error: uploadError } = await supabase.storage
        .from('comprovantes')
        .upload(path, file, { cacheControl: '3600' });
      if (uploadError) throw uploadError;

      // Bucket privado: grava o caminho; a leitura gera URL assinada (resolveStoredFileUrl).
      // QA-084/124 (mesma classe): sem conferir erro e linhas afetadas, a RLS
      // barrava o UPDATE em silencio -- o arquivo ficava no storage, o pagamento
      // nao apontava para ele e a tela dizia "Comprovante enviado!". O anexo
      // sumia da tela e ninguem sabia por que.
      const { data: comprovanteAfetado, error: comprovanteError } = await supabase
        .from('pagamentos')
        .update({ comprovante_url: path })
        .eq('id', pagamento.id)
        .select('id');
      if (comprovanteError) throw comprovanteError;
      if (!comprovanteAfetado || comprovanteAfetado.length === 0) {
        throw new Error('O arquivo subiu, mas o pagamento não foi atualizado: sem permissão para alterá-lo.');
      }
      
      // Log in payment history
      await supabase.from('payment_history').insert({
        tenant_id: storageTenantId,
        pagamento_id: pagamento.id,
        valor_parcela: 0,
        comprovante_url: path,
        observacoes: 'Comprovante anexado',
        registrado_por: user.id,
      });

      toast({ title: "Comprovante enviado!", description: "Arquivo salvo com sucesso." });
      queryClient.invalidateQueries({ queryKey: ['pagamentos'] });
      queryClient.invalidateQueries({ queryKey: ['payment-history', pagamento.id] });
    } catch (err: unknown) {
      toast({ title: "Erro no upload", description: (err as Error).message, variant: "destructive" });
    } finally {
      setUploading(false);
    }
  }, [pagamento, user, queryClient, tenantId]);

  const handleApplyCredit = useCallback(async (credito: { id: string; saldo: number; valor_utilizado: number | null; tenant_id?: string | null }) => {
    if (!pagamento || !user) return;
    const creditSaldo = Number(credito.saldo) || 0;
    const valorUtilizadoAtual = Number(credito.valor_utilizado) || 0;
    const aplicar = Math.min(creditSaldo, saldoRestante);
    if (!(aplicar > 0)) {
      toast({ title: "Crédito não aplicado", description: "Não há saldo a abater neste pagamento.", variant: "destructive" });
      return;
    }
    const novoValorPago = (pagamento.valor_pago || 0) + aplicar;
    const alvoStatus = statusAlvoAbatimento(novoValorPago, pagamento.valor);
    const novoStatus = statusAlvoAbatimento(novoValorPago, pagamento.valor);
    if (!statusAbatimentoAlcancavel(pagamento.status, novoValorPago, pagamento.valor)) {
      toast({
        title: "Crédito não aplicado",
        description: mensagemAbatimentoBloqueado(alvoStatus),
        variant: "destructive",
      });
      return;
    }

    try {
      // Update credit
      // QA-084/124: `.select('id')` e obrigatorio nos dois UPDATE. A RLS barra a
      // linha EM SILENCIO -- 0 linhas e nenhum erro -- entao, sem conferir, o
      // credito saia da conta do fornecedor (ou o pagamento era abatido) e o
      // outro lado ficava intacto, com toast de sucesso. Mesmo padrao de
      // `usePagamentos.ts:198-205` e `useDevolucoes.ts:361-372`.
      const { data: creditoAfetado, error: creditError } = await supabase
        .from('creditos_fornecedor')
        .update({
          ...calcularAbatimentoCredito({ saldo: creditSaldo, valor_utilizado: valorUtilizadoAtual }, aplicar),
          utilizado_em_pagamento_id: pagamento.id,
        })
        .eq('id', credito.id)
        .select('id');
      if (creditError) throw creditError;
      if (!creditoAfetado || creditoAfetado.length === 0) {
        throw new Error('Nada foi gravado no crédito: registro inexistente ou sem permissão.');
      }

      // Update pagamento
      const { data: pagamentoAfetado, error: pagamentoErrorBruto } = await supabase.from('pagamentos').update({
        valor_pago: novoValorPago,
        status: novoStatus,
        data_pagamento: novoStatus === 'pago' ? new Date().toISOString().split('T')[0] : pagamento.data_pagamento,
      }).eq('id', pagamento.id).select('id');

      // 0 linhas sem erro tem de disparar o MESMO estorno que um erro dispara.
      const pagamentoError = pagamentoErrorBruto ?? (
        !pagamentoAfetado || pagamentoAfetado.length === 0
          ? { message: 'Nada foi gravado no pagamento: sem permissão para alterá-lo.' }
          : null
      );

      if (pagamentoError) {
        // Estorna o credito: sem isso ele saia da conta do fornecedor e o
        // pagamento ficava intacto.
        const { data: estornado, error: estornoError } = await supabase.from('creditos_fornecedor').update({
          valor_utilizado: valorUtilizadoAtual,
          saldo: creditSaldo,
          status: 'ativo',
          utilizado_em_pagamento_id: null,
        }).eq('id', credito.id).select('id');
        // O estorno barrado pela RLS tambem devolve 0 linhas sem erro: sem esta
        // conferencia o credito sumia da conta do fornecedor com o pagamento intacto.
        const estornoFalhou = estornoError ?? (!estornado || estornado.length === 0
          ? { message: 'nenhuma linha foi estornada (sem permissão para alterar o crédito)' }
          : null);
        if (estornoFalhou) await recarregarCreditos();
        throw new Error(
          estornoFalhou
            ? `${pagamentoError.message} — o crédito foi estornado, mas o estorno falhou: ${estornoFalhou.message}`
            : pagamentoError.message,
        );
      }

      // Log history
      await supabase.from('payment_history').insert({
        tenant_id: resolverTenantId(tenantId, organizationId),
        pagamento_id: pagamento.id,
        valor_parcela: aplicar,
        observacoes: `Crédito de devolução aplicado: ${formatCurrency(aplicar)}`,
        registrado_por: user.id,
      });

      toast({ title: "Crédito aplicado!", description: `${formatCurrency(aplicar)} abatido do pagamento.` });
      queryClient.invalidateQueries({ queryKey: ['pagamentos'] });
      queryClient.invalidateQueries({ queryKey: ['creditos-fornecedor'] });
      queryClient.invalidateQueries({ queryKey: ['payment-history'] });
    } catch (err: unknown) {
      toast({ title: "Erro", description: (err as Error).message, variant: "destructive" });
    }
  }, [pagamento, user, saldoRestante, queryClient, tenantId, organizationId, recarregarCreditos]);

  const handleAprovar = async () => {
    if (!pagamento || !onAprovarPagamento) return;
    setApproving(true);
    try {
      const success = await onAprovarPagamento(pagamento.id);
      if (success) onOpenChange(false);
    } finally {
      setApproving(false);
    }
  };

  const handleConfirmar = async () => {
    if (!pagamento) return;
    setProcessing(true);
    try {
      const valor = valorParcial ? parseFloat(valorParcial) : undefined;
      if (valor && (valor <= 0 || valor > saldoRestante)) {
        toast({ title: "Valor inválido", description: `Informe um valor entre R$ 0,01 e ${formatCurrency(saldoRestante)}`, variant: "destructive" });
        return;
      }
      const success = await onConfirmarPagamento(pagamento.id, valor);
      if (success) {
        // Log history
        try {
          await supabase.from('payment_history').insert({
            tenant_id: resolverTenantId(tenantId, organizationId),
            pagamento_id: pagamento.id,
            valor_parcela: valor || saldoRestante,
            observacoes: valor ? 'Pagamento parcial' : 'Pagamento integral',
            registrado_por: user?.id,
          });
        } catch (err) {
          console.error('Falha ao registrar histórico do pagamento', err);
        }
        queryClient.invalidateQueries({ queryKey: ['payment-history'] });
        setValorParcial("");
        onOpenChange(false);
      }
    } finally {
      setProcessing(false);
    }
  };

  const handleCopiar = (texto: string, tipo: string) => {
    navigator.clipboard.writeText(texto);
    toast({ title: "Copiado!", description: `${tipo} copiado para a área de transferência` });
  };

  if (!pagamento) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent aria-describedby="dialog-desc" className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CreditCard className="h-5 w-5 text-primary" />
            {pagamento.numero}
          </DialogTitle>
          <DialogDescription>
            {isPago ? "Detalhes do pagamento confirmado" : "Registrar pagamento"}
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue={isPago ? "detalhes" : "pagar"}>
          <TabsList className="grid w-full grid-cols-3">
            {!isPago && <TabsTrigger value="pagar">Pagar</TabsTrigger>}
            <TabsTrigger value="detalhes">Detalhes</TabsTrigger>
            <TabsTrigger value="historico">Histórico</TabsTrigger>
            {!isPago && totalCreditos > 0 && <TabsTrigger value="creditos">Créditos</TabsTrigger>}
          </TabsList>

          {/* Tab Pagar */}
          {!isPago && (
            <TabsContent value="pagar" className="space-y-4">
                          {pagamento.status === 'pendente' && (
                            <p className="rounded-md bg-warning/10 px-3 py-2 text-sm text-warning">
                              Este pagamento está pendente de aprovação. Aprove antes de registrar o pagamento.
                            </p>
                          )}
              {/* Progress bar */}
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Progresso do pagamento</span>
                  <span className="font-medium">{percentPago.toFixed(0)}%</span>
                </div>
                <Progress value={percentPago} className="h-3" />
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Pago: {formatCurrency(pagamento.valor_pago || 0)}</span>
                  <span>Restante: {formatCurrency(saldoRestante)}</span>
                </div>
              </div>

              {/* Bank data */}
              {dadosBancarios && Object.keys(dadosBancarios).length > 0 && (
                <Card className="p-3 space-y-2">
                  <p className="text-xs font-semibold text-muted-foreground flex items-center gap-1">
                    <Banknote className="h-3.5 w-3.5" /> Dados Bancários
                  </p>
                  {Object.entries(dadosBancarios).map(([key, val]) => (
                    <div key={key} className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground capitalize">{key.replace(/_/g, ' ')}</span>
                      <div className="flex items-center gap-1">
                        <span className="font-mono">{val}</span>
                        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => handleCopiar(val, key)}>
                          <Copy className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </Card>
              )}

              {/* Partial payment */}
              <div className="space-y-2">
                <Label>Valor do pagamento</Label>
                <div className="flex gap-2">
                  <Input
                    type="number"
                    placeholder={`Total: ${formatCurrency(saldoRestante)}`}
                    value={valorParcial}
                    onChange={(e) => setValorParcial(e.target.value)}
                    step="0.01"
                    min="0.01"
                    max={saldoRestante}
                  />
                  <Button variant="outline" size="sm" onClick={() => setValorParcial(saldoRestante.toString())}>
                    Total
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">Deixe vazio para pagar o valor total restante</p>
              </div>

              {/* Upload comprovante */}
              <div className="space-y-2">
                <Label>Comprovante</Label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,.pdf"
                  className="hidden"
                  onChange={(e) => e.target.files?.[0] && handleUploadComprovante(e.target.files[0])}
                />
                <div
                  role="button"
                  tabIndex={0}
                  className="border-2 border-dashed rounded-lg p-4 text-center cursor-pointer hover:border-primary/50 transition-colors"
                  onClick={() => fileInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                >
                  {uploading ? (
                    <p className="text-sm text-muted-foreground animate-pulse">Enviando...</p>
                  ) : pagamento.comprovante_url ? (
                    <div className="flex items-center gap-2 justify-center text-success">
                      <CheckCircle2 className="h-4 w-4" />
                      <span className="text-sm">Comprovante anexado</span>
                    </div>
                  ) : (
                    <>
                      <Upload className="h-6 w-6 mx-auto text-muted-foreground mb-1" />
                      <p className="text-sm text-muted-foreground">Clique para anexar (PNG, JPG, PDF até 5MB)</p>
                    </>
                  )}
                </div>
              </div>

              <Separator />
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>Cancelar</Button>
                              {pagamento.status === 'pendente' ? (
                                <Button className="flex-1" onClick={handleAprovar} disabled={approving || !onAprovarPagamento}>
                                  {approving ? "Aprovando..." : "Aprovar Pagamento"}
                                </Button>
                              ) : (
                                <Button className="flex-1" onClick={handleConfirmar} disabled={processing}>
                                  {processing ? "Processando..." : valorParcial ? "Pagar Parcial" : "Confirmar Pagamento"}
                                </Button>
                              )}
              </div>
            </TabsContent>
          )}

          {/* Tab Detalhes */}
          <TabsContent value="detalhes" className="space-y-3">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="p-2 rounded bg-muted/50">
                <p className="text-muted-foreground text-xs">Fornecedor</p>
                <p className="font-medium flex items-center gap-1"><Building2 className="h-3 w-3" />{pagamento.fornecedor?.razao_social || '-'}</p>
              </div>
              <div className="p-2 rounded bg-muted/50">
                <p className="text-muted-foreground text-xs">Valor Total</p>
                <p className="font-bold text-primary">{formatCurrency(pagamento.valor)}</p>
              </div>
              <div className="p-2 rounded bg-muted/50">
                <p className="text-muted-foreground text-xs">Vencimento</p>
                <p className="font-medium">{format(new Date(pagamento.data_vencimento), 'dd/MM/yyyy')}</p>
              </div>
              <div className="p-2 rounded bg-muted/50">
                <p className="text-muted-foreground text-xs">Centro de Custo</p>
                <p className="font-medium">{pagamento.cost_center?.name || 'Não vinculado'}</p>
              </div>
              <div className="p-2 rounded bg-muted/50">
                <p className="text-muted-foreground text-xs">Forma Pagamento</p>
                <p className="font-medium">{pagamento.forma_pagamento?.toUpperCase() || 'N/D'}</p>
              </div>
              {pagamento.numero_nf && (
                <div className="p-2 rounded bg-muted/50">
                  <p className="text-muted-foreground text-xs">Nota Fiscal</p>
                  <p className="font-mono">{pagamento.numero_nf}</p>
                </div>
              )}
              {pagamento.data_pagamento && (
                <div className="p-2 rounded bg-muted/50">
                  <p className="text-muted-foreground text-xs">Data Pagamento</p>
                  <p className="font-medium">{format(new Date(pagamento.data_pagamento), 'dd/MM/yyyy')}</p>
                </div>
              )}
            </div>
            {pagamento.observacoes && (
              <div className="p-2 rounded bg-muted/50 text-sm">
                <p className="text-muted-foreground text-xs">Observações</p>
                <p>{pagamento.observacoes}</p>
              </div>
            )}
            {pagamento.comprovante_url && comprovanteHref && (
              <Button variant="outline" className="w-full gap-2" asChild>
                <a href={comprovanteHref} target="_blank" rel="noopener noreferrer">
                  <span className="inline-flex items-center gap-2">
                    <Image className="h-4 w-4" />
                    Ver Comprovante
                  </span>
                </a>
              </Button>
            )}
            {pagamento.comprovante_url && comprovanteErro && (
              <p className="text-xs text-destructive">
                Não foi possível abrir o comprovante (arquivo ausente ou sem permissão).
              </p>
            )}
            {/* Three-Way Match */}
            {(pagamento.pedido_id || pagamento.numero_nf) && (
              <ThreeWayMatchPanel pagamento={pagamento} />
            )}
          </TabsContent>

          {/* Tab Histórico */}
          <TabsContent value="historico" className="space-y-2">
            {historico.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">Nenhum registro no histórico</p>
            ) : (
              historico.map((h) => (
                <Card key={h.id} className="p-3">
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="text-sm font-medium">{h.observacoes}</p>
                      <p className="text-xs text-muted-foreground">{format(new Date(h.created_at), 'dd/MM/yyyy HH:mm')}</p>
                    </div>
                    {h.valor_parcela > 0 && (
                      <Badge variant="outline" className="bg-success/10 text-success">
                        {formatCurrency(h.valor_parcela)}
                      </Badge>
                    )}
                  </div>
                </Card>
              ))
            )}
          </TabsContent>

          {/* Tab Créditos */}
          {!isPago && totalCreditos > 0 && (
            <TabsContent value="creditos" className="space-y-3">
              <div className="p-3 bg-success/5 dark:bg-success/10 border border-success/20 dark:border-success/30 rounded-lg">
                <p className="text-sm text-success dark:text-success flex items-center gap-2">
                  <DollarSign className="h-4 w-4" />
                  {formatCurrency(totalCreditos)} em créditos disponíveis para este fornecedor
                </p>
              </div>
              {creditos.map((c) => (
                <Card key={c.id} className="p-3">
                  <div className="flex justify-between items-center">
                    <div>
                      <p className="text-sm font-medium">{c.tipo?.replace(/_/g, ' ') || 'Crédito'}</p>
                      <p className="text-xs text-muted-foreground">{c.descricao || `Emitido em ${format(new Date(c.data_emissao), 'dd/MM/yyyy')}`}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-success">{formatCurrency(c.saldo)}</p>
                      <Button size="sm" variant="outline" className="mt-1" onClick={() => handleApplyCredit(c)}>
                        Aplicar
                      </Button>
                    </div>
                  </div>
                </Card>
              ))}
            </TabsContent>
          )}
        </Tabs>
      </DialogContent>
    </Dialog>
  );
};
