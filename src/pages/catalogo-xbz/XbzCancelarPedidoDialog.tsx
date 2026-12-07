import { useCallback, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { AlertTriangle, Ban, Loader2 } from 'lucide-react';
import { useXbzIntegration } from '@/hooks/useXbzIntegration';

interface XbzCancelarPedidoDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Numero do pedido ja pre-selecionado (quando aberto pela linha da tabela). */
  numeroPedido?: string;
  /** Chamado apos o cancelamento dar certo, para recarregar a lista. */
  onCancelado?: () => void;
}

/**
 * Cancelamento de pedido na XBZ. Acao irreversivel do lado do fornecedor, por
 * isso exige digitacao do numero do pedido antes de liberar o botao -- o mesmo
 * criterio de confirmacao explicita usado em `gerarPedidos`.
 *
 * O portal usa PUT em `CancelarPedido` desde nov/2026 (ver
 * `supabase/functions/_shared/xbz_client.ts:582`).
 */
export function XbzCancelarPedidoDialog({
  open, onOpenChange, numeroPedido = '', onCancelado,
}: XbzCancelarPedidoDialogProps) {
  const { loading, cancelarPedido } = useXbzIntegration();
  const [numero, setNumero] = useState(numeroPedido);
  const [confirmacao, setConfirmacao] = useState('');
  const [erro, setErro] = useState<string | null>(null);

  const alvo = numero.trim().toUpperCase();
  const digitouIgual = alvo.length > 0 && confirmacao.trim().toUpperCase() === alvo;
  const podeCancelar = digitouIgual && !loading;

  const handleCancelar = useCallback(async () => {
    if (!podeCancelar) return;
    setErro(null);
    const ok = await cancelarPedido(alvo);
    if (ok) {
      setConfirmacao('');
      onCancelado?.();
      onOpenChange(false);
    } else {
      setErro('A XBZ nao confirmou o cancelamento. Confira se o pedido ainda pode ser cancelado e tente de novo.');
    }
  }, [podeCancelar, cancelarPedido, alvo, onCancelado, onOpenChange]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Ban className="h-5 w-5 text-destructive" aria-hidden="true" />
            Cancelar pedido na XBZ
          </DialogTitle>
          <DialogDescription>
            O cancelamento e feito direto no portal da XBZ e nao pode ser desfeito por aqui.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="xbz-cancel-numero">Numero do pedido</Label>
            <Input
              id="xbz-cancel-numero"
              value={numero}
              onChange={(e) => { setNumero(e.target.value); setConfirmacao(''); }}
              placeholder="ex.: P9481340"
              autoComplete="off"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="xbz-cancel-confirmacao">
              Digite o numero acima para confirmar
            </Label>
            <Input
              id="xbz-cancel-confirmacao"
              value={confirmacao}
              onChange={(e) => setConfirmacao(e.target.value)}
              placeholder={alvo || 'numero do pedido'}
              autoComplete="off"
              aria-invalid={confirmacao.length > 0 && !digitouIgual}
            />
          </div>

          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            <AlertDescription>
              O pedido sera cancelado no fornecedor. Itens, frete e condicoes de pagamento
              deixam de valer e o estorno, se houver, e tratado pela XBZ.
            </AlertDescription>
          </Alert>

          {erro ? (
            <p className="text-sm text-destructive" role="alert">{erro}</p>
          ) : null}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
            Voltar
          </Button>
          <Button variant="destructive" onClick={handleCancelar} disabled={!podeCancelar}>
            {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            Cancelar pedido
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
