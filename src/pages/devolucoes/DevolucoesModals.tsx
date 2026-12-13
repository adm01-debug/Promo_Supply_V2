import { useCallback, useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useDevolucoes, useDevolucaoItens, type CreateDevolucaoInput, type Devolucao } from "@/hooks/useDevolucoes";
import { useFornecedores } from "@/hooks/useFornecedores";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { RotateCcw, Plus, X, Clock, Camera, ImageOff } from "lucide-react";
import { format } from "date-fns/format";
import { toast } from "@/lib/feedbackToast";
import { formatCurrency, formatDate, generateUniqueKey } from "@/lib/utils";
import { DevolucaoRastreioSection } from "./DevolucaoRastreioSection";
import { DevolucaoAceiteSection } from "./DevolucaoAceiteSection";
import { useImageCompression } from "@/hooks/useImageCompression";
import { resolveStoredFileUrl } from "@/lib/storageFiles";
import { getCompressedPreviewUrl } from "@/lib/imageCompression";

// Preview da foto usa URL comprimida e revoga no unmount: `URL.createObjectURL` inline no
// JSX criava um blob novo a cada render e nenhum era liberado.
function FotoThumb({ foto, alt }: { foto: File; alt: string }) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    let criada: string | null = null;
    getCompressedPreviewUrl(foto, 120).then((u) => {
      if (vivo) { criada = u; setUrl(u); }
      else URL.revokeObjectURL(u);
    });
    return () => { vivo = false; if (criada) URL.revokeObjectURL(criada); };
  }, [foto]);

  if (!url) return <div className="w-10 h-10 rounded border border-border bg-muted animate-pulse" aria-hidden="true" />;
  return <img src={url} alt={alt} className="w-10 h-10 object-cover rounded border border-border" />;
}

export const MOTIVO_LABELS: Record<string, string> = {
  defeito: "Defeito de Fabricação",
  divergencia: "Divergência do Pedido",
  avaria_transporte: "Avaria no Transporte",
  prazo_vencido: "Prazo de Validade",
  quantidade_errada: "Quantidade Errada",
  especificacao_errada: "Especificação Errada",
  outro: "Outro",
};

export const RESOLUCAO_LABELS: Record<string, string> = {
  credito: "Crédito para Futuras Compras",
  reposicao: "Reposição de Produto",
  reembolso: "Reembolso Financeiro",
  desconto_futuro: "Desconto em Pedido Futuro",
};

