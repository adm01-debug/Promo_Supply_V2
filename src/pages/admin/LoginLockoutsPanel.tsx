import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ShieldAlert, Unlock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/lib/feedbackToast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { carregarLockouts, desbloquear, estaBloqueadoAgora, type LockoutRow } from "./loginLockouts";

const CHAVE = ["admin-login-lockouts"] as const;

const mensagem = (e: unknown) => (e instanceof Error ? e.message : "Erro inesperado.");

const formatarData = (iso: string | null) => (iso ? new Date(iso).toLocaleString("pt-BR") : "—");

export const LoginLockoutsPanel = () => {
  const queryClient = useQueryClient();

  const lockouts = useQuery({ queryKey: CHAVE, queryFn: () => carregarLockouts(supabase) });

  const desbloquearMutation = useMutation({
    mutationFn: (row: LockoutRow) => desbloquear(supabase, row.id),
    onSuccess: (_d, row) => {
      toast.success(`${row.email} desbloqueado.`);
      void queryClient.invalidateQueries({ queryKey: CHAVE });
    },
    onError: (e) => toast.error(mensagem(e)),
  });

  return (
    <Card>
      <CardHeader className="border-b border-border/50 bg-muted/20">
        <CardTitle className="text-xl flex items-center gap-2">
          <ShieldAlert className="h-5 w-5 text-primary" /> Bloqueios de login
        </CardTitle>
        <CardDescription>
          Tentativa de login errada demais trava a conta sozinha; aqui dá para ver quem está sofrendo
          força bruta e destrancar uma conta legítima antes do tempo passar.
        </CardDescription>
      </CardHeader>
      <CardContent className="p-0">
        {lockouts.isLoading ? (
          <div className="p-6 space-y-3" role="status" aria-label="Carregando bloqueios">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : lockouts.isError ? (
          <p className="p-6 text-sm text-destructive">
            Falha ao carregar bloqueios: {mensagem(lockouts.error)}
          </p>
        ) : !lockouts.data || lockouts.data.length === 0 ? (
          <p className="p-10 text-center text-muted-foreground">
            Nenhum registro de tentativa de login malsucedida.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>E-mail</TableHead>
                <TableHead>Tentativas erradas</TableHead>
                <TableHead>Bloqueios no total</TableHead>
                <TableHead>Última tentativa</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Ação</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {lockouts.data.map((row) => {
                const bloqueado = estaBloqueadoAgora(row);
                return (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium">{row.email}</TableCell>
                    <TableCell>{row.failedAttempts}</TableCell>
                    <TableCell>{row.lockoutCount}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatarData(row.lastFailedAttempt)}
                    </TableCell>
                    <TableCell>
                      {bloqueado ? (
                        <Badge variant="destructive">Bloqueado até {formatarData(row.lockedUntil)}</Badge>
                      ) : (
                        <Badge variant="outline">Livre</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {bloqueado && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="gap-1"
                          disabled={desbloquearMutation.isPending}
                          onClick={() => desbloquearMutation.mutate(row)}
                        >
                          <Unlock className="h-4 w-4" /> Desbloquear agora
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
};

export default LoginLockoutsPanel;
