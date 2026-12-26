import { useCallback } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card } from "@/components/ui/card";
import { ThreeWayMatchPanel } from "@/components/pagamentos/ThreeWayMatchPanel";
import { AvisoConferenciaDocumentos } from "@/components/pagamentos/AvisoConferenciaDocumentos";
import {
  CreditCard, Building2, Copy, Calendar,
  FileText, QrCode, DollarSign, Clock, AlertTriangle, Banknote, Image
} from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/features/auth";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { formatDateBR } from "@/lib/dateUtils";
import { format } from "date-fns/format";
import type { Pagamento } from "@/hooks/usePagamentos";
import { formatCurrency } from "@/lib/utils";
import { calcularAbatimentoCredito, mensagemAbatimentoBloqueado, separarCreditosPorValidade, statusAbatimentoAlcancavel, statusAlvoAbatimento } from "@/lib/creditoFornecedor";
import { resolveStoredFileUrl } from "@/lib/storageFiles";
import { descreverStatusNoFinanceiro, GATILHOS, type GatilhoParcela } from "@/lib/pedidoPagamento";
import { resolverTenantId } from "@/lib/tenant";

interface Props {
  pagamento: Pagamento | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * RB-008: somente leitura do status que o Finance devolve. Aprovar, pagar e
 * anexar comprovante sairam do Supply (o Finance paga e anexa; Compras envia o
 * comprovante ao fornecedor, B2).
 */
  export const PagamentoDetailModal = ({ pagamento, open, onOpenChange }: Props) => {
  const { user, tenantId, organizationId } = useAuth();
  const queryClient = useQueryClient();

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

  // QA J8-28: credito vencido continua `ativo` no banco (ninguem marca
  // `expirado`), entao a validade e' respeitada aqui: o vencido aparece com o
  // motivo e sem o botao de aplicar, em vez de sumir ou de ser oferecido.
  const hoje = format(new Date(), 'yyyy-MM-dd');
  const { utilizaveis: creditosUtilizaveis, vencidos: creditosVencidos } = separarCreditosPorValidade(creditos, hoje);
  const totalCreditos = creditosUtilizaveis.reduce((s: number, c) => s + (c.saldo || 0), 0);
  const totalCreditosVencidos = creditosVencidos.reduce((s: number, c) => s + (c.saldo || 0), 0);
  const saldoRestante = pagamento ? pagamento.valor - (pagamento.valor_pago || 0) : 0;
  const percentPago = pagamento ? ((pagamento.valor_pago || 0) / pagamento.valor) * 100 : 0;
  const isPago = pagamento?.status === 'pago';
  const dadosBancarios = pagamento?.dados_bancarios as Record<string, string> | null;

  const handleApplyCredit = useCallback(async (credito: { id: string; saldo: number; valor_utilizado: number | null; tenant_id?: string | null }) => {
    if (!pagamento || !user) return;

    try {
      // QA J7-19/J7-20: as props (`pagamento.valor_pago`) e a lista de creditos
      // vem da tela e podem estar velhas -- duas abas no mesmo pagamento, dois
      // cliques em sequencia. Reler o estado real aqui e gravar com UPDATE
      // condicional no valor lido (compare-and-swap): o segundo clique nao
      // sobrescreve o abatimento do primeiro (lost update de valor_pago/saldo).
      const [pagamentoLido, creditoLido] = await Promise.all([
        supabase.from('pagamentos').select('valor, valor_pago, status').eq('id', pagamento.id).maybeSingle(),
        supabase.from('creditos_fornecedor').select('saldo, valor_utilizado').eq('id', credito.id).maybeSingle(),
      ]);
      if (pagamentoLido.error) throw pagamentoLido.error;
      if (creditoLido.error) throw creditoLido.error;
      if (!pagamentoLido.data) throw new Error('Pagamento nao encontrado: recarregue a lista.');
      if (!creditoLido.data) throw new Error('Credito nao encontrado: recarregue a lista.');

      const valorTotal = Number(pagamentoLido.data.valor) || 0;
      const valorPagoLido = Number(pagamentoLido.data.valor_pago) || 0;
      const statusLido = pagamentoLido.data.status as Pagamento['status'];
      const creditSaldo = Number(creditoLido.data.saldo) || 0;
      const valorUtilizadoAtual = Number(creditoLido.data.valor_utilizado) || 0;
      const aplicar = Math.min(creditSaldo, valorTotal - valorPagoLido);

      if (!(aplicar > 0)) {
        toast({ title: "Crédito não aplicado", description: "Não há saldo a abater neste pagamento.", variant: "destructive" });
        return;
      }

      const novoValorPago = valorPagoLido + aplicar;
      const novoStatus = statusAlvoAbatimento(novoValorPago, valorTotal);
      if (!statusAbatimentoAlcancavel(statusLido, novoValorPago, valorTotal)) {
        toast({
          title: "Crédito não aplicado",
          description: mensagemAbatimentoBloqueado(novoStatus),
          variant: "destructive",
        });
        return;
      }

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
        .eq('saldo', creditSaldo)
        .eq('id', credito.id).select('id');
      if (creditError) throw creditError;
      if (!creditoAfetado || creditoAfetado.length === 0) {
        throw new Error('Nada foi gravado no crédito: registro inexistente, sem permissão ou saldo alterado em outra aba.');
      }

      // Update pagamento
      // Os filtros `status`/`valor_pago` sao a condicao do compare-and-swap: se
      // outro clique abatiu antes, este UPDATE encontra 0 linhas e cai no estorno.
      let updatePagamento = supabase.from('pagamentos').update({
        valor_pago: novoValorPago,
        status: novoStatus,
        data_pagamento: novoStatus === 'pago' ? new Date().toISOString().split('T')[0] : pagamento.data_pagamento,
      }).eq('status', statusLido);
      updatePagamento = pagamentoLido.data.valor_pago === null
        ? updatePagamento.is('valor_pago', null)
        : updatePagamento.eq('valor_pago', valorPagoLido);
      const { data: pagamentoAfetado, error: pagamentoErrorBruto } =
        await updatePagamento.eq('id', pagamento.id).select('id');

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
  }, [pagamento, user, queryClient, tenantId, organizationId, recarregarCreditos]);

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
          <DialogDescription id="dialog-desc">
            {isPago ? "Detalhes do pagamento confirmado" : "Status do pagamento no Financeiro"}
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue={isPago ? "detalhes" : "status"}>
          <TabsList className="grid w-full grid-cols-3">
            {!isPago && <TabsTrigger value="status">Status</TabsTrigger>}
            <TabsTrigger value="detalhes">Detalhes</TabsTrigger>
            <TabsTrigger value="historico">Histórico</TabsTrigger>
            {!isPago && (totalCreditos > 0 || totalCreditosVencidos > 0) && <TabsTrigger value="creditos">Créditos</TabsTrigger>}
          </TabsList>

          {/* Tab Status (RB-008: somente leitura) */}
          {!isPago && (
            <TabsContent value="status" className="space-y-4">
              <p className="rounded-md bg-info/10 px-3 py-2 text-sm text-info" data-testid="status-financeiro">
                {descreverStatusNoFinanceiro(pagamento.status, pagamento.gatilho)}
              </p>
              {!isPago && <AvisoConferenciaDocumentos pagamento={pagamento} />}
              {pagamento.parcela != null && (
                <p className="text-xs text-muted-foreground">
                  Parcela {pagamento.parcela}
                  {pagamento.percentual != null ? ` (${pagamento.percentual}%)` : ''}
                  {pagamento.gatilho && pagamento.gatilho in GATILHOS ? ` · ${GATILHOS[pagamento.gatilho as GatilhoParcela]}` : ''}
                  {pagamento.prioridade === 'urgente' ? ' · URGENTE' : ''}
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

              <p className="text-xs text-muted-foreground">
                Aprovar, pagar e anexar o comprovante é do Financeiro (Promo Finance). Esta tela só mostra o que ele devolve.
              </p>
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
                <p className="font-medium">{formatDateBR(pagamento.data_vencimento)}</p>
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
                  <p className="font-medium">{formatDateBR(pagamento.data_pagamento)}</p>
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
          {!isPago && (totalCreditos > 0 || totalCreditosVencidos > 0) && (
            <TabsContent value="creditos" className="space-y-3">
              {totalCreditos > 0 && (
                <div className="p-3 bg-success/5 dark:bg-success/10 border border-success/20 dark:border-success/30 rounded-lg">
                  <p className="text-sm text-success dark:text-success flex items-center gap-2">
                    <DollarSign className="h-4 w-4" />
                    {formatCurrency(totalCreditos)} em créditos disponíveis para este fornecedor
                  </p>
                </div>
              )}
              {creditosUtilizaveis.map((c) => (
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
              {creditosVencidos.length > 0 && (
                <div className="p-3 bg-warning/5 dark:bg-warning/10 border border-warning/20 dark:border-warning/30 rounded-lg">
                  <p className="text-sm text-warning dark:text-warning flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4" />
                    {formatCurrency(totalCreditosVencidos)} em créditos vencidos — não podem ser aplicados
                  </p>
                </div>
              )}
              {creditosVencidos.map((c) => (
                <Card key={c.id} className="p-3 opacity-70">
                  <div className="flex justify-between items-center">
                    <div>
                      <p className="text-sm font-medium">{c.tipo?.replace(/_/g, ' ') || 'Crédito'}</p>
                      <p className="text-xs text-muted-foreground">
                        {c.data_validade
                          ? `Vencido em ${format(new Date(c.data_validade), 'dd/MM/yyyy')}`
                          : 'Vencido'}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-muted-foreground">{formatCurrency(c.saldo)}</p>
                      <Badge variant="outline" className="mt-1">Vencido</Badge>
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
