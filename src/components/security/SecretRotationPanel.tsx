import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, Check, Loader2, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from '@/lib/feedbackToast';
import { supabase } from '@/integrations/supabase/client';
import {
  avisosSegredo, bucketDoVencimento, diasAteVencer, DIAS_ROTACAO_MAXIMO, DIAS_ROTACAO_MINIMO,
  filtrarSegredos, FORMULARIO_VAZIO,
  notificadosNaUltimaChecagem, ordenarSegredos, proximoVencimento, resumoSegredos,
  ROTULO_BUCKET, validarSegredo,
  type BucketVencimento, type ExecucaoAviso, type FormularioSegredo, type SecretRotationRow,
} from './secretRotation';

interface Responsavel {
  user_id: string;
  full_name: string | null;
}

export const fetchSegredos = async (): Promise<SecretRotationRow[]> => {
  const { data, error } = await supabase
    .from('secret_rotation_schedule')
    .select(
      'id, secret_name, description, owner_user_id, rotation_days, last_rotated_at, next_due_at, last_notified_at, last_notified_bucket, notes',
    )
    .order('next_due_at', { ascending: true, nullsFirst: false });
  if (error) throw new Error(error.message);
  return data ?? [];
};

export const fetchResponsaveis = async (): Promise<Responsavel[]> => {
  const { data, error } = await supabase
    .from('profiles')
    .select('user_id, full_name')
    .order('full_name');
  if (error) throw new Error(error.message);
  return data ?? [];
};