export function NovaDevolucaoModal({ open, onClose, pedidoId, fornecedorId: initialFornecedor }:
  { open: boolean; onClose: () => void; pedidoId?: string; fornecedorId?: string }) {
  const { createDevolucao } = useDevolucoes();
  const { fornecedores } = useFornecedores();
  // NEG-12 (etapa 097): a devolucao so repoe estoque se o item apontar para o item do
  // pedido (que carrega o produto) e o formulario disser para qual CD a mercadoria volta.
  const { data: itensDoPedido = [] } = useQuery({
    queryKey: ["pedido_itens_devolucao", pedidoId],
    enabled: !!pedidoId && open,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("pedido_itens")
        .select("id, descricao, quantidade, valor_unitario, produto_id")
        .eq("pedido_id", pedidoId as string);
      if (error) throw error;
      return data ?? [];
    },
  });
  const { data: localizacoesEstoque = [] } = useQuery({
    queryKey: ["estoque_localizacoes_devolucao"],
    enabled: open,
    queryFn: async () => {
      const { data, error } = await supabase.from("estoque").select("localizacao");
      if (error) throw error;
      return Array.from(new Set((data ?? []).map((e) => e.localizacao))).sort();
    },
  });
  const newItem = () => ({ _uid: generateUniqueKey(), pedido_item_id: "", descricao: "", quantidade: 1, valor_unitario: 0, fotos: [] as File[] });
  const [form, setForm] = useState({
    fornecedor_id: initialFornecedor || "",
    tipo: "devolucao" as const,
    motivo: "defeito",
    motivo_detalhe: "",
    resolucao: "credito",
    observacoes: "",
    localizacao_estoque: "",
    itens: [newItem()],
  });
  const [saving, setSaving] = useState(false);

  const addItem = () => setForm(f => ({ ...f, itens: [...f.itens, newItem()] }));
  const removeItem = (uid: string) => setForm(f => ({ ...f, itens: f.itens.filter(it => it._uid !== uid) }));
  const updateItem = (uid: string, field: string, value: string | number | File[]) =>
    setForm(f => ({ ...f, itens: f.itens.map(it => it._uid === uid ? { ...it, [field]: value } : it) }));

  const { compressAndReplace: compressFotosDefeito, isCompressing: comprimindoFoto } = useImageCompression({
    maxWidth: 1600,
    maxHeight: 1600,
    quality: 0.8,
    convertToWebP: true,
  });
  const adicionarFotosItem = useCallback(async (uid: string, fileList: FileList | null) => {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;
    const processed = await compressFotosDefeito(files);
    setForm(f => ({ ...f, itens: f.itens.map(it => it._uid === uid ? { ...it, fotos: [...it.fotos, ...processed] } : it) }));
  }, [compressFotosDefeito]);
  const removerFotoItemLocal = (uid: string, index: number) =>
    setForm(f => ({ ...f, itens: f.itens.map(it => it._uid === uid ? { ...it, fotos: it.fotos.filter((_, i) => i !== index) } : it) }));

  const handleSubmit = async () => {
    if (!form.fornecedor_id) { toast.error("Selecione o fornecedor"); return; }
    if (form.itens.some(i => !i.descricao)) { toast.error("Preencha todos os itens"); return; }
    setSaving(true);
    const input: CreateDevolucaoInput = {
      fornecedor_id: form.fornecedor_id,
      pedido_id: pedidoId,
      tipo: form.tipo,
      motivo: form.motivo,
      motivo_detalhe: form.motivo_detalhe || undefined,
      resolucao: form.resolucao,
      observacoes: form.observacoes || undefined,
      localizacao_estoque: form.localizacao_estoque || undefined,
      itens: form.itens.map(({ _uid, fotos, ...rest }) => ({
        ...rest,
        pedido_item_id: rest.pedido_item_id || undefined,
        fotos: fotos.length > 0 ? fotos : undefined,
      })),
    };
    const result = await createDevolucao(input);
    setSaving(false);
    if (result) {
      setForm({ fornecedor_id: "", tipo: "devolucao", motivo: "defeito", motivo_detalhe: "", resolucao: "credito", observacoes: "", localizacao_estoque: "", itens: [newItem()] });
      onClose();
    }
  };

  const totalValue = form.itens.reduce((s, i) => s + i.quantidade * i.valor_unitario, 0);



  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent aria-describedby="dialog-desc" className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <p id="dialog-desc" className="sr-only">Registro e detalhes de devolução.</p>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <RotateCcw className="w-5 h-5 text-primary" />
            Nova Devolução / Troca
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="campo-devolucoesmodals-fornecedor">Fornecedor *</Label>
              <Select value={form.fornecedor_id} onValueChange={v => setForm(f => ({ ...f, fornecedor_id: v }))}>
                <SelectTrigger id="campo-devolucoesmodals-fornecedor"><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  {fornecedores.map(f => (
                    <SelectItem key={f.id} value={f.id}>{f.nome_fantasia || f.razao_social}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="campo-devolucoesmodals-tipo">Tipo</Label>
              <Select value={form.tipo} onValueChange={v => setForm(f => ({ ...f, tipo: v as typeof f.tipo }))}>
                <SelectTrigger id="campo-devolucoesmodals-tipo"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="devolucao">Devolução</SelectItem>
                  <SelectItem value="troca">Troca</SelectItem>
                  <SelectItem value="garantia">Garantia</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="campo-devolucoesmodals-motivo">Motivo *</Label>
              <Select value={form.motivo} onValueChange={v => setForm(f => ({ ...f, motivo: v }))}>
                <SelectTrigger id="campo-devolucoesmodals-motivo"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(MOTIVO_LABELS).map(([k, v]) => (
                    <SelectItem key={k} value={k}>{v}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="campo-devolucoesmodals-resolucao-desejada">Resolução Desejada</Label>
              <Select value={form.resolucao} onValueChange={v => setForm(f => ({ ...f, resolucao: v }))}>
                <SelectTrigger id="campo-devolucoesmodals-resolucao-desejada"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(RESOLUCAO_LABELS).map(([k, v]) => (
                    <SelectItem key={k} value={k}>{v}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="campo-devolucoesmodals-cd-de-retorno">CD de retorno</Label>
              <Select
                value={form.localizacao_estoque || "__sem__"}
                onValueChange={v => setForm(f => ({ ...f, localizacao_estoque: v === "__sem__" ? "" : v }))}
              >
                <SelectTrigger id="campo-devolucoesmodals-cd-de-retorno"><SelectValue placeholder="Onde a mercadoria volta" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__sem__">Não repor estoque</SelectItem>
                  {localizacoesEstoque.map((loc) => (
                    <SelectItem key={loc} value={loc}>{loc}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <Label htmlFor="campo-devolucoesmodals-detalhes-do-motivo">Detalhes do Motivo</Label>
            <Textarea id="campo-devolucoesmodals-detalhes-do-motivo" value={form.motivo_detalhe} onChange={e => setForm(f => ({ ...f, motivo_detalhe: e.target.value }))} placeholder="Descreva o problema em detalhe..." rows={2} />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-semibold">Itens para Devolução</span>
              <Button variant="outline" size="sm" onClick={addItem}><Plus className="w-3 h-3 mr-1" />Item</Button>
            </div>
            <div className="space-y-2">
              {form.itens.map((item, idx) => (
                <div key={item._uid} className="grid grid-cols-12 gap-2 items-end">
                  <div className="col-span-5">
                    {idx === 0 && <span className="text-xs">Descrição</span>}
                    {itensDoPedido.length > 0 ? (
                      <Select
                        value={item.pedido_item_id || "__livre__"}
                        onValueChange={(v) => {
                          const pedidoItem = itensDoPedido.find((pi) => pi.id === v);
                          updateItem(item._uid, 'pedido_item_id', v === "__livre__" ? "" : v);
                          if (pedidoItem) {
                            updateItem(item._uid, 'descricao', pedidoItem.descricao);
                            updateItem(item._uid, 'valor_unitario', Number(pedidoItem.valor_unitario) || 0);
                          }
                        }}
                      >
                        <SelectTrigger><SelectValue placeholder="Item do pedido" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__livre__">Outro item (sem vínculo)</SelectItem>
                          {itensDoPedido.map((pi) => (
                            <SelectItem key={pi.id} value={pi.id}>{pi.descricao}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <Input value={item.descricao} onChange={e => updateItem(item._uid, 'descricao', e.target.value)} placeholder="Nome do item" />
                    )}
                  </div>
                  <div className="col-span-2">
                    {idx === 0 && <span className="text-xs">Qtd</span>}
                    <Input type="number" min={1} value={item.quantidade} onChange={e => updateItem(item._uid, 'quantidade', parseInt(e.target.value, 10) || 1)} />
                  </div>
                  <div className="col-span-3">
                    {idx === 0 && <span className="text-xs">Valor Unit.</span>}
                    <Input type="number" min={0} step={0.01} value={item.valor_unitario} onChange={e => updateItem(item._uid, 'valor_unitario', parseFloat(e.target.value) || 0)} />
                  </div>
                  <div className="col-span-2 flex justify-end">
                    {form.itens.length > 1 && (
                      <Button variant="ghost" size="icon" onClick={() => removeItem(item._uid)} className="text-muted-foreground hover:text-destructive">
                        <X className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                  <div className="col-span-12 flex flex-wrap items-center gap-2 pt-1">
                    <label className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground cursor-pointer">
                      <Camera className="w-3.5 h-3.5" />
                      {item.fotos.length > 0 ? `${item.fotos.length} foto(s) do defeito` : "Fotos do defeito"}
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="sr-only"
                        aria-label="Fotos do defeito"
                        disabled={comprimindoFoto}
                        onChange={(e) => { adicionarFotosItem(item._uid, e.target.files); e.target.value = ''; }}
                      />
                    </label>
                    {item.fotos.map((foto, fidx) => (
                      <div key={fidx} className="relative group">
                        <FotoThumb foto={foto} alt={foto.name} />
                        <button
                          type="button"
                          onClick={() => removerFotoItemLocal(item._uid, fidx)}
                          className="absolute -top-1.5 -right-1.5 bg-destructive text-destructive-foreground rounded-full w-4 h-4 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <X className="w-2.5 h-2.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}

            </div>
            <div className="mt-2 text-right text-sm font-semibold text-foreground">
              Total: {formatCurrency(totalValue)}
            </div>
          </div>

          <div>
            <Label htmlFor="campo-devolucoesmodals-observacoes">Observações</Label>
            <Textarea id="campo-devolucoesmodals-observacoes" value={form.observacoes} onChange={e => setForm(f => ({ ...f, observacoes: e.target.value }))} placeholder="Observações adicionais..." rows={2} />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={handleSubmit} disabled={saving}>
            {saving ? "Criando..." : "Criar Devolução"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function DevolucaoDetailModal({ devolucao: devolucaoSelecionada, open, onClose }: { devolucao: Devolucao | null; open: boolean; onClose: () => void }) {
  const { devolucoes, updateStatus, atualizarRastreio, atualizarAceiteItens, uploadFotosItem, removerFotoItem } = useDevolucoes();
  const { itens: itensDevolucao, refetch: refetchItensDevolucao } = useDevolucaoItens(devolucaoSelecionada?.id);
  // A prop e um retrato do clique; a lista do hook e invalidada apos salvar o envio,
  // entao o modal reflete NF/rastreio gravados sem precisar fechar e reabrir.
  const devolucao = devolucoes.find(d => d.id === devolucaoSelecionada?.id) ?? devolucaoSelecionada;
  if (!devolucao) return null;

  const STATUS_MAP: Record<string, { label: string; color: string; icon: React.ElementType }> = {
    rascunho: { label: "Rascunho", color: "bg-muted text-muted-foreground", icon: Clock },
    solicitada: { label: "Solicitada", color: "bg-kpi-warning/20 text-kpi-warning", icon: Clock },
    aprovada: { label: "Aprovada", color: "bg-primary/20 text-primary", icon: Clock },
    em_transito: { label: "Em Trânsito", color: "bg-info/20 text-info", icon: Clock },
    recebida_fornecedor: { label: "Recebida", color: "bg-success/20 text-success", icon: Clock },
    credito_emitido: { label: "Crédito Emitido", color: "bg-violet-500/20 text-violet-400", icon: Clock },
    reposicao_enviada: { label: "Reposição Enviada", color: "bg-cyan-500/20 text-cyan-400", icon: Clock },
    concluida: { label: "Concluída", color: "bg-kpi-success/20 text-kpi-success", icon: Clock },
    rejeitada: { label: "Rejeitada", color: "bg-kpi-danger/20 text-kpi-danger", icon: Clock },
    cancelada: { label: "Cancelada", color: "bg-muted text-muted-foreground", icon: Clock },
  };

  const status = STATUS_MAP[devolucao.status];
  const StatusIcon = status?.icon || Clock;

  type ActionDef = { label: string; status: string; variant: "default" | "outline" | "destructive" };
  const transitions: Record<string, ActionDef[]> = {
    solicitada: [{ label: "Aprovar", status: "aprovada", variant: "default" }, { label: "Rejeitar", status: "rejeitada", variant: "destructive" }],
    aprovada: [{ label: "Marcar em Trânsito", status: "em_transito", variant: "default" }],
    em_transito: [{ label: "Confirmar Recebimento", status: "recebida_fornecedor", variant: "default" }],
    recebida_fornecedor: [
      { label: "Emitir Crédito", status: "credito_emitido", variant: "default" },
      { label: "Confirmar Reposição", status: "reposicao_enviada", variant: "default" },
      { label: "Concluir", status: "concluida", variant: "outline" },
    ],
    credito_emitido: [{ label: "Concluir", status: "concluida", variant: "default" }],
    reposicao_enviada: [{ label: "Concluir", status: "concluida", variant: "default" }],
    rejeitada: [{ label: "Reabrir", status: "solicitada", variant: "outline" }],
  };
  const actions = transitions[devolucao.status] || [];

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent aria-describedby="dialog-desc" className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <StatusIcon className="w-5 h-5" />
            {devolucao.numero}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Badge className={status?.color}>{status?.label}</Badge>
            <Badge variant="outline">{devolucao.tipo === 'troca' ? 'Troca' : devolucao.tipo === 'garantia' ? 'Garantia' : 'Devolução'}</Badge>
          </div>

          <div className="grid grid-cols-2 gap-3 text-sm">
            <div><span className="text-muted-foreground">Fornecedor:</span> <span className="font-medium">{devolucao.fornecedor?.nome_fantasia || devolucao.fornecedor?.razao_social || '—'}</span></div>
            <div><span className="text-muted-foreground">Pedido:</span> <span className="font-medium">{devolucao.pedido?.numero || '—'}</span></div>
            <div><span className="text-muted-foreground">Motivo:</span> <span className="font-medium">{MOTIVO_LABELS[devolucao.motivo as keyof typeof MOTIVO_LABELS] || devolucao.motivo}</span></div>
            <div><span className="text-muted-foreground">Resolução:</span> <span className="font-medium">{RESOLUCAO_LABELS[devolucao.resolucao as keyof typeof RESOLUCAO_LABELS] || devolucao.resolucao}</span></div>
            <div><span className="text-muted-foreground">Valor:</span> <span className="font-semibold text-primary">{formatCurrency(devolucao.valor_total || 0)}</span></div>
            <div><span className="text-muted-foreground">Data:</span> <span className="font-medium">{formatDate(devolucao.data_solicitacao)}</span></div>
          </div>

          {devolucao.motivo_detalhe && (
            <div className="p-3 bg-muted/50 rounded-lg text-sm">
              <p className="text-muted-foreground text-xs mb-1">Detalhes:</p>
              <p>{devolucao.motivo_detalhe}</p>
            </div>
          )}

          <DevolucaoRastreioSection devolucao={devolucao} onSalvar={atualizarRastreio} />

          <DevolucaoAceiteSection
            status={devolucao.status}
            valorPedido={devolucao.valor_total ?? 0}
            itens={itensDevolucao as unknown as Parameters<typeof DevolucaoAceiteSection>[0]["itens"]}
            onSalvar={async (itens) => {
              const salvo = await atualizarAceiteItens(devolucao.id, itens);
              if (salvo) refetchItensDevolucao();
              return salvo;
            }}
          />

          {itensDevolucao.length > 0 && (
            <div className="space-y-3">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Fotos do defeito (triagem)</p>
              {itensDevolucao.map((item) => (
                <div key={item.id} className="space-y-1.5">
                  <p className="text-xs text-muted-foreground">{item.descricao}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground cursor-pointer border border-dashed border-border rounded px-2 py-1">
                      <Camera className="w-3.5 h-3.5" />
                      Adicionar
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="sr-only"
                        aria-label="Adicionar fotos"
                        onChange={async (e) => {
                          const files = Array.from(e.target.files || []);
                          e.target.value = '';
                          if (files.length === 0) return;
                          await uploadFotosItem(item.id, devolucao.id, files);
                          refetchItensDevolucao();
                        }}
                      />
                    </label>
                    {((item.fotos as string[] | null) || []).map((caminho) => (
                      <FotoDevolucaoThumb
                        key={caminho}
                        caminho={caminho}
                        onRemover={async () => {
                          await removerFotoItem(item.id, devolucao.id, caminho);
                          refetchItensDevolucao();
                        }}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-2">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Timeline</p>
            <div className="space-y-1.5">
              {[
                { label: "Solicitação", date: devolucao.data_solicitacao },
                { label: "Aprovação", date: devolucao.data_aprovacao },
                { label: "Envio", date: devolucao.data_envio },
                { label: "Recebimento Fornecedor", date: devolucao.data_recebimento_fornecedor },
              ].map((step, i) => (
                <div key={i} className="flex items-center gap-2 text-sm">
                  <div className={`w-2 h-2 rounded-full ${step.date ? 'bg-kpi-success' : 'bg-border'}`} />
                  <span className={step.date ? 'text-foreground' : 'text-muted-foreground'}>{step.label}</span>
                  {step.date && <span className="text-xs text-muted-foreground ml-auto">{format(new Date(step.date), "dd/MM HH:mm")}</span>}
                </div>
              ))}
            </div>
          </div>

          {actions.length > 0 && (
            <div className="flex gap-2 pt-2">
              {actions.map(action => (
                <Button
                  key={action.status}
                  variant={action.variant}
                  size="sm"
                  onClick={async () => {
                    const aplicado = await updateStatus(devolucao.id, action.status);
                    if (aplicado) onClose();
                  }}
                  className="flex-1"
                >
                  {action.label}
                </Button>
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Miniatura de uma foto de defeito já salva — resolve a URL assinada do bucket privado sob demanda. */
function FotoDevolucaoThumb({ caminho, onRemover }: { caminho: string; onRemover: () => void }) {
  const [url, setUrl] = useState<string | null>(null);
  const [erro, setErro] = useState(false);

  useEffect(() => {
    let ativo = true;
    resolveStoredFileUrl('documentos', caminho)
      .then((resolved) => { if (ativo) setUrl(resolved); })
      .catch(() => { if (ativo) setErro(true); });
    return () => { ativo = false; };
  }, [caminho]);

  return (
    <div className="relative group">
      {erro ? (
        <div className="w-12 h-12 rounded border border-border flex items-center justify-center bg-muted">
          <ImageOff className="w-4 h-4 text-muted-foreground" />
        </div>
      ) : (
        <a href={url ?? undefined} target="_blank" rel="noreferrer">
          <img
            src={url ?? undefined}
            alt="Foto do defeito"
            className="w-12 h-12 object-cover rounded border border-border bg-muted"
          />
        </a>
      )}
      <button
        type="button"
        onClick={onRemover}
        className="absolute -top-1.5 -right-1.5 bg-destructive text-destructive-foreground rounded-full w-4 h-4 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
      >
        <X className="w-2.5 h-2.5" />
      </button>
    </div>
  );
}
