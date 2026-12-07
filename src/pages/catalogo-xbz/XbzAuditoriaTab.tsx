import { useMemo, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ClipboardList, RefreshCw, Search } from 'lucide-react';
import { useXbzCarrinhoLog } from '@/hooks/useXbzAuditoria';
import { formatXbzDate } from './xbzHelpers';
import {
  CARRINHO_LOG_LIMITE, FILTRO_CARRINHO_LOG_PADRAO, XBZ_ACOES_CARRINHO,
  acaoCarrinhoLabel, filtrarCarrinhoLog, usuarioLogLabel,
  type FiltroCarrinhoLog, type FiltroResultadoLog,
} from './xbzAuditoria';

export function XbzAuditoriaTab() {
  const [filtro, setFiltro] = useState<FiltroCarrinhoLog>(FILTRO_CARRINHO_LOG_PADRAO);
  const [busca, setBusca] = useState('');
  const { data, isLoading, isError, error, refetch, isRefetching } = useXbzCarrinhoLog(filtro);

  const rows = useMemo(() => data?.rows ?? [], [data]);
  const nomes = useMemo(() => data?.nomes ?? {}, [data]);
  const visiveis = useMemo(() => filtrarCarrinhoLog(rows, busca, nomes), [rows, busca, nomes]);
  const filtrando = filtro.acao !== 'todas' || filtro.resultado !== 'todos' || busca.trim() !== '';

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <CardTitle className="flex items-center gap-2">
            <ClipboardList className="h-5 w-5" aria-hidden="true" />
            Auditoria de operações XBZ
          </CardTitle>
          <CardDescription>
            Quem mexeu no carrinho, gerou ou cancelou pedido e alterou portador no portal XBZ, com
            resultado. Mostra as {CARRINHO_LOG_LIMITE} operações mais recentes do grupo; CPF e RG
            ficam mascarados.
          </CardDescription>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => refetch()}
          disabled={isLoading || isRefetching}
          aria-label="Recarregar auditoria das operações XBZ"
        >
          <RefreshCw className={`mr-2 h-4 w-4 ${isRefetching ? 'animate-spin' : ''}`} aria-hidden="true" />
          Recarregar
        </Button>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-4">
          <div className="relative flex-1 min-w-[16rem]">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden="true" />
            <Input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Usuário, ação, erro ou número do pedido"
              className="pl-9"
              aria-label="Filtrar operações XBZ"
            />
          </div>
          <Select value={filtro.acao} onValueChange={(acao) => setFiltro((f) => ({ ...f, acao }))}>
            <SelectTrigger className="w-60" aria-label="Filtro de ação">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todas">Todas as ações</SelectItem>
              {Object.entries(XBZ_ACOES_CARRINHO).map(([chave, rotulo]) => (
                <SelectItem key={chave} value={chave}>{rotulo}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={filtro.resultado}
            onValueChange={(v) => setFiltro((f) => ({ ...f, resultado: v as FiltroResultadoLog }))}
          >
            <SelectTrigger className="w-44" aria-label="Filtro de resultado">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos os resultados</SelectItem>
              <SelectItem value="sucesso">Com sucesso</SelectItem>
              <SelectItem value="erro">Com erro</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
          </div>
        ) : isError ? (
          <Alert variant="destructive">
            <AlertTitle>Não foi possível ler a auditoria</AlertTitle>
            <AlertDescription>{error instanceof Error ? error.message : String(error)}</AlertDescription>
          </Alert>
        ) : visiveis.length === 0 ? (
          <Alert>
            <AlertTitle>{filtrando ? 'Nenhuma operação corresponde aos filtros' : 'Nenhuma operação registrada'}</AlertTitle>
            <AlertDescription>
              {filtrando
                ? 'Ajuste ou limpe os filtros para ver as demais operações.'
                : 'Ainda não houve escrita no carrinho nem geração de pedido pelo portal XBZ.'}
            </AlertDescription>
          </Alert>
        ) : (
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Quando</TableHead>
                  <TableHead>Usuário</TableHead>
                  <TableHead>Ação</TableHead>
                  <TableHead>Resultado</TableHead>
                  <TableHead>Erro</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visiveis.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="whitespace-nowrap">{formatXbzDate(r.created_at)}</TableCell>
                    <TableCell title={r.user_id ?? undefined}>{usuarioLogLabel(r.user_id, nomes)}</TableCell>
                    <TableCell className="font-medium">{acaoCarrinhoLabel(r.action)}</TableCell>
                    <TableCell>
                      <Badge variant={r.success ? 'default' : 'destructive'}>
                        {r.success ? 'Sucesso' : 'Erro'}
                        {r.response_status ? ` (${r.response_status})` : ''}
                      </Badge>
                    </TableCell>
                    <TableCell className="max-w-[24rem] truncate" title={r.error_message ?? undefined}>
                      {r.error_message ?? '—'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
