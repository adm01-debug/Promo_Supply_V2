import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/lib/feedbackToast";
import { TIPOS_ETAPA, validarGrafoParaAtivar, type TipoEtapa } from "@/lib/workflowEtapas";

type Props = {
  template: { id: string; name: string; tenant_id: string } | null;
  onClose: () => void;
};

const ESPACO_Y = 120;

const WorkflowEtapasDialog = ({ template, onClose }: Props) => {
  const queryClient = useQueryClient();
  const templateId = template?.id;
  const [label, setLabel] = useState("");
  const [tipo, setTipo] = useState<TipoEtapa>("approval");
  const [origem, setOrigem] = useState("");
  const [destino, setDestino] = useState("");
  const [condicao, setCondicao] = useState("");

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["workflow-grafo", templateId],
    enabled: !!templateId,
    queryFn: async () => {
      const [nos, arestas] = await Promise.all([
        supabase
          .from("workflow_nodes")
          .select("id, label, type, position_y")
          .eq("template_id", templateId!)
          .order("position_y", { ascending: true }),
        supabase
          .from("workflow_edges")
          .select("id, source_node_id, target_node_id, condition_expression")
          .eq("template_id", templateId!)
          .order("created_at", { ascending: true }),
      ]);
      if (nos.error) throw nos.error;
      if (arestas.error) throw arestas.error;
      return { nos: nos.data ?? [], arestas: arestas.data ?? [] };
    },
  });

  const nos = data?.nos ?? [];
  const arestas = data?.arestas ?? [];
  const nomeDe = (id: string) => nos.find((n) => n.id === id)?.label ?? "—";
  const problemas = validarGrafoParaAtivar(nos, arestas);

  const recarregar = () => queryClient.invalidateQueries({ queryKey: ["workflow-grafo", templateId] });
  const falhou = (e: { message: string }) => toast.error(e.message);

  const adicionarEtapa = async () => {
    if (!template || !label.trim()) {
      toast.error("Informe o nome da etapa.");
      return;
    }
    const { error: e } = await supabase.from("workflow_nodes").insert({
      template_id: template.id,
      tenant_id: template.tenant_id,
      label: label.trim(),
      type: tipo,
      position_x: 0,
      position_y: nos.length * ESPACO_Y,
    });
    if (e) return falhou(e);
    setLabel("");
    toast.success("Etapa adicionada.");
    recarregar();
  };

  const removerEtapa = async (id: string) => {
    const { error: e } = await supabase.from("workflow_nodes").delete().eq("id", id);
    if (e) return falhou(e);
    toast.success("Etapa removida (e as conexões dela).");
    recarregar();
  };

  const adicionarConexao = async () => {
    if (!template || !origem || !destino) {
      toast.error("Escolha a etapa de origem e a de destino.");
      return;
    }
    if (origem === destino) {
      toast.error("Origem e destino devem ser etapas diferentes.");
      return;
    }
    const { error: e } = await supabase.from("workflow_edges").insert({
      template_id: template.id,
      tenant_id: template.tenant_id,
      source_node_id: origem,
      target_node_id: destino,
      condition_expression: condicao.trim() || null,
    });
    if (e) return falhou(e);
    setCondicao("");
    toast.success("Conexão adicionada.");
    recarregar();
  };

  const removerConexao = async (id: string) => {
    const { error: e } = await supabase.from("workflow_edges").delete().eq("id", id);
    if (e) return falhou(e);
    toast.success("Conexão removida.");
    recarregar();
  };

  return (
    <Dialog open={template !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Etapas do workflow{template ? `: ${template.name}` : ""}</DialogTitle>
          <DialogDescription>
            O motor começa na etapa de Início e segue a conexão de saída dela. Para ativar o workflow é preciso
            exatamente um Início (com uma saída) e ao menos um Fim.
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="space-y-2" data-testid="etapas-carregando">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
          </div>
        ) : isError ? (
          <Alert variant="destructive">
            <AlertTitle>Não foi possível carregar as etapas</AlertTitle>
            <AlertDescription>{error?.message || "Erro desconhecido ao consultar o banco."}</AlertDescription>
          </Alert>
        ) : (
          <div className="space-y-6">
            {problemas.length > 0 && (
              <Alert data-testid="etapas-problemas">
                <AlertTitle>Ainda não pode ser ativado</AlertTitle>
                <AlertDescription>
                  <ul className="list-disc pl-4">
                    {problemas.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                </AlertDescription>
              </Alert>
            )}

            <section className="space-y-2">
              <h4 className="text-sm font-semibold">Etapas</h4>
              {nos.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhuma etapa. Adicione o Início para começar.</p>
              ) : (
                <ul className="space-y-1">
                  {nos.map((n) => (
                    <li key={n.id} className="flex items-center justify-between gap-2 rounded border px-3 py-2">
                      <span className="flex items-center gap-2 text-sm">
                        <Badge variant="outline">{TIPOS_ETAPA.find((t) => t.valor === n.type)?.rotulo ?? n.type}</Badge>
                        {n.label}
                      </span>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Remover etapa ${n.label}`}
                        onClick={() => removerEtapa(n.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex items-end gap-2">
                <div className="flex-1 space-y-1">
                  <Label htmlFor="etapa-label">Nova etapa</Label>
                  <Input id="etapa-label" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Ex.: Aprovação - coordinator" />
                </div>
                <div className="w-36 space-y-1">
                  <Label htmlFor="etapa-tipo">Tipo</Label>
                  <Select value={tipo} onValueChange={(v) => setTipo(v as TipoEtapa)}>
                    <SelectTrigger id="etapa-tipo"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {TIPOS_ETAPA.map((t) => (
                        <SelectItem key={t.valor} value={t.valor}>{t.rotulo}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button onClick={adicionarEtapa}>Adicionar</Button>
              </div>
            </section>

            <section className="space-y-2">
              <h4 className="text-sm font-semibold">Conexões</h4>
              {arestas.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhuma conexão.</p>
              ) : (
                <ul className="space-y-1">
                  {arestas.map((a) => (
                    <li key={a.id} className="flex items-center justify-between gap-2 rounded border px-3 py-2">
                      <span className="text-sm">
                        {nomeDe(a.source_node_id)} → {nomeDe(a.target_node_id)}
                        {a.condition_expression ? (
                          <span className="ml-2 text-xs text-muted-foreground">se {a.condition_expression}</span>
                        ) : null}
                      </span>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Remover conexão ${nomeDe(a.source_node_id)} para ${nomeDe(a.target_node_id)}`}
                        onClick={() => removerConexao(a.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="grid grid-cols-1 items-end gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
                <div className="space-y-1">
                  <Label htmlFor="aresta-origem">De</Label>
                  <Select value={origem} onValueChange={setOrigem}>
                    <SelectTrigger id="aresta-origem"><SelectValue placeholder="Origem" /></SelectTrigger>
                    <SelectContent>
                      {nos.map((n) => (
                        <SelectItem key={n.id} value={n.id}>{n.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="aresta-destino">Para</Label>
                  <Select value={destino} onValueChange={setDestino}>
                    <SelectTrigger id="aresta-destino"><SelectValue placeholder="Destino" /></SelectTrigger>
                    <SelectContent>
                      {nos.map((n) => (
                        <SelectItem key={n.id} value={n.id}>{n.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="aresta-condicao">Condição (opcional)</Label>
                  <Input id="aresta-condicao" value={condicao} onChange={(e) => setCondicao(e.target.value)} />
                </div>
                <Button onClick={adicionarConexao}>Conectar</Button>
              </div>
            </section>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Fechar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default WorkflowEtapasDialog;
