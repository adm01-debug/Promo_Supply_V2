import { useState } from 'react';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { usePedidoExportacao, ROTULOS_ORIGEM } from './estadoPedidoExportacao';
import { registrarPedidoDeExportacao, MOTIVO_MINIMO } from './pedidoDeExportacao';

/**
 * Etapa E181: unico botao de exportacao do sistema de compras.
 *
 * Ele nao gera arquivo. Registra o pedido (quem, o que, quantas linhas, com
 * qual recorte e por que) na trilha de auditoria, que e o caminho existente
 * para dado sair com dono. Montado uma vez no layout; qualquer tela so chama
 * `usePedidoExportacao().pedir({...})`.
 */
export function DialogoPedidoExportacao() {
  const pedido = usePedidoExportacao((s) => s.pedido);
  const fechar = usePedidoExportacao((s) => s.fechar);
  const [motivo, setMotivo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const nome = pedido ? ROTULOS_ORIGEM[pedido.origem] ?? pedido.origem : '';

  const enviar = async () => {
    if (!pedido) return;
    setEnviando(true);
    setErro(null);
    try {
      await registrarPedidoDeExportacao({ ...pedido, motivo });
      setMotivo('');
      fechar();
    } catch (e) {
      console.error('Falha ao registrar pedido de exportacao', e);
      setErro('Não foi possível registrar agora. Tente de novo.');
    } finally {
      setEnviando(false);
    }
  };

  const aoMudarAbertura = (aberto: boolean) => {
    if (aberto) return;
    setMotivo('');
    setErro(null);
    fechar();
  };

  return (
    <Dialog open={pedido !== null} onOpenChange={aoMudarAbertura}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Pedir exportação de {nome}</DialogTitle>
          <DialogDescription>
            {pedido?.quantidade ?? 0} registro(s) no recorte atual. O pedido vai para a trilha de
            auditoria; a planilha não é gerada na tela.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="motivo-pedido-exportacao">Motivo</Label>
          <Textarea
            id="motivo-pedido-exportacao"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder="Ex.: conciliação bancária de dezembro, pedido do contador"
            rows={3}
          />
          {erro && <p className="text-sm text-destructive">{erro}</p>}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => aoMudarAbertura(false)} disabled={enviando}>
            Cancelar
          </Button>
          <Button onClick={enviar} disabled={enviando || motivo.trim().length < MOTIVO_MINIMO}>
            {enviando ? 'Registrando...' : 'Registrar pedido'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}