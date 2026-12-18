import { useMemo, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { KeyRound, Play, Search, ShieldAlert, ShieldCheck } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { SecurityScore } from '@/components/ui/indicators/MiscIndicators';
import { supabase } from '@/integrations/supabase/client';
import { formatDateBR } from '@/lib/dateUtils';
import { runSecurityDefinerDriftScan } from '@/services/rlsAuditService';
import {
  filtrarBaseline,
  gravidadeDoDrift,
  resumoBaseline,
  scoreConformidadeDrift,
  resumoUltimaVarredura,
  semSchema,
  type BaselineRow,
  type ScanRunRow,
} from './securityDefinerDrift';

const SCAN_NAME = 'security_definer_drift';

async function fetchBaseline(): Promise<BaselineRow[]> {
  const { data, error } = await supabase
    .from('security_definer_baseline')
    .select('id, schema_name, function_name, function_signature, approved_by, approved_at, justification')
    .order('function_name', { ascending: true })
    .limit(500);
  if (error) throw new Error(error.message);
  return data ?? [];
}

async function fetchUltimaVarredura(): Promise<ScanRunRow | null> {
  const { data, error } = await supabase
    .from('health_scan_runs')
    .select('started_at, status, duration_ms, details')
    .eq('scan_name', SCAN_NAME)
    .order('started_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ?? null;
}

const dataHora = (iso: string | null) =>
  iso ? `${formatDateBR(iso)} ${new Date(iso).toLocaleTimeString('pt-BR', { timeStyle: 'short' })}` : '—';

export const SecurityDefinerPanel = () => {
  const [busca, setBusca] = useState('');

  const baseline = useQuery({
    queryKey: ['security-definer-baseline'],
    queryFn: fetchBaseline,
    staleTime: 5 * 60 * 1000,
  });

  const ultima = useQuery({
    queryKey: ['security-definer-ultima-varredura'],
    queryFn: fetchUltimaVarredura,
    staleTime: 60 * 1000,
  });

  const varredura = useMutation({
    mutationFn: runSecurityDefinerDriftScan,
    onSuccess: () => { void ultima.refetch(); },
  });

  const linhas = useMemo(
    () => (Array.isArray(baseline.data) ? baseline.data : []),
    [baseline.data],
  );
  const resumo = useMemo(() => resumoBaseline(linhas), [linhas]);
  const visiveis = useMemo(() => filtrarBaseline(linhas, busca), [linhas, busca]);
  const historico = useMemo(() => resumoUltimaVarredura(ultima.data), [ultima.data]);
  const resultado = varredura.data ?? null;
  const gravidade = resultado ? gravidadeDoDrift(resultado) : null;
  // Usa a varredura mais recente: a manual (se acabou de rodar) ou a automatica
  // gravada em health_scan_runs. Sem nenhuma das duas nao ha nota.
  const drift = resultado
    ? { added: resultado.added, removed: resultado.removed }
    : historico.executou
      ? { added: historico.added ?? 0, removed: historico.removed ?? 0 }
      : null;
  const score = scoreConformidadeDrift(drift);

  const cabecalho = (
    <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
      <div>
        <CardTitle className="flex items-center gap-2">
          <KeyRound className="h-5 w-5 text-primary" aria-hidden="true" />
          Funções com permissão elevada
        </CardTitle>
        <CardDescription>
          Inventário aprovado de funções que rodam ignorando a RLS de quem chamou (SECURITY DEFINER),
          e a varredura que compara o inventário com o banco.
        </CardDescription>
      </div>
      <Button
        size="sm"
        onClick={() => varredura.mutate()}
        disabled={varredura.isPending}
      >
        <Play className="mr-2 h-4 w-4" aria-hidden="true" />
        {varredura.isPending ? 'Varrendo...' : 'Rodar varredura'}
      </Button>
    </CardHeader>
  );

  if (baseline.isLoading) {
    return (
      <Card>
        {cabecalho}
        <CardContent className="space-y-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-40 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (baseline.isError) {
    return (
      <Card>
        {cabecalho}
        <CardContent>
          <Alert variant="destructive">
            <AlertTitle>Inventário indisponível</AlertTitle>
            <AlertDescription>
              {baseline.error instanceof Error ? baseline.error.message : 'Erro desconhecido ao ler o inventário.'}
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      {cabecalho}
      <CardContent className="space-y-5">
        {varredura.isError ? (
          <Alert variant="destructive">
            <AlertTitle>A varredura não rodou</AlertTitle>
            <AlertDescription>
              {varredura.error instanceof Error ? varredura.error.message : 'Erro desconhecido.'}
            </AlertDescription>
          </Alert>
        ) : null}

        {resultado ? (
          <Alert variant={gravidade === 'alto' ? 'destructive' : 'default'}>
            {gravidade === 'ok'
              ? <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              : <ShieldAlert className="h-4 w-4" aria-hidden="true" />}
            <AlertTitle>
              {gravidade === 'ok'
                ? 'Inventário bate com o banco'
                : `${resultado.added} função(ões) sem aprovação e ${resultado.removed} aprovação(ões) sem função`}
            </AlertTitle>
            <AlertDescription className="space-y-2">
              <p>
                Varredura de {dataHora(resultado.ran_at)} · {resultado.approved} aprovadas no inventário.
              </p>
              {resultado.added_list.length > 0 ? (
                <div>
                  <p className="font-medium">Sem aprovação:</p>
                  <ul className="list-disc pl-5">
                    {resultado.added_list.map((a) => <li key={a}><code>{semSchema(a)}</code></li>)}
                  </ul>
                </div>
              ) : null}
              {resultado.removed_list.length > 0 ? (
                <div>
                  <p className="font-medium">Aprovadas que não existem mais:</p>
                  <ul className="list-disc pl-5">
                    {resultado.removed_list.map((a) => <li key={a}><code>{semSchema(a)}</code></li>)}
                  </ul>
                </div>
              ) : null}
            </AlertDescription>
          </Alert>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-border p-3">
            <p className="text-xs text-muted-foreground">Funções aprovadas</p>
            <p className="text-2xl font-semibold">{resumo.total}</p>
            <p className="text-xs text-muted-foreground">
              aprovação mais recente: {dataHora(resumo.aprovadoMaisRecente)}
            </p>
            {/* Nota do inventario: 100 so quando a varredura mais recente nao achou
                divergencia. Sem varredura registrada nao existe nota — o componente
                nao e' renderizado. */}
            {score !== null ? (
              <div className="mt-2">
                <SecurityScore score={score} size="sm" />
              </div>
            ) : null}
          </div>
          <div className="rounded-lg border border-border p-3">
            <p className="text-xs text-muted-foreground">Última varredura automática</p>
            {ultima.isLoading ? (
              <Skeleton className="mt-1 h-7 w-24" />
            ) : historico.executou ? (
              <>
                <p className="text-2xl font-semibold">{dataHora(historico.quando)}</p>
                <p className="text-xs text-muted-foreground">
                  {historico.added ?? 0} sem aprovação · {historico.removed ?? 0} sem função
                </p>
              </>
            ) : (
              <>
                <p className="text-2xl font-semibold">Nunca</p>
                <p className="text-xs text-muted-foreground">
                  nenhuma execução registrada em health_scan_runs
                </p>
              </>
            )}
          </div>
          <div className="rounded-lg border border-border p-3">
            <p className="text-xs text-muted-foreground">Quem aprovou</p>
            <div className="mt-1 flex flex-wrap gap-1">
              {resumo.porAprovador.length === 0 ? (
                <span className="text-sm text-muted-foreground">—</span>
              ) : (
                resumo.porAprovador.map((a) => (
                  <Badge key={a.aprovador} variant="secondary">{a.aprovador}: {a.total}</Badge>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="relative">
          <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden="true" />
          <Input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar função, aprovador ou justificativa"
            className="pl-8"
            aria-label="Buscar no inventário de funções com permissão elevada"
          />
        </div>

        {linhas.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            O inventário de funções aprovadas está vazio.
          </p>
        ) : visiveis.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Nenhuma função aprovada bate com "{busca}".
          </p>
        ) : (
          <div className="max-h-[420px] overflow-auto rounded-md border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Função</TableHead>
                  <TableHead>Aprovada por</TableHead>
                  <TableHead>Quando</TableHead>
                  <TableHead>Justificativa</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visiveis.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell className="font-mono text-xs">{semSchema(l.function_signature)}</TableCell>
                    <TableCell>{l.approved_by ?? '—'}</TableCell>
                    <TableCell>{dataHora(l.approved_at)}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{l.justification ?? '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default SecurityDefinerPanel;
