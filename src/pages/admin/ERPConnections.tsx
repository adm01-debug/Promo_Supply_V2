import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";
import {
  Database,
  Plus,
  Settings2,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  History,
  ExternalLink,
  ArrowRightLeft,
  Activity,
  Trash2,
  KeyRound,
  FileText,
  X
} from 'lucide-react';
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/lib/feedbackToast";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/features/auth";
import { cn } from "@/lib/utils";
import { mensagemDeErroDaEdge } from "@/lib/invokeEdge";
import { ConnectionStatus, SyncStatus } from "@/components/ui/indicators/MiscIndicators";
import { HealthCheck } from "@/components/ui/indicators/StepAndHealth";
import { saudeDasConexoes } from "@/pages/admin/erpSaudeConexoes";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogFooter, AlertDialogTitle, AlertDialogDescription, AlertDialogAction, AlertDialogCancel } from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { useState } from "react";
import type { Database as SupabaseDatabase } from "@/integrations/supabase/types";

type ERPConnection = SupabaseDatabase['public']['Tables']['erp_connections']['Row'];
type ERPSyncLog = SupabaseDatabase['public']['Tables']['erp_sync_log']['Row'];

const ERP_TYPES = [
  { value: 'sap_s4', label: 'SAP S/4HANA' },
  { value: 'totvs_protheus', label: 'TOTVS Protheus' },
  { value: 'totvs_datasul', label: 'TOTVS Datasul' },
  { value: 'oracle_ebs', label: 'Oracle EBS' },
  { value: 'custom', label: 'Personalizado' },
] as const;

const AUTH_TYPES = [
  { value: 'basic', label: 'Basic Auth' },
  { value: 'oauth2', label: 'OAuth 2.0' },
  { value: 'apikey', label: 'API Key' },
  { value: 'token', label: 'Bearer Token' },
] as const;

interface ERPForm {
  erp_type: string;
  base_url: string;
  auth_type: string;
  secret: string;
  is_active: boolean;
}

const emptyForm: ERPForm = {
  erp_type: 'sap_s4',
  base_url: '',
  auth_type: 'basic',
  secret: '',
  is_active: true,
};

const ERP_DIRECTIONS: Record<string, string> = {
  inbound: 'ERP -> Promo Supply',
  outbound: 'Promo Supply -> ERP',
};

