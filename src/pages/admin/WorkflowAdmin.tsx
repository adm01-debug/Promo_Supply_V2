import React, { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Play, Shield, Settings2, History, AlertTriangle, Clock, Plus, Pencil } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns/formatDistanceToNow";
import { ptBR } from "date-fns/locale/pt-BR";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/features/auth";
import { toast } from "@/lib/feedbackToast";
import { Constants, type Database } from "@/integrations/supabase/types";
import { calcularSlaMedioHoras, formatarHoras } from "@/lib/workflowSla";
import { validarGrafoParaAtivar } from "@/lib/workflowEtapas";
import WorkflowEtapasDialog from "./WorkflowEtapasDialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

type WorkflowTemplate = Database["public"]["Tables"]["workflow_templates"]["Row"];
type SodRule = Database["public"]["Tables"]["workflow_sod_rules"]["Row"];
type WorkflowInstanceRow = Database["public"]["Tables"]["workflow_instances"]["Row"];
type MonitoringInstance = Pick<
  WorkflowInstanceRow,
  "id" | "status" | "entity_type" | "entity_id" | "started_at" | "template_id" | "current_node_id" | "tenant_id"
> & {
  template: { name: string } | null;
  node: { label: string } | null;
};
type MonitoringPage = { linhas: MonitoringInstance[]; total: number | null };

// Recorte: a tela busca as instancias em aberto MAIS ANTIGAS (as travadas) e
// declara o corte comparando com o count exato devolvido pelo PostgREST.
const LIMITE_INSTANCIAS = 100;

