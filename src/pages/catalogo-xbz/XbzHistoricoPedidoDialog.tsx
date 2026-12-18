import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useXbzHistoricoStatus } from '@/hooks/useXbzAuditoria';
import { formatXbzDate } from './xbzHelpers';
import { campoHistoricoLabel, valorHistoricoLabel } from './xbzAuditoria';

interface XbzHistoricoPedidoDialogProps {
  pedidoNumero: string | null;
  onClose: () => void;
}

export function XbzHistoricoPedidoDialog({ pedidoNumero, onClose }: XbzHistoricoPedidoDialogProps) {
  const { data, isLoading, isError, error } = useXbzHistoricoStatus(pedidoNumero);
  const linhas = data ?? [];

  return (
    <Dialog open={pedidoNumero !== null} onOpenChange={(aberto) => { if (!aberto) onClose(); }}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Histórico do pedido {pedidoNumero}</DialogTitle>
          <DialogDescription>
            Mudanças de pagamento e de status logístico detectadas pela sincronização (a cada 30 min).
            Mudanças entre dois ciclos aparecem juntas, na hora em que foram detectadas.
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="space-y-3">
            {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
          </div>
        ) : isError ? (
          <Alert variant="destructive">
            <AlertTitle>Não foi possível ler o histórico</AlertTitle>
            <AlertDescription>{error instanceof Error ? error.message : String(error)}</AlertDescription>
          </Alert>
        ) : linhas.length === 0 ? (
          <Alert>
            <AlertTitle>Sem mudanças registradas</AlertTitle>
            <AlertDescription>
              A sincronização ainda não detectou mudança de pagamento ou de status neste pedido.
            </AlertDescription>
          </Alert>
        ) : (
          <div className="max-h-[60vh] overflow-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Detectado em</TableHead>
                  <TableHead>Campo</TableHead>
                  <TableHead>De</TableHead>
                  <TableHead>Para</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {linhas.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell className="whitespace-nowrap">{formatXbzDate(l.detectado_em)}</TableCell>
                    <TableCell><Badge variant="outline">{campoHistoricoLabel(l.campo)}</Badge></TableCell>
                    <TableCell>{valorHistoricoLabel(l.campo, l.valor_anterior)}</TableCell>
                    <TableCell className="font-medium">{valorHistoricoLabel(l.campo, l.valor_novo)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
