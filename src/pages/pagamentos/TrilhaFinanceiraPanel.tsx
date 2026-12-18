import { Fragment, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, ChevronRight, Loader2, RefreshCw, Search, ShieldCheck } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { formatCurrency } from '@/lib/utils';
import {
  acaoDaLinha, diferencasEntre, filtrarTrilha, identificacaoDoPagamento, ordenarTrilha,
  resumoTrilha, ROTULO_ACAO, valorDoPagamento,
  type AcaoTrilha, type TrilhaRow,
} from './trilhaFinanceira';

// Teto explicito: a trilha cresce a cada alteracao de pagamento e a tela mostra
// as mais recentes. Sem o teto a consulta voltaria a tabela inteira.
const TETO_TRILHA = 500;

interface Autor {
  user_id: string;
  full_name: string | null;
}

export const fetchTrilha = async (): Promise<TrilhaRow[]> => {
  const { data, error } = await supabase
    .from('financial_audit_logs')
    .select('id, entity_type, entity_id, action, old_data, new_data, user_id, ip_address, created_at')
    .eq('entity_type', 'pagamento')
    .order('created_at', { ascending: false })
    .limit(TETO_TRILHA);
  if (error) throw new Error(error.message);
  return (data ?? []) as TrilhaRow[];
};

export const fetchAutores = async (): Promise<Autor[]> => {
  const { data, error } = await supabase
    .from('profiles')
    .select('user_id, full_name');
  if (error) throw new Error(error.message);
  return data ?? [];
};

const CORES_ACAO: Record<AcaoTrilha, string> = {
  INSERT: 'border-emerald-500/40 text-emerald-300',
  UPDATE: 'border-amber-500/40 text-amber-300',
  DELETE: 'border-red-500/40 text-red-300',
  OUTRA: 'border-border/40 text-muted-foreground',
};

const dataHora = (iso: string | null): string => {
  if (!iso) return '-';
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return '-';
  return new Date(ms).toLocaleString('pt-BR');
};