const WorkflowAdmin = () => {
  const navigate = useNavigate();
  const { tenantId } = useAuth();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("templates");

  // Dialog de Novo/Editar Workflow
  const [templateDialog, setTemplateDialog] = useState<"new" | "edit" | null>(null);
  const [editingTemplate, setEditingTemplate] = useState<WorkflowTemplate | null>(null);
  const [templateName, setTemplateName] = useState("");
  const [templateDescription, setTemplateDescription] = useState("");
  const [templateTrigger, setTemplateTrigger] = useState("request_created");
  const [templateActive, setTemplateActive] = useState(true);
  const [etapasTemplate, setEtapasTemplate] = useState<WorkflowTemplate | null>(null);
  const [instanciaParaCancelar, setInstanciaParaCancelar] = useState<MonitoringInstance | null>(null);

  type AppRole = Database["public"]["Enums"]["app_role"];
  const APP_ROLES: readonly AppRole[] = Constants.public.Enums.app_role;

  // Dialog de Adicionar/Editar Regra SoD
  const [ruleDialog, setRuleDialog] = useState<"new" | "edit" | null>(null);
  const [editingRule, setEditingRule] = useState<SodRule | null>(null);
  const [ruleName, setRuleName] = useState("");
  const [ruleDescription, setRuleDescription] = useState("");
  const [ruleRoles, setRuleRoles] = useState<AppRole[]>([]);
  const [ruleSeverity, setRuleSeverity] = useState("high");
  const [ruleActive, setRuleActive] = useState(true);

  const openTemplateDialog = (mode: "new" | "edit", t?: WorkflowTemplate) => {
    setTemplateDialog(mode);
    setEditingTemplate(t ?? null);
    setTemplateName(t?.name ?? "");
    setTemplateDescription(t?.description ?? "");
    setTemplateTrigger(t?.trigger_type ?? "request_created");
    setTemplateActive(t?.is_active ?? false);
  };

  const openRuleDialog = (mode: "new" | "edit", r?: SodRule) => {
    setRuleDialog(mode);
    setEditingRule(r ?? null);
    setRuleName(r?.name ?? "");
    setRuleDescription(r?.description ?? "");
    setRuleRoles(r?.incompatible_roles ?? []);
    setRuleSeverity(r?.severity ?? "high");
    setRuleActive(r?.is_active ?? true);
  };

  const saveTemplate = async () => {
    if (!templateName.trim() || !tenantId) {
      toast.error("Informe um nome e esteja autenticado.");
      return;
    }
    // O motor aborta sem no 'start' (workflow-engine/index.ts): so ativa template com grafo valido.
    const ativando = templateActive && (templateDialog === "new" || !editingTemplate?.is_active);
    if (ativando) {
      if (templateDialog === "new") {
        toast.error("Um workflow novo nasce sem etapas: salve como Inativo, monte as etapas e depois ative.");
        return;
      }
      const [nos, arestas] = await Promise.all([
        supabase.from("workflow_nodes").select("id, type").eq("template_id", editingTemplate!.id),
        supabase.from("workflow_edges").select("source_node_id, target_node_id").eq("template_id", editingTemplate!.id),
      ]);
      const erroGrafo = nos.error ?? arestas.error;
      if (erroGrafo) {
        toast.error(erroGrafo.message);
        return;
      }
      const problemas = validarGrafoParaAtivar(nos.data ?? [], arestas.data ?? []);
      if (problemas.length > 0) {
        toast.error(`Não dá para ativar: ${problemas[0]} Ajuste em Etapas.`);
        return;
      }
    }
    const payload = {
      name: templateName.trim(),
      description: templateDescription.trim(),
      trigger_type: templateTrigger,
      is_active: templateActive,
      version: templateDialog === "edit" ? (editingTemplate?.version ?? 1) : 1,
      config: editingTemplate?.config ?? {},
      tenant_id: tenantId,
    };
    const { error } = templateDialog === "edit"
      ? await supabase.from("workflow_templates").update(payload).eq("id", editingTemplate!.id)
      : await supabase.from("workflow_templates").insert(payload);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(templateDialog === "edit" ? "Workflow atualizado." : "Workflow criado.");
    queryClient.invalidateQueries({ queryKey: ["workflow-templates"] });
    setTemplateDialog(null);
  };

  const cancelarInstancia = async () => {
    const inst = instanciaParaCancelar;
    if (!inst) return;
    setInstanciaParaCancelar(null);
    // Filtra por status em aberto: nao sobrescreve instancia que concluiu/falhou entre a listagem e o clique.
    const { data, error } = await supabase
      .from("workflow_instances")
      .update({ status: "cancelled" })
      .eq("id", inst.id)
      .in("status", ["running", "pending"])
      .select("id");
    if (error) {
      toast.error(error.message);
      return;
    }
    if (!data || data.length === 0) {
      toast.error("A instância não está mais em aberto (ou você não tem permissão para cancelá-la).");
    } else {
      toast.success("Instância cancelada.");
      await supabase.from("workflow_logs").insert({
        instance_id: inst.id,
        tenant_id: inst.tenant_id,
        node_id: inst.current_node_id,
        event_type: "cancelled",
        message: "Instância cancelada manualmente no painel de workflows",
      });
    }
    queryClient.invalidateQueries({ queryKey: ["workflow-instances"] });
  };

  const saveRule = async () => {
    if (!ruleName.trim() || ruleRoles.length === 0 || !tenantId) {
      toast.error("Informe nome e pelo menos um role em conflito.");
      return;
    }
    const payload = {
      name: ruleName.trim(),
      description: ruleDescription.trim(),
      incompatible_roles: ruleRoles,
      severity: ruleSeverity,
      is_active: ruleActive,
      tenant_id: tenantId,
    };
    const { error } = ruleDialog === "edit"
      ? await supabase.from("workflow_sod_rules").update(payload).eq("id", editingRule!.id)
      : await supabase.from("workflow_sod_rules").insert(payload);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(ruleDialog === "edit" ? "Regra atualizada." : "Regra criada.");
    queryClient.invalidateQueries({ queryKey: ["workflow-sod-rules"] });
    setRuleDialog(null);
  };

  const { data: templates, isLoading: loadingTemplates } = useQuery({
    queryKey: ["workflow-templates"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("workflow_templates")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  const { data: sodRules, isLoading: loadingSod } = useQuery({
    queryKey: ["workflow-sod-rules"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("workflow_sod_rules")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  // Monitoramento: instancias em aberto de workflow_instances. Escopo de leitura e o
  // GRUPO DE TENANTS (organizacao), nao o tenant: policy de SELECT
  // workflow_instances_select_grupo = tenant_in_my_group(tenant_id), e
  // tenant_in_my_group compara tenants.organization_id com get_user_grupo_id()
  // (pg_get_functiondef no projeto lmypcdfsrgfftzhxawao, 02/12/2026).
  const {
    data: instances,
    isLoading: loadingInstances,
    isError: instancesFailed,
    error: instancesError,
  } = useQuery({
    queryKey: ["workflow-instances", "monitoring"],
    enabled: activeTab === "monitoring",
    refetchInterval: 30_000,
    queryFn: async (): Promise<MonitoringPage> => {
      const { data, error, count } = await supabase
        .from("workflow_instances")
        .select(
          "id, status, entity_type, entity_id, started_at, template_id, current_node_id, tenant_id, template:workflow_templates(name), node:workflow_nodes(label)",
          { count: "exact" },
        )
        .in("status", ["running", "pending"])
        .order("started_at", { ascending: true })
        .limit(LIMITE_INSTANCIAS);
      if (error) throw error;
      return { linhas: data ?? [], total: count ?? null };
    },
  });

  const linhasInstancias = React.useMemo(() => instances?.linhas ?? [], [instances]);
  const totalAbertas = instances?.total ?? null;
  const recorteAtivo = totalAbertas !== null && totalAbertas > linhasInstancias.length;

  // Fila atual por etapa: contagem das instancias em aberto por no atual. A chave e
  // current_node_id (unico por template), nunca node.label - no banco oficial o mesmo
  // label se repete em varios templates ("Envio pelo solicitante" em 5, "Inicio" em 5,
  // "Aprovacao - coordinator" em 3), e agrupar por label somaria fluxos diferentes.
  // Nao ha duracao por ETAPA: o motor so grava node_entry no inicio da instancia
  // (supabase/functions/workflow-engine/index.ts:91), sem evento de saida de no - por
  // isso a linha de apoio fala de started_at da INSTANCIA, nao de tempo na etapa.
  const filaPorEtapa = React.useMemo(() => {
    const grupos = new Map<
      string,
      { chave: string; etapa: string; workflow: string; total: number; maisAntigaIniciada: string }
    >();
    for (const inst of linhasInstancias) {
      const chave = inst.current_node_id ?? `sem-no:${inst.template_id}`;
      const atual = grupos.get(chave);
      if (!atual) {
        grupos.set(chave, {
          chave,
          etapa: inst.node?.label ?? "Etapa não definida (sem nó atual)",
          workflow: inst.template?.name ?? "Workflow não identificado",
          total: 1,
          maisAntigaIniciada: inst.started_at,
        });
      } else {
        atual.total += 1;
        if (inst.started_at < atual.maisAntigaIniciada) atual.maisAntigaIniciada = inst.started_at;
      }
    }
    return [...grupos.values()].sort((a, b) => b.total - a.total).slice(0, 5);
  }, [linhasInstancias]);

  // KPI "SLA de Aprovacao": tempo medio entre abertura e conclusao das instancias.
  // A tabela workflow_instances nao e filtrada por estado do workflow, entao a leitura
  // e barata e independe da aba aberta.
  const { data: instanciasConcluidas } = useQuery({
    queryKey: ["workflow-instances", "sla-concluidas"],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("workflow_instances")
        .select("started_at, completed_at")
        .not("completed_at", "is", null)
        .order("completed_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return data ?? [];
    },
  });

  const slaMedioHoras = React.useMemo(
    () => calcularSlaMedioHoras(instanciasConcluidas ?? []),
    [instanciasConcluidas],
  );

  // KPI "Violacoes Bloqueadas": nao existe tabela de violacao no banco. O sinal
  // persistido e o log de auditoria gravado por useApprovalWorkflow ao recusar a
  // aprovacao de quem criou a solicitacao (action_type 'block').
  const MARCACAO_VIOLACAO_SOD = "SoD Violation";
  const [violacoesBloqueadas, setViolacoesBloqueadas] = useState<number | null>(null);
  const [violacoesFalharam, setViolacoesFalharam] = useState(false);

  useEffect(() => {
    let cancelado = false;
    void supabase
      .from("audit_logs")
      .select("id", { count: "exact", head: true })
      .eq("action_type", "block")
      .eq("entity_type", "configuracao")
      .ilike("entity_description", `%${MARCACAO_VIOLACAO_SOD}%`)
      .then(({ count, error }) => {
        if (cancelado) return;
        if (error) {
          setViolacoesFalharam(true);
          return;
        }
        setViolacoesBloqueadas(count ?? 0);
      });
    return () => {
      cancelado = true;
    };
  }, []);

  // PostgrestError nao e instancia de Error: le a mensagem do objeto para nao perder o motivo real.
  const erroInstancias = instancesError?.message || "Erro desconhecido ao consultar o banco.";

  const instanciasSkeleton = (
    <div className="space-y-2" data-testid="monitoramento-carregando">
      <Skeleton className="h-9 w-full" />
      <Skeleton className="h-9 w-full" />
      <Skeleton className="h-9 w-5/6" />
    </div>
  );

  const alertaErroInstancias = (
    <Alert variant="destructive">
      <AlertTriangle className="h-4 w-4" />
      <AlertTitle>Não foi possível carregar as instâncias</AlertTitle>
      <AlertDescription>{erroInstancias}</AlertDescription>
    </Alert>
  );

  const desde = (iso: string) => formatDistanceToNow(new Date(iso), { addSuffix: true, locale: ptBR });

  return (
    
      <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Workflow & Compliance</h1>
          <p className="text-muted-foreground">
            Gestão de fluxos de aprovação no-code e regras de Segregação de Funções (SoD).
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="gap-2" onClick={() => navigate("/auditoria")}>
            <History className="h-4 w-4" /> Logs de Auditoria
          </Button>
          <Button className="gap-2" onClick={() => openTemplateDialog("new")}>
            <Settings2 className="h-4 w-4" /> Novo Workflow
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Workflows Ativos</CardTitle>
            <Play className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{templates?.length || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Regras de SoD</CardTitle>
            <Shield className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{sodRules?.length || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Violações Bloqueadas</CardTitle>
            <AlertTriangle className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {violacoesFalharam ? "indisponível" : (violacoesBloqueadas ?? "…")}
            </div>
            <p className="text-xs text-muted-foreground">Tentativas de aprovação recusadas pela regra de SoD</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">SLA de Aprovação</CardTitle>
            <Clock className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {slaMedioHoras === null ? "sem histórico" : formatarHoras(slaMedioHoras)}
            </div>
            <p className="text-xs text-muted-foreground">
              {slaMedioHoras === null
                ? "Nenhuma instância concluída ainda"
                : "Média entre abertura e conclusão das instâncias"}
            </p>
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList>
          <TabsTrigger value="templates">Templates de Workflow</TabsTrigger>
          <TabsTrigger value="sod">Regras de SoD</TabsTrigger>
          <TabsTrigger value="monitoring">Monitoramento Realtime</TabsTrigger>
        </TabsList>

        <TabsContent value="templates" className="space-y-4">
          <Alert>
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>Estes modelos ainda não são executados</AlertTitle>
            <AlertDescription>
              Nenhuma solicitação, cotação ou pedido inicia um destes fluxos: cadastrar ou ativar um modelo aqui
              não muda quem aprova. O que vale: abaixo do piso de alçada a solicitação é aprovada automaticamente;
              acima dele, o fluxo leva o gestor do centro de custo e os aprovadores da faixa do valor, e é decidido
              na tela Aprovações. Sem fluxo aberto, admin ou coordenador decide em Solicitações ou no Kanban.
            </AlertDescription>
          </Alert>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Fluxos de Processos</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nome</TableHead>
                    <TableHead>Gatilho (Trigger)</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Versão</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {templates?.map((t) => (
                    <TableRow key={t.id}>
                      <TableCell className="font-medium">{t.name}</TableCell>
                      <TableCell>
                        <Badge variant="secondary">{t.trigger_type}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={t.is_active ? "default" : "secondary"}>
                          {t.is_active ? "Ativo" : "Inativo"}
                        </Badge>
                      </TableCell>
                      <TableCell>v{t.version}</TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="sm" onClick={() => setEtapasTemplate(t)}>Etapas</Button>
                        <Button variant="ghost" size="sm" onClick={() => openTemplateDialog("edit", t)}>Configurar</Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  {templates?.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                        Nenhum workflow configurado.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sod" className="space-y-4">
          <Alert>
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>Estas regras não são cobradas pelo sistema</AlertTitle>
            <AlertDescription>
              A matriz abaixo é só um registro: nenhuma aprovação a consulta, mesmo com a regra marcada como Ativa.
              Na tela Aprovações, quem criou a solicitação não pode aprová-la. Sem fluxo aberto, na decisão feita
              em Solicitações ou no Kanban, esse bloqueio não existe.
            </AlertDescription>
          </Alert>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Matriz de Segregação de Funções</CardTitle>
              <Button size="sm" variant="outline" className="gap-2" onClick={() => openRuleDialog("new")}>
                <Shield className="h-4 w-4" /> Adicionar Regra
              </Button>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Regra</TableHead>
                    <TableHead>Conflito de Roles</TableHead>
                    <TableHead>Severidade</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sodRules?.map((rule) => (
                    <TableRow key={rule.id}>
                      <TableCell className="font-medium">{rule.name}</TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          {rule.incompatible_roles.map((role: string) => (
                            <Badge key={role} variant="outline">{role}</Badge>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={rule.severity === "critical" ? "destructive" : "outline"}>
                          {rule.severity}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={rule.is_active ? "default" : "secondary"}>
                          {rule.is_active ? "Ativa" : "Inativa"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="sm" onClick={() => openRuleDialog("edit", rule)}>Editar</Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  {sodRules?.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                        Nenhuma regra de SoD definida.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="monitoring">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Instâncias em Aberto</CardTitle>
                <CardDescription>
                  Lido de <code className="font-mono">workflow_instances</code> com{" "}
                  <code className="font-mono">status</code> <code className="font-mono">running</code> ou{" "}
                  <code className="font-mono">pending</code> — concluídas, falhas e canceladas não entram aqui.
                  Escopo da RLS: o <strong>grupo de tenants</strong> (organização) da sua conta, não só o seu
                  tenant. Ordenado da mais antiga para a mais nova. Atualiza a cada 30s.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {loadingInstances ? (
                  instanciasSkeleton
                ) : instancesFailed ? (
                  alertaErroInstancias
                ) : linhasInstancias.length === 0 ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">
                    Nenhuma instância em aberto no grupo de tenants da sua conta.
                  </p>
                ) : (
                  <div className="max-h-[300px] overflow-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Entidade</TableHead>
                          <TableHead>Workflow</TableHead>
                          <TableHead>Etapa atual</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Iniciada</TableHead>
                          <TableHead className="text-right">Ações</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {linhasInstancias.map((inst) => (
                          <TableRow key={inst.id}>
                            <TableCell className="font-medium">{inst.entity_type}</TableCell>
                            <TableCell>{inst.template?.name ?? "—"}</TableCell>
                            <TableCell>{inst.node?.label ?? "—"}</TableCell>
                            <TableCell>
                              <Badge variant={inst.status === "pending" ? "secondary" : "default"}>
                                {inst.status}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-muted-foreground">{desde(inst.started_at)}</TableCell>
                            <TableCell className="text-right">
                              <Button variant="ghost" size="sm" onClick={() => setInstanciaParaCancelar(inst)}>
                                Cancelar
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
                {!loadingInstances && !instancesFailed && totalAbertas !== null && (
                  <p className="pt-3 text-xs text-muted-foreground" data-testid="recorte-instancias">
                    {recorteAtivo
                      ? `Mostrando as ${linhasInstancias.length} mais antigas de ${totalAbertas} instâncias em aberto.`
                      : `Mostrando todas as ${totalAbertas} instâncias em aberto.`}
                  </p>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Top Gargalos de Processo</CardTitle>
                <CardDescription>
                  Onde as instâncias em aberto estão agora, agrupadas pelo nó atual (
                  <code className="font-mono">current_node_id</code>) das mesmas linhas de{" "}
                  <code className="font-mono">workflow_instances</code> — as 5 maiores filas.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {loadingInstances ? (
                  instanciasSkeleton
                ) : instancesFailed ? (
                  alertaErroInstancias
                ) : filaPorEtapa.length === 0 ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">
                    Nenhuma instância em aberto — sem fila para medir.
                  </p>
                ) : (
                  <>
                    <ul className="space-y-3">
                      {filaPorEtapa.map((etapa) => (
                        <li key={etapa.chave} className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium">{etapa.etapa}</p>
                            <p className="truncate text-xs text-muted-foreground">{etapa.workflow}</p>
                            <p className="text-xs text-muted-foreground">
                              instância mais antiga desta etapa iniciada {desde(etapa.maisAntigaIniciada)}
                            </p>
                          </div>
                          <Badge variant="outline">{etapa.total}</Badge>
                        </li>
                      ))}
                    </ul>
                    {recorteAtivo && (
                      <p className="text-xs text-muted-foreground" data-testid="recorte-fila">
                        Contagem feita sobre as {linhasInstancias.length} instâncias em aberto mais antigas de{" "}
                        {totalAbertas}: a fila real de cada etapa pode ser maior.
                      </p>
                    )}
                  </>
                )}
                <Alert>
                  <AlertTriangle className="h-4 w-4" />
                  <AlertTitle>Tempo médio por etapa indisponível</AlertTitle>
                  <AlertDescription>
                    O motor só registra a entrada no nó inicial (<code className="font-mono">node_entry</code> em{" "}
                    <code className="font-mono">workflow_logs</code>) e não grava a saída de cada etapa, então não
                    existe duração para calcular. Por isso o quadro mostra a fila atual por etapa e a data de
                    início da <strong>instância</strong> — que não é o tempo parado na etapa.
                  </AlertDescription>
                </Alert>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      <WorkflowEtapasDialog template={etapasTemplate} onClose={() => setEtapasTemplate(null)} />

      <AlertDialog open={instanciaParaCancelar !== null} onOpenChange={(o) => !o && setInstanciaParaCancelar(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancelar esta instância?</AlertDialogTitle>
            <AlertDialogDescription>
              A instância de {instanciaParaCancelar?.template?.name ?? "workflow"} ({instanciaParaCancelar?.entity_type})
              passa para “cancelled” e o fluxo para de andar. Isso não pode ser desfeito por esta tela.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction onClick={cancelarInstancia}>Cancelar instância</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Dialog Novo/Editar Workflow */}
      <Dialog open={templateDialog !== null} onOpenChange={(o) => !o && setTemplateDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{templateDialog === "edit" ? "Configurar Workflow" : "Novo Workflow"}</DialogTitle>
            <DialogDescription>
              Defina o gatilho e o estado do fluxo de aprovação.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="wf-name">Nome</Label>
              <Input id="wf-name" value={templateName} onChange={(e) => setTemplateName(e.target.value)} placeholder="Ex.: Aprovação de Cotação Urgente" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="wf-desc">Descrição</Label>
              <Input id="wf-desc" value={templateDescription} onChange={(e) => setTemplateDescription(e.target.value)} placeholder="Para que serve este fluxo?" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="wf-trigger">Gatilho</Label>
              <Select value={templateTrigger} onValueChange={setTemplateTrigger}>
                <SelectTrigger id="wf-trigger"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["request_created", "request_threshold_exceeded", "cotacao_urgente", "pedido_criado", "solicitacao_criada", "fornecedor_novo", "sourcing_project_started"].map((t) => (
                    <SelectItem key={t} value={t}>{t}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="wf-active">Status</Label>
              <Select value={templateActive ? "Ativo" : "Inativo"} onValueChange={(v) => setTemplateActive(v === "Ativo")}>
                <SelectTrigger id="wf-active"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Ativo">Ativo</SelectItem>
                  <SelectItem value="Inativo">Inativo</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {templateDialog === "edit" && editingTemplate && (
              <div className="text-sm text-muted-foreground">Versão atual: v{editingTemplate.version}</div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTemplateDialog(null)}>Cancelar</Button>
            <Button onClick={saveTemplate}>Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Adicionar/Editar Regra SoD */}
      <Dialog open={ruleDialog !== null} onOpenChange={(o) => !o && setRuleDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{ruleDialog === "edit" ? "Editar Regra de SoD" : "Adicionar Regra de SoD"}</DialogTitle>
            <DialogDescription>
              Quais roles não podem coexistir no mesmo fluxo de aprovação?
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="sod-name">Nome</Label>
              <Input id="sod-name" value={ruleName} onChange={(e) => setRuleName(e.target.value)} placeholder="Ex.: Finanças não libera compras" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="sod-desc">Descrição</Label>
              <Input id="sod-desc" value={ruleDescription} onChange={(e) => setRuleDescription(e.target.value)} placeholder="Qual conflito esta regra impede?" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="sod-roles">Roles incompatíveis (adicione um por vez)</Label>
              <Select
                value=""
                onValueChange={(role) => {
                  const r = role as AppRole;
                  if (!ruleRoles.includes(r)) setRuleRoles([...ruleRoles, r]);
                }}
              >
                <SelectTrigger id="sod-roles"><SelectValue placeholder="Selecione um role…" /></SelectTrigger>
                <SelectContent>
                  {APP_ROLES
                    .filter((r) => !ruleRoles.includes(r))
                    .map((r) => (
                      <SelectItem key={r} value={r}>{r}</SelectItem>
                    ))}
                </SelectContent>
              </Select>
              <div className="flex gap-1">
                {ruleRoles.map((role) => (
                  <Badge
                    key={role}
                    variant="outline"
                    className="cursor-pointer"
                    onClick={() => setRuleRoles(ruleRoles.filter((r) => r !== role))}
                  >
                    {role} ✕
                  </Badge>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="sod-severity">Severidade</Label>
              <Select value={ruleSeverity} onValueChange={setRuleSeverity}>
                <SelectTrigger id="sod-severity"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="high">high</SelectItem>
                  <SelectItem value="medium">medium</SelectItem>
                  <SelectItem value="critical">critical</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="sod-active">Status</Label>
              <Select value={ruleActive ? "Ativa" : "Inativa"} onValueChange={(v) => setRuleActive(v === "Ativa")}>
                <SelectTrigger id="sod-active"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Ativa">Ativa</SelectItem>
                  <SelectItem value="Inativa">Inativa</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRuleDialog(null)}>Cancelar</Button>
            <Button onClick={saveRule}>Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      </div>
    
  );
};

export default WorkflowAdmin;
