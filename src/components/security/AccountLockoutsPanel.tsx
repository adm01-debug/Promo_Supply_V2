import { LockKeyhole, Loader2, Unlock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from '@/lib/feedbackToast';
import { formatDateTime } from '@/lib/utils';
import { bloqueioVigente, useAccountLockouts } from '@/hooks/useAccountLockouts';

export const AccountLockoutsPanel = () => {
  const { lockouts, destravar } = useAccountLockouts();

  const handleDestravar = async (email: string) => {
    try {
      await destravar.mutateAsync(email);
      toast.success(`Conta ${email} liberada`);
    } catch (error) {
      toast.error('Erro ao liberar conta: ' + (error as Error).message);
    }
  };

  if (lockouts.isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  if (lockouts.isError) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-sm text-destructive">
          Não foi possível carregar as contas bloqueadas: {(lockouts.error as Error).message}
        </CardContent>
      </Card>
    );
  }

  const linhas = lockouts.data || [];
  const agora = Date.now();
  const trancadas = linhas.filter((l) => bloqueioVigente(l, agora));
  const historico = linhas.filter((l) => !bloqueioVigente(l, agora));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <LockKeyhole className="w-5 h-5 text-destructive" />
          Contas Bloqueadas
        </CardTitle>
        <CardDescription>
          Contas trancadas por tentativas de senha erradas (5 falhas bloqueiam por até 30 minutos).
          Liberar zera as tentativas e permite um novo login na hora.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {trancadas.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <LockKeyhole className="w-12 h-12 mx-auto mb-4 opacity-20" />
            <p>Nenhuma conta bloqueada no momento</p>
          </div>
        ) : (
          <Table aria-label="Contas bloqueadas">
            <TableHeader>
              <TableRow>
                <TableHead>E-mail</TableHead>
                <TableHead>Tentativas</TableHead>
                <TableHead>Bloqueios acumulados</TableHead>
                <TableHead>Última falha</TableHead>
                <TableHead>Bloqueada até</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {trancadas.map((l) => (
                <TableRow key={l.email}>
                  <TableCell className="font-medium">{l.email}</TableCell>
                  <TableCell><Badge variant="secondary">{l.failed_attempts}</Badge></TableCell>
                  <TableCell>{l.lockout_count}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {l.last_failed_attempt ? formatDateTime(l.last_failed_attempt) : '—'}
                  </TableCell>
                  <TableCell className="text-sm">
                    {l.locked_until ? formatDateTime(l.locked_until) : '—'}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={destravar.isPending}
                      onClick={() => handleDestravar(l.email)}
                    >
                      <Unlock className="w-4 h-4 mr-2" />
                      Liberar
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}

        {historico.length > 0 && (
          <p className="text-xs text-muted-foreground">
            {historico.length} conta(s) com tentativas registradas, mas sem bloqueio em vigor.
          </p>
        )}
      </CardContent>
    </Card>
  );
};