// Toda execucao de check_secret_rotation_due() grava uma linha em
// health_scan_runs com results->>'scan'. Sem linha, o aviso nunca rodou.
export const fetchUltimaChecagem = async (): Promise<ExecucaoAviso | null> => {
  const { data, error } = await supabase
    .from('health_scan_runs')
    .select('started_at, results')
    .contains('results', { scan: 'check_secret_rotation_due' })
    .order('started_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ?? null;
};

const soData = (iso: string | null) => (iso ? iso.slice(0, 10) : '');
const dataBR = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('pt-BR', { dateStyle: 'short' }) : '—';

const selo = (b: BucketVencimento) => {
  if (b === 'vencido') return <Badge variant="destructive">{ROTULO_BUCKET[b]}</Badge>;
  if (b === 'ok') return <Badge variant="secondary">{ROTULO_BUCKET[b]}</Badge>;
  return <Badge variant="outline">{ROTULO_BUCKET[b]}</Badge>;
};

export const SecretRotationPanel = () => {
  const queryClient = useQueryClient();
  const [busca, setBusca] = useState('');
  const [editando, setEditando] = useState<SecretRotationRow | null>(null);
  const [formAberto, setFormAberto] = useState(false);
  const [form, setForm] = useState<FormularioSegredo>(FORMULARIO_VAZIO);
  const [erros, setErros] = useState<string[]>([]);
  const [paraExcluir, setParaExcluir] = useState<SecretRotationRow | null>(null);

  const segredos = useQuery({ queryKey: ['secret-rotation-schedule'], queryFn: fetchSegredos });
  const responsaveis = useQuery({ queryKey: ['secret-rotation-responsaveis'], queryFn: fetchResponsaveis });
  const checagem = useQuery({ queryKey: ['secret-rotation-ultima-checagem'], queryFn: fetchUltimaChecagem });

  const linhas = useMemo(
    () => (Array.isArray(segredos.data) ? segredos.data : []),
    [segredos.data],
  );
  const resumo = useMemo(() => resumoSegredos(linhas), [linhas]);
  const visiveis = useMemo(() => ordenarSegredos(filtrarSegredos(linhas, busca)), [linhas, busca]);
  const pessoas = useMemo(
    () => (Array.isArray(responsaveis.data) ? responsaveis.data : []),
    [responsaveis.data],
  );
  const nomePor = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of pessoas) m.set(p.user_id, p.full_name?.trim() || p.user_id);
    return m;
  }, [pessoas]);

  const invalidar = () => {
    void queryClient.invalidateQueries({ queryKey: ['secret-rotation-schedule'] });
  };

  // next_due_at nunca e' enviado: o gatilho trg_secret_rotation_maintain o
  // recalcula a partir de last_rotated_at + rotation_days.
  const salvar = useMutation({
    mutationFn: async (dados: { id: string | null; form: FormularioSegredo }) => {
      const payload = {
        secret_name: dados.form.secret_name.trim(),
        description: dados.form.description.trim() || null,
        owner_user_id: dados.form.owner_user_id || null,
        rotation_days: Number(dados.form.rotation_days),
        last_rotated_at: new Date(dados.form.last_rotated_at).toISOString(),
        notes: dados.form.notes.trim() || null,
      };
      if (dados.id) {
        const { error } = await supabase
          .from('secret_rotation_schedule')
          .update(payload)
          .eq('id', dados.id);
        if (error) throw new Error(error.message);
      } else {
        const { error } = await supabase.from('secret_rotation_schedule').insert(payload);
        if (error) throw new Error(error.message);
      }
    },
    onSuccess: () => {
      toast.success(editando ? 'Segredo atualizado' : 'Segredo cadastrado');
      setFormAberto(false);
      setEditando(null);
      setForm(FORMULARIO_VAZIO);
      setErros([]);
      invalidar();
    },
    onError: (e: unknown) => {
      toast.error(e instanceof Error ? e.message : 'Não foi possível gravar o segredo');
    },
  });

  const marcarRotacionado = useMutation({
    mutationFn: async (linha: SecretRotationRow) => {
      const { error } = await supabase
        .from('secret_rotation_schedule')
        .update({ last_rotated_at: new Date().toISOString() })
        .eq('id', linha.id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      toast.success('Rotação registrada — o próximo vencimento foi recalculado pelo banco');
      invalidar();
    },
    onError: (e: unknown) => {
      toast.error(e instanceof Error ? e.message : 'Não foi possível registrar a rotação');
    },
  });

  const excluir = useMutation({
    mutationFn: async (linha: SecretRotationRow) => {
      const { error } = await supabase.from('secret_rotation_schedule').delete().eq('id', linha.id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      toast.success('Segredo removido do calendário');
      setParaExcluir(null);
      invalidar();
    },
    onError: (e: unknown) => {
      toast.error(e instanceof Error ? e.message : 'Não foi possível remover o segredo');
    },
  });

  const abrirNovo = () => {
    setEditando(null);
    setForm(FORMULARIO_VAZIO);
    setErros([]);
    setFormAberto(true);
  };

  const abrirEdicao = (l: SecretRotationRow) => {
    setEditando(l);
    setForm({
      secret_name: l.secret_name,
      description: l.description ?? '',
      owner_user_id: l.owner_user_id ?? '',
      rotation_days: String(l.rotation_days ?? ''),
      last_rotated_at: soData(l.last_rotated_at),
      notes: l.notes ?? '',
    });
    setErros([]);
    setFormAberto(true);
  };

  const confirmar = () => {
    const problemas = validarSegredo(form);
    setErros(problemas);
    if (problemas.length > 0) return;
    salvar.mutate({ id: editando?.id ?? null, form });
  };

  const previa = proximoVencimento(form.last_rotated_at || null, form.rotation_days);
  const avisos = avisosSegredo(form);
  const ultimaChecagem = checagem.data ?? null;
  const notificados = notificadosNaUltimaChecagem(ultimaChecagem);

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div>
            <CardTitle className="flex items-center gap-2">
              <CalendarClock className="w-5 h-5 text-primary" />
              Rotação de segredos
            </CardTitle>
            <CardDescription>
              Calendário de troca das credenciais do sistema. Guarda apenas o <strong>nome</strong>,
              o responsável e as datas — o valor do segredo nunca é digitado nem armazenado aqui.
            </CardDescription>
          </div>
          <Button onClick={abrirNovo}>
            <Plus className="w-4 h-4 mr-2" />
            Cadastrar segredo
          </Button>
        </CardHeader>
        <CardContent className="space-y-5">
          {segredos.isError ? (
            <Alert variant="destructive">
              <AlertTitle>Calendário indisponível</AlertTitle>
              <AlertDescription>
                {segredos.error instanceof Error ? segredos.error.message : 'Erro desconhecido.'}
              </AlertDescription>
            </Alert>
          ) : null}

          {!checagem.isLoading && ultimaChecagem === null && linhas.length > 0 ? (
            <Alert>
              <AlertTitle>Os avisos automáticos ainda não rodaram</AlertTitle>
              <AlertDescription>
                O banco tem a rotina que notifica o responsável quando a rotação se aproxima, mas
                nenhuma execução está registrada. Até ela ser agendada, este calendário vale como
                controle manual.
              </AlertDescription>
            </Alert>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-4">
            <div className="rounded-lg border border-border p-3">
              <p className="text-xs text-muted-foreground">Segredos no calendário</p>
              <p className="text-2xl font-semibold">{resumo.total}</p>
            </div>
            <div className="rounded-lg border border-border p-3">
              <p className="text-xs text-muted-foreground">Vencidos</p>
              <p className={`text-2xl font-semibold ${resumo.vencidos > 0 ? 'text-destructive' : ''}`}>
                {resumo.vencidos}
              </p>
            </div>
            <div className="rounded-lg border border-border p-3">
              <p className="text-xs text-muted-foreground">Vencem em até 30 dias</p>
              <p className="text-2xl font-semibold">{resumo.vencendo30d}</p>
            </div>
            <div className="rounded-lg border border-border p-3">
              <p className="text-xs text-muted-foreground">Último aviso automático</p>
              <p className="text-2xl font-semibold">
                {checagem.isLoading ? '…' : ultimaChecagem ? dataBR(ultimaChecagem.started_at) : 'Nunca'}
              </p>
              <p className="text-xs text-muted-foreground">
                {notificados === null ? 'nenhuma execução registrada' : `${notificados} aviso(s) enviado(s)`}
              </p>
            </div>
          </div>

          {resumo.semResponsavel > 0 ? (
            <Alert>
              <AlertTitle>{resumo.semResponsavel} segredo(s) sem responsável</AlertTitle>
              <AlertDescription>
                Sem responsável o sistema não tem a quem notificar: o vencimento passa em silêncio.
              </AlertDescription>
            </Alert>
          ) : null}

          <div className="relative">
            <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden="true" />
            <Input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar segredo, descrição ou observação"
              className="pl-8"
              aria-label="Buscar segredo no calendário de rotação"
            />
          </div>

          {segredos.isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : linhas.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Nenhum segredo cadastrado. Comece pelas credenciais de serviço que já existem
              (fornecedores, e-mail, integrações) para o sistema poder avisar antes do vencimento.
            </p>
          ) : visiveis.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Nenhum segredo bate com "{busca}".
            </p>
          ) : (
            <div className="overflow-auto rounded-md border border-border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Segredo</TableHead>
                    <TableHead>Situação</TableHead>
                    <TableHead>Próxima rotação</TableHead>
                    <TableHead>Última rotação</TableHead>
                    <TableHead>Cada</TableHead>
                    <TableHead>Responsável</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visiveis.map((l) => {
                    const bucket = bucketDoVencimento(l.next_due_at, new Date());
                    const dias = diasAteVencer(l.next_due_at, new Date());
                    return (
                      <TableRow key={l.id}>
                        <TableCell>
                          <span className="font-mono text-xs">{l.secret_name}</span>
                          {l.description ? (
                            <span className="block text-xs text-muted-foreground">{l.description}</span>
                          ) : null}
                        </TableCell>
                        <TableCell>{selo(bucket)}</TableCell>
                        <TableCell className="text-xs">
                          {dataBR(l.next_due_at)}
                          {dias !== null ? (
                            <span className="block text-muted-foreground">
                              {dias < 0 ? `${Math.abs(dias)} dia(s) atrás` : `em ${dias} dia(s)`}
                            </span>
                          ) : null}
                        </TableCell>
                        <TableCell className="text-xs">{dataBR(l.last_rotated_at)}</TableCell>
                        <TableCell className="text-xs">{l.rotation_days ?? '—'} dias</TableCell>
                        <TableCell className="text-xs">
                          {l.owner_user_id ? (
                            nomePor.get(l.owner_user_id) ?? l.owner_user_id
                          ) : (
                            <span className="text-destructive">sem responsável</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => marcarRotacionado.mutate(l)}
                              disabled={marcarRotacionado.isPending}
                              title="Registrar que o segredo foi trocado hoje"
                            >
                              <Check className="w-4 h-4" />
                              <span className="sr-only">Registrar rotação de {l.secret_name}</span>
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => abrirEdicao(l)}>
                              <Pencil className="w-4 h-4" />
                              <span className="sr-only">Editar {l.secret_name}</span>
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => setParaExcluir(l)}>
                              <Trash2 className="w-4 h-4 text-destructive" />
                              <span className="sr-only">Remover {l.secret_name}</span>
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={formAberto} onOpenChange={setFormAberto}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editando ? 'Editar segredo' : 'Cadastrar segredo'}</DialogTitle>
            <DialogDescription>
              Não digite o valor do segredo em nenhum campo: ele vive só no painel do serviço.
            </DialogDescription>
          </DialogHeader>

          {erros.length > 0 ? (
            <Alert variant="destructive">
              <AlertTitle>Corrija antes de gravar</AlertTitle>
              <AlertDescription>
                <ul className="list-disc pl-5">
                  {erros.map((e) => <li key={e}>{e}</li>)}
                </ul>
              </AlertDescription>
            </Alert>
          ) : null}

          <div className="space-y-3">
            <div>
              <Label htmlFor="secret-name">Nome do segredo</Label>
              <Input
                id="secret-name"
                value={form.secret_name}
                onChange={(e) => setForm({ ...form, secret_name: e.target.value })}
                placeholder="XBZ_API_KEY"
              />
            </div>
            <div>
              <Label htmlFor="secret-desc">Para que serve</Label>
              <Input
                id="secret-desc"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Credencial da API do fornecedor XBZ"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="secret-dias">Trocar a cada (dias)</Label>
                <Input
                  id="secret-dias"
                  type="number"
                  min={DIAS_ROTACAO_MINIMO}
                  max={DIAS_ROTACAO_MAXIMO}
                  value={form.rotation_days}
                  onChange={(e) => setForm({ ...form, rotation_days: e.target.value })}
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  De {DIAS_ROTACAO_MINIMO} a {DIAS_ROTACAO_MAXIMO} dias — é a faixa que o banco aceita.
                </p>
              </div>
              <div>
                <Label htmlFor="secret-ultima">Última rotação</Label>
                <Input
                  id="secret-ultima"
                  type="date"
                  value={form.last_rotated_at}
                  onChange={(e) => setForm({ ...form, last_rotated_at: e.target.value })}
                />
              </div>
            </div>
            <div>
              <Label htmlFor="secret-resp">Responsável</Label>
              <Select
                value={form.owner_user_id || undefined}
                onValueChange={(v) => setForm({ ...form, owner_user_id: v })}
              >
                <SelectTrigger id="secret-resp">
                  <SelectValue placeholder="Quem troca este segredo" />
                </SelectTrigger>
                <SelectContent>
                  {pessoas.map((p) => (
                    <SelectItem key={p.user_id} value={p.user_id}>
                      {p.full_name?.trim() || p.user_id}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="secret-notes">Observações</Label>
              <Textarea
                id="secret-notes"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Onde o segredo é usado, quem avisar ao trocar"
              />
            </div>

            <p className="text-xs text-muted-foreground">
              Próximo vencimento calculado pelo banco: <strong>{dataBR(previa)}</strong>
            </p>
            {avisos.map((a) => (
              <p key={a} className="text-xs text-muted-foreground">{a}</p>
            ))}
          </div>

          <DialogFooter>
            <Button variant="ghost" onClick={() => setFormAberto(false)} disabled={salvar.isPending}>
              Cancelar
            </Button>
            <Button onClick={confirmar} disabled={salvar.isPending}>
              {salvar.isPending ? 'Gravando…' : editando ? 'Salvar' : 'Cadastrar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={paraExcluir !== null} onOpenChange={(o) => !o && setParaExcluir(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remover do calendário</DialogTitle>
            <DialogDescription>
              {paraExcluir
                ? `"${paraExcluir.secret_name}" sai do calendário e ninguém será avisado do vencimento dele. O segredo em si não é alterado no serviço.`
                : ''}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setParaExcluir(null)} disabled={excluir.isPending}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={() => paraExcluir && excluir.mutate(paraExcluir)}
              disabled={excluir.isPending}
            >
              {excluir.isPending ? 'Removendo…' : 'Remover'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default SecretRotationPanel;