const ERPConnections = () => {
  const { tenantId, organizationId } = useAuth();
  const queryClient = useQueryClient();
  const tenant = tenantId ?? organizationId;

  const { data: connections, isLoading } = useQuery({
    queryKey: ['erp-connections'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('erp_connections')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data as ERPConnection[];
    }
  });

  const { data: logs } = useQuery({
    queryKey: ['erp-sync-logs'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('erp_sync_log')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(10);
      if (error) throw error;
      return data as ERPSyncLog[];
    }
  });

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ERPConnection | null>(null);
  const [form, setForm] = useState<ERPForm>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [logsOpen, setLogsOpen] = useState(false);
  const [docsOpen, setDocsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsConn, setSettingsConn] = useState<ERPConnection | null>(null);
  const [settingsJson, setSettingsJson] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ERPConnection | null>(null);
  const [deleting, setDeleting] = useState(false);

  const encrypt = async (plain: string): Promise<string> => {
    const { data, error } = await supabase.functions.invoke('erp-credential-encrypt', {
      body: { secret: plain },
    });
    if (error) throw new Error(await mensagemDeErroDaEdge(error, "Falha ao cifrar a credencial."));
    const encrypted = (data as { data?: { encrypted?: string } })?.data?.encrypted as string | undefined;
    if (!encrypted) throw new Error("Resposta vazia da edge de cifra");
    return encrypted;
  };

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setFormOpen(true);
  };

  const openEdit = (conn: ERPConnection) => {
    setEditing(conn);
    setForm({
      erp_type: conn.erp_type,
      base_url: conn.base_url,
      auth_type: conn.auth_type,
      secret: '',
      is_active: conn.is_active,
    });
    setFormOpen(true);
  };

  const openSettings = (conn: ERPConnection) => {
    setSettingsConn(conn);
    setSettingsJson(JSON.stringify(conn.settings ?? {}, null, 2));
    setSettingsOpen(true);
  };

  const handleSave = async () => {
    if (!form.base_url.trim()) {
      toast.error("Informe a URL base do ERP");
      return;
    }
    if (!editing && !form.secret.trim()) {
      toast.error("Informe a credencial de acesso");
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        const patch: Partial<ERPConnection> = {
          erp_type: form.erp_type,
          base_url: form.base_url.trim(),
          auth_type: form.auth_type,
          is_active: form.is_active,
        };
        if (form.secret.trim()) {
          patch.credentials_encrypted = await encrypt(form.secret.trim());
        }
        const { error } = await supabase
          .from('erp_connections')
          .update(patch)
          .eq('id', editing.id);
        if (error) throw error;
        toast.success("Conexão ERP atualizada");
      } else {
        const encrypted = await encrypt(form.secret.trim());
        const { error } = await supabase
          .from('erp_connections')
          .insert({
            tenant_id: tenant ?? '',
            erp_type: form.erp_type,
            base_url: form.base_url.trim(),
            auth_type: form.auth_type,
            credentials_encrypted: encrypted,
            is_active: form.is_active,
            settings: {},
          });
        if (error) throw error;
        toast.success("Conexão ERP criada");
      }
      setFormOpen(false);
      queryClient.invalidateQueries({ queryKey: ['erp-connections'] });
    } catch (err) {
      toast.error("Erro ao salvar conexão: " + (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (conn: ERPConnection) => {
    const { error } = await supabase
      .from('erp_connections')
      .update({ is_active: !conn.is_active })
      .eq('id', conn.id);
    if (error) {
      toast.error("Erro ao alterar status: " + error.message);
      return;
    }
    toast.success(conn.is_active ? "Conexão desativada" : "Conexão ativada");
    queryClient.invalidateQueries({ queryKey: ['erp-connections'] });
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const { error } = await supabase
        .from('erp_connections')
        .delete()
        .eq('id', deleteTarget.id);
      if (error) throw error;
      toast.success("Conexão excluída");
      setDeleteTarget(null);
      queryClient.invalidateQueries({ queryKey: ['erp-connections'] });
    } catch (err) {
      toast.error("Erro ao excluir conexão: " + (err as Error).message);
    } finally {
      setDeleting(false);
    }
  };

  const handleSaveSettings = async () => {
    let parsed: Record<string, unknown>;
    try {
      parsed = settingsJson.trim() ? JSON.parse(settingsJson) : {};
      if (Array.isArray(parsed) || parsed === null || typeof parsed !== 'object') {
        throw new Error('settings deve ser um objeto JSON');
      }
    } catch (err) {
      toast.error("JSON inválido: " + (err as Error).message);
      return;
    }
    if (!settingsConn) return;
    setSavingSettings(true);
    try {
      const { error } = await supabase
        .from('erp_connections')
        .update({ settings: parsed as ERPConnection['settings'] })
        .eq('id', settingsConn.id);
      if (error) throw error;
      toast.success("Campos de mapeamento salvos");
      setSettingsOpen(false);
      queryClient.invalidateQueries({ queryKey: ['erp-connections'] });
    } catch (err) {
      toast.error("Erro ao salvar campos: " + (err as Error).message);
    } finally {
      setSavingSettings(false);
    }
  };

  // `useMutation` nao expoe as variaveis em andamento para a linha; guardar o
  // id da conexao em curso permite mostrar "Sincronizando..." so nela.
  const [sincronizandoId, setSincronizandoId] = useState<string | null>(null);

  const syncMutation = useMutation({
    onMutate: ({ connectionId }: { connectionId: string; entity: string }) => {
      setSincronizandoId(connectionId);
    },
    onSettled: () => setSincronizandoId(null),
    mutationFn: async ({ connectionId, entity }: { connectionId: string, entity: string }) => {
      // M-02: tenant agora é resolvido no servidor a partir do JWT (user_tenants).
      const { data, error } = await supabase.functions.invoke('erp-sync', {
        body: { action: 'pull', connectionId, entity },
      });
      if (error) throw new Error(await mensagemDeErroDaEdge(error, "Falha ao iniciar a sincronização."));
      // A edge devolve `status: 'failed'` com HTTP 422 quando a conexao nao
      // tem endpoint configurado ou o ERP recusa a chamada. `functions-js` so
      // falha em nao-2xx, entao o guard abaixo evita toast verde de sucesso
      // sobre uma sincronizacao que nao importou nada.
      const resultado = data as { status?: string | null; message?: string | null } | null;
      if (resultado?.status && !['success', 'ok', 'completed'].includes(resultado.status)) {
        throw new Error(resultado.message || `Sincronização não executada (status '${resultado.status}').`);
      }
      return data;
    },
    onSuccess: (data) => {
      const lidos = (data as { imported?: number } | null)?.imported;
      const quantos = lidos === undefined ? 'registros' : `${lidos} registro(s)`;
      toast.success(`Leitura concluída: ${quantos} lidos do ERP, não importados`);
      queryClient.invalidateQueries({ queryKey: ['erp-sync-logs'] });
    },
    onError: (error: Error) => {
      toast.error("Erro ao sincronizar: " + error.message);
    }
  });

  // "degraded" = conexao ligada que esta atrasada: nunca sincronizou ou passou
  // de 24h. Sem esse corte, uma conexao ativa e parada ha semanas aparecia
  // "Online" igual a uma que sincronizou ha 5 minutos.
  const saudeConexoes = saudeDasConexoes(connections);

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto animate-fade-in">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-black tracking-tight flex items-center gap-3">
            <ArrowRightLeft className="h-8 w-8 text-primary" />
            CONECTORES ERP
          </h1>
          <p className="text-muted-foreground mt-1">
            Leia dados de qualquer ERP com endpoint REST/JSON. Nada é importado para o cadastro do sistema.
            Cada conexão declara o endpoint e o mapeamento de campos em <code>settings</code>.
          </p>
        </div>
        <Button className="gap-2 bg-primary hover:bg-primary/90" onClick={openCreate}>
          <Plus className="h-4 w-4" /> Configurar Nova Conexão
        </Button>
      </div>

      <Alert>
        <AlertCircle className="h-4 w-4" />
        <AlertTitle>Como a sincronização funciona</AlertTitle>
        <AlertDescription>
          A leitura (pull) consulta o endpoint da entidade na conexão, aplica o mapeamento de
          campos e guarda só uma amostra (até 20 registros) em <code>erp_sync_log</code>: os
          registros são lidos, não importados. Sem endpoint configurado a
          sincronização falha com a mensagem exata, em vez de reportar sucesso. O envio de dados
          para o ERP (push) e a execução automática agendada ainda dependem de um adaptador por
          tipo de ERP — o histórico abaixo mostra o que foi lido de verdade.
        </AlertDescription>
      </Alert>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 shadow-xl border-primary/10">
          <CardHeader className="border-b border-border/50 bg-muted/20">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-xl">Conexões Ativas</CardTitle>
                <CardDescription>Conexões cadastradas e o resultado da última tentativa de sincronização.</CardDescription>
              </div>
              <Badge variant="outline" className="bg-primary/5 text-primary border-primary/20">
                {connections?.length || 0} Cadastradas
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/30">
                  <TableHead className="pl-6">ERP / Sistema</TableHead>
                  <TableHead>Protocolo</TableHead>
                  <TableHead>Última Sinc.</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right pr-6">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow><TableCell colSpan={5} className="text-center py-12">Carregando conexões...</TableCell></TableRow>
                ) : connections?.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-20">
                      <div className="flex flex-col items-center gap-3 text-muted-foreground">
                        <Database className="h-12 w-12 opacity-20" />
                        <p>Nenhuma integração ERP configurada.</p>
                        <Button variant="outline" size="sm" onClick={() => setDocsOpen(true)}>
                          <FileText className="h-3.5 w-3.5 mr-2" /> Documentação de API
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : connections?.map((conn) => (
                  <TableRow key={conn.id} className="hover:bg-muted/10 transition-colors">
                    <TableCell className="pl-6">
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center">
                          <Database className="h-4 w-4 text-primary" />
                        </div>
                        <div>
                          <p className="font-bold text-sm uppercase">{conn.erp_type.replace('_', ' ')}</p>
                          <p className="text-[10px] text-muted-foreground truncate max-w-[150px]">{conn.base_url}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary" className="text-[10px] uppercase font-bold">{conn.auth_type}</Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {/* A coluna mistura duas informacoes: se a sincronizacao esta
                          rodando agora e quando foi a ultima bem-sucedida. */}
                      <SyncStatus
                        size="sm"
                        isSyncing={sincronizandoId === conn.id}
                        lastSynced={conn.last_sync_at ? new Date(conn.last_sync_at) : undefined}
                      />
                    </TableCell>
                    <TableCell>
                      <button
                        onClick={() => handleToggleActive(conn)}
                        className="flex items-center gap-2 cursor-pointer select-none"
                        title={conn.is_active ? "Clique para desativar" : "Clique para ativar"}
                      >
                        <ConnectionStatus status={conn.is_active ? 'online' : 'offline'} size="sm" />
                      </button>
                    </TableCell>
                    <TableCell className="text-right pr-6 space-x-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8"
                        onClick={() => syncMutation.mutate({ connectionId: conn.id, entity: 'fornecedor' })}
                        disabled={syncMutation.isPending}
                      >
                        <RefreshCw className={cn("h-3.5 w-3.5 mr-2", syncMutation.isPending && "animate-spin")} />
                        Sync Forn.
                      </Button>
                      <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={() => openEdit(conn)} title="Configurar conexão">
                        <Settings2 className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-destructive" onClick={() => setDeleteTarget(conn)} title="Excluir conexão">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card className="shadow-lg">
            <CardHeader className="border-b border-border/50">
              <div className="flex items-center gap-2">
                <Activity className="h-5 w-5 text-primary" />
                <CardTitle className="text-lg">Saúde das Conexões</CardTitle>
              </div>
              <CardDescription>
                Cada conexão ativa que nunca sincronizou ou passou de 24h sem sync aparece como degradada.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-6">
              {!connections || connections.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">Nenhuma conexão cadastrada.</p>
              ) : (
                <HealthCheck items={saudeConexoes} />
              )}
            </CardContent>
          </Card>

          <Card className="shadow-lg">
            <CardHeader className="border-b border-border/50">
              <div className="flex items-center gap-2">
                <History className="h-5 w-5 text-primary" />
                <CardTitle className="text-lg">Atividade Recente</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="pt-6">
              <div className="space-y-4">
                {logs?.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">Sem logs de integração.</p>
                ) : logs?.map((log) => (
                  <div key={log.id} className="flex items-start gap-3 p-3 rounded-lg bg-muted/30 border border-border/50">
                    {log.status === 'success' ? (
                      <CheckCircle2 className="h-4 w-4 text-success shrink-0 mt-0.5" />
                    ) : (
                      <AlertCircle className="h-4 w-4 text-destructive shrink-0 mt-0.5" />
                    )}
                    <div className="space-y-1 overflow-hidden">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold uppercase truncate">{log.entity}</p>
                        <span className="text-[10px] text-muted-foreground whitespace-nowrap">
                          {log.duration_ms}ms
                        </span>
                      </div>
                      <p className="text-[10px] text-muted-foreground">
                        {ERP_DIRECTIONS[log.direction] ?? 'Promo Supply -> ERP'}
                      </p>
                      {log.error_message && (
                        <p className="text-[10px] text-destructive bg-destructive/5 p-1 rounded mt-1 truncate">
                          {log.error_message}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
                <Button variant="ghost" className="w-full text-xs text-primary" size="sm" onClick={() => setLogsOpen(true)}>
                  Ver Log Completo <ExternalLink className="h-3 w-3 ml-2" />
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-primary/5 border-primary/20">
            <CardContent className="p-6 text-center space-y-3">
              <div className="h-12 w-12 bg-primary/20 rounded-full flex items-center justify-center mx-auto">
                <Settings2 className="h-6 w-6 text-primary" />
              </div>
              <h3 className="font-bold">Mapeamento Dinâmico</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Guarde o mapeamento de campos de cada conexão. A transformação dos dados só acontecerá
                quando a integração de ERP existir.
              </p>
              <Button size="sm" className="w-full" onClick={() => {
                const first = connections?.[0];
                if (!first) {
                  toast.info("Cadastre uma conexão ERP antes de configurar campos");
                  return;
                }
                openSettings(first);
              }}>Configurar Campos</Button>
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-primary" />
              {editing ? 'Editar Conexão ERP' : 'Nova Conexão ERP'}
            </DialogTitle>
            <DialogDescription>
              As credenciais são cifradas com a chave mestra do servidor antes de gravar no banco.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="campo-erpconnections-erp-sistema">ERP / Sistema</Label>
              <Select value={form.erp_type} onValueChange={(v) => setForm({ ...form, erp_type: v })}>
                <SelectTrigger id="campo-erpconnections-erp-sistema"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ERP_TYPES.map((t) => (
                    <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="campo-erpconnections-url-base">URL Base</Label>
              <Input id="campo-erpconnections-url-base"
                placeholder="https://erp.empresa.com/api"
                value={form.base_url}
                onChange={(e) => setForm({ ...form, base_url: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="campo-erpconnections-protocolo-de-autenticacao">Protocolo de Autenticação</Label>
              <Select value={form.auth_type} onValueChange={(v) => setForm({ ...form, auth_type: v })}>
                <SelectTrigger id="campo-erpconnections-protocolo-de-autenticacao"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {AUTH_TYPES.map((t) => (
                    <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>{editing ? 'Nova Credencial (opcional, deixe vazio para manter)' : 'Credencial de Acesso'}</Label>
              <Input
                type="password"
                placeholder={editing ? "••••••••" : "senha / token / API key"}
                value={form.secret}
                onChange={(e) => setForm({ ...form, secret: e.target.value })}
                autoComplete="new-password"
              />
            </div>
            <div className="flex items-center justify-between rounded-lg border p-3">
              <div>
                <p className="text-sm font-medium">Conexão ativa</p>
                <p className="text-xs text-muted-foreground">Marca a conexão como disponível. Não existe sincronização automática hoje.</p>
              </div>
              <Switch checked={form.is_active} onCheckedChange={(v) => setForm({ ...form, is_active: v })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFormOpen(false)}>Cancelar</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? 'Salvando...' : editing ? 'Salvar Alterações' : 'Criar Conexão'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={logsOpen} onOpenChange={setLogsOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <History className="h-5 w-5 text-primary" />
              Log Completo de Sincronização
            </DialogTitle>
            <DialogDescription>Últimas 50 execuções, mais recentes primeiro.</DialogDescription>
          </DialogHeader>
          <FullLogList />
        </DialogContent>
      </Dialog>

      <Dialog open={docsOpen} onOpenChange={setDocsOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-primary" />
              Documentação de API
            </DialogTitle>
            <DialogDescription>Formato previsto da integração — especificação, não recurso em operação.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 text-sm">
            {ERP_TYPES.map((t) => (
              <div key={t.value} className="rounded-lg border p-4">
                <p className="font-bold uppercase text-xs mb-2">{t.label}</p>
                <p className="text-muted-foreground leading-relaxed text-xs">
                  Leitura (pull) por REST/JSON: configure em <code>settings.endpoints</code> a URL de
                  cada entidade (fornecedores, ordens de compra, notas fiscais) e em
                  <code>settings.fields</code> o mapeamento dos campos. O envio (push) ainda não
                  tem adaptador.
                </p>
              </div>
            ))}
            <p className="text-xs text-muted-foreground border-l-2 border-primary/30 pl-3">
              O contrato <code>ERPSyncContract</code> (action{' '}
              <code>push | pull | sync_po | sync_supplier | sync_invoice</code>) já é validado pela função{' '}
              <code>erp-sync</code>, que executa a leitura (pull) no endpoint configurado, aplica o
              mapeamento de campos e guarda uma amostra no histórico, sem importar. Sem endpoint, ou em push, a
              função responde 422 com a mensagem exata — nunca sucesso falso. As credenciais
              cadastradas são armazenadas cifradas (AES-GCM, PSV2_ENCRYPTION_KEY) e só são
              decifradas dentro da função no momento da chamada ao ERP.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDocsOpen(false)} className="gap-2">
              <X className="h-4 w-4" /> Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Settings2 className="h-5 w-5 text-primary" />
              Configurar Campos — {settingsConn?.erp_type?.replace('_', ' ').toUpperCase()}
            </DialogTitle>
            <DialogDescription>Edite o JSON de mapeamento. Ele é salvo na conexão, mas só será aplicado quando a integração de ERP existir.</DialogDescription>
          </DialogHeader>
          <Textarea
            className="font-mono text-xs min-h-[300px]"
            value={settingsJson}
            onChange={(e) => setSettingsJson(e.target.value)}
            placeholder={'{\n  "field_mapping": {\n    "supplier_code": "fornecedor_codigo",\n    "lead_time_days": 3\n  }\n}'}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setSettingsOpen(false)}>Cancelar</Button>
            <Button onClick={handleSaveSettings} disabled={savingSettings}>
              {savingSettings ? 'Salvando...' : 'Salvar Campos'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => { if (!o) setDeleteTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir conexão ERP?</AlertDialogTitle>
            <AlertDialogDescription>
              Isso apaga a conexão <strong className="uppercase">{deleteTarget?.erp_type?.replace('_', ' ')}</strong> e todo o histórico de sincronização dela, sem volta.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={handleDelete} disabled={deleting}>
              {deleting ? 'Excluindo...' : 'Excluir'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

const FullLogList = () => {
  const { data: fullLogs, isLoading, isError } = useQuery({
    queryKey: ['erp-sync-logs-full'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('erp_sync_log')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw error;
      return data as ERPSyncLog[];
    }
  });

  if (isLoading) return <p className="text-sm text-muted-foreground text-center py-8">Carregando logs...</p>;
  if (isError) return <p className="text-sm text-destructive text-center py-8">Falha ao carregar logs.</p>;

  if (!fullLogs || fullLogs.length === 0) {
    return <p className="text-sm text-muted-foreground text-center py-8">Sem logs de integração até o momento.</p>;
  }

  return (
    <div className="flex flex-col divide-y divide-border">
      {fullLogs.map((log) => (
        <div key={log.id} className="py-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold uppercase">{log.entity}</p>
            <span className={cn("text-[10px] font-bold uppercase", log.status === 'success' ? "text-success" : "text-destructive")}>
              {log.status}
            </span>
          </div>
          <p className="text-[10px] text-muted-foreground mt-0.5">
            {new Date(log.created_at).toLocaleString('pt-BR')} · {ERP_DIRECTIONS[log.direction] ?? log.direction} · {log.duration_ms}ms
          </p>
          {log.error_message && (
            <p className="text-[10px] text-destructive bg-destructive/5 p-1.5 rounded mt-1">{log.error_message}</p>
          )}
        </div>
      ))}
    </div>
  );
};

export default ERPConnections;