export const TrilhaFinanceiraPanel = () => {
  const [busca, setBusca] = useState('');
  const [aberta, setAberta] = useState<string | null>(null);

  const trilha = useQuery({ queryKey: ['financial-audit-logs'], queryFn: fetchTrilha });
  const autores = useQuery({ queryKey: ['financial-audit-autores'], queryFn: fetchAutores });

  const nomePorUsuario = useMemo(() => {
    const mapa: Record<string, string> = {};
    for (const autor of autores.data ?? []) {
      if (autor.user_id) mapa[autor.user_id] = autor.full_name ?? '';
    }
    return mapa;
  }, [autores.data]);

  const linhas = useMemo(() => ordenarTrilha(trilha.data ?? []), [trilha.data]);
  const visiveis = useMemo(
    () => filtrarTrilha(linhas, busca, nomePorUsuario),
    [linhas, busca, nomePorUsuario],
  );
  const resumo = useMemo(() => resumoTrilha(linhas), [linhas]);

  return (
    <Card className="rounded-[2rem] border-border/40 bg-card/30 backdrop-blur-sm">
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="h-4 w-4 text-primary" />
            Trilha de auditoria financeira
          </CardTitle>
          <CardDescription>
            Toda criacao, alteracao e exclusao de pagamento, com autor, IP e o que mudou.
            O banco grava sozinho pelo gatilho <code>trg_audit_pagamentos</code>; a tela so le.
          </CardDescription>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => { void trilha.refetch(); void autores.refetch(); }}
          disabled={trilha.isFetching}
        >
          {trilha.isFetching
            ? <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            : <RefreshCw className="mr-2 h-4 w-4" />}
          Atualizar
        </Button>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-border/40 bg-muted/20 p-3">
            <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Registros</p>
            <p className="text-2xl font-bold">{resumo.total}</p>
          </div>
          <div className="rounded-xl border border-border/40 bg-muted/20 p-3">
            <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Alteracoes</p>
            <p className="text-2xl font-bold text-amber-300">{resumo.alterados}</p>
            <p className="text-xs text-muted-foreground">{resumo.criados} criados · {resumo.excluidos} excluidos</p>
          </div>
          <div className="rounded-xl border border-border/40 bg-muted/20 p-3">
            <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Autores</p>
            <p className="text-2xl font-bold">{resumo.autores}</p>
          </div>
          <div className="rounded-xl border border-border/40 bg-muted/20 p-3">
            <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Ultimo registro</p>
            <p className="text-sm font-semibold">{resumo.ultimoRegistro ? dataHora(resumo.ultimoRegistro) : 'Nunca'}</p>
          </div>
        </div>

        {trilha.isError && (
          <Alert variant="destructive">
            <AlertTitle>Nao foi possivel ler a trilha</AlertTitle>
            <AlertDescription>
              {trilha.error instanceof Error ? trilha.error.message : 'Erro desconhecido.'}
            </AlertDescription>
          </Alert>
        )}

        {!trilha.isLoading && !trilha.isError && linhas.length === 0 && (
          <Alert>
            <AlertTitle>Nenhuma alteracao registrada ainda</AlertTitle>
            <AlertDescription>
              O gatilho esta ativo em <code>public.pagamentos</code>: a proxima criacao,
              alteracao ou exclusao de pagamento aparece aqui automaticamente.
            </AlertDescription>
          </Alert>
        )}

        {linhas.length >= TETO_TRILHA && (
          <p role="status" className="rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-xs text-amber-300">
            Mostrando os {TETO_TRILHA} registros mais recentes; existem mais no banco.
          </p>
        )}

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por numero do pagamento, autor, acao ou IP"
            className="pl-9"
            aria-label="Buscar na trilha de auditoria financeira"
          />
        </div>

        {trilha.isLoading ? (
          <div className="flex items-center gap-2 py-10 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Carregando a trilha...
          </div>
        ) : (
          <div className="max-h-[32rem] overflow-auto rounded-xl border border-border/40">
            <Table>
              <TableHeader className="bg-muted/30">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-10" />
                  <TableHead className="text-[10px] font-black uppercase tracking-widest">Quando</TableHead>
                  <TableHead className="text-[10px] font-black uppercase tracking-widest">Pagamento</TableHead>
                  <TableHead className="text-[10px] font-black uppercase tracking-widest">Acao</TableHead>
                  <TableHead className="text-[10px] font-black uppercase tracking-widest">Autor</TableHead>
                  <TableHead className="text-[10px] font-black uppercase tracking-widest">IP</TableHead>
                  <TableHead className="text-right text-[10px] font-black uppercase tracking-widest">Valor</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visiveis.map((row) => {
                  const acao = acaoDaLinha(row);
                  const valor = valorDoPagamento(row);
                  const expandida = aberta === row.id;
                  const diferencas = expandida ? diferencasEntre(row.old_data, row.new_data) : [];
                  const autor = row.user_id ? (nomePorUsuario[row.user_id] || row.user_id.slice(0, 8)) : 'Sistema';
                  return (
                    <Fragment key={row.id}>
                      <TableRow className="border-border/10">
                        <TableCell className="py-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => setAberta(expandida ? null : row.id)}
                            aria-expanded={expandida}
                            aria-label={expandida ? 'Esconder o que mudou' : 'Ver o que mudou'}
                          >
                            {expandida ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                          </Button>
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-xs">{dataHora(row.created_at)}</TableCell>
                        <TableCell className="font-mono text-xs">{identificacaoDoPagamento(row)}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className={CORES_ACAO[acao]}>{ROTULO_ACAO[acao]}</Badge>
                        </TableCell>
                        <TableCell className="text-xs">{autor}</TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">{row.ip_address ?? '-'}</TableCell>
                        <TableCell className="text-right text-xs">
                          {valor == null ? '-' : formatCurrency(valor)}
                        </TableCell>
                      </TableRow>
                      {expandida && (
                        <TableRow className="border-border/10 bg-muted/10">
                          <TableCell colSpan={7} className="py-3">
                            {diferencas.length === 0 ? (
                              <p className="text-xs text-muted-foreground">
                                O banco nao registrou diferenca de campo nesta linha.
                              </p>
                            ) : (
                              <ul className="space-y-1 text-xs">
                                {diferencas.map((dif) => (
                                  <li key={dif.campo} className="flex flex-wrap items-center gap-2">
                                    <span className="font-semibold">{dif.rotulo}:</span>
                                    {dif.mascarado ? (
                                      <span className="text-muted-foreground">alterado (conteudo nao exibido)</span>
                                    ) : (
                                      <>
                                        <span className="rounded bg-red-500/10 px-1.5 py-0.5 text-red-300">{dif.de ?? 'vazio'}</span>
                                        <span className="text-muted-foreground">para</span>
                                        <span className="rounded bg-emerald-500/10 px-1.5 py-0.5 text-emerald-300">{dif.para ?? 'vazio'}</span>
                                      </>
                                    )}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </TableCell>
                        </TableRow>
                      )}
                    </Fragment>
                  );
                })}
                {!trilha.isLoading && linhas.length > 0 && visiveis.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} className="py-10 text-center text-sm text-muted-foreground">
                      Nenhum registro para "{busca}".
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default TrilhaFinanceiraPanel;
