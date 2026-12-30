import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FileDown } from "lucide-react";
import { registrarPedidoDeExportacao, MOTIVO_MINIMO } from "@/features/exportacao/pedidoDeExportacao";
import { logger } from "@/lib/logger";
import type { Pagamento } from "@/hooks/usePagamentos";

interface Props {
  pagamentos: Pagamento[];
  filtros?: Record<string, unknown>;
}

/**
 * Etapa E181: a lista de pagamentos nao sai do sistema por botao.
 *
 * Antes havia aqui um "Exportar CSV/JSON" que baixava numero, fornecedor, NF,
 * valores e datas de todos os pagamentos filtrados. Planilha de pagamentos e
 * dado financeiro: fora do sistema, perde dono, perde trilha e vira copia sem
 * controle. O botao agora registra o PEDIDO de exportacao com motivo em
 * `audit_logs`, que e lido por quem trata a trilha -- nada e baixado.
 */
export const PagamentoExportPanel = ({ pagamentos, filtros }: Props) => {
  const [aberto, setAberto] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const registrarPedido = async () => {
    setEnviando(true);
    setErro(null);
    try {
      // O servico resolve o tenant e AVISA quando a trilha falha; insert direto
      // aqui deixava pedido sem empresa e sem registro em caso de erro.
      await registrarPedidoDeExportacao({
        origem: 'pagamentos',
        entidade: 'pagamento',
        quantidade: pagamentos.length,
        motivo,
        filtros,
      });
      setAberto(false);
      setMotivo('');
    } catch (e) {
      logger.error('Falha ao registrar pedido de exportacao', { error: e });
      setErro('Nao foi possivel registrar agora. Tente de novo.');
    } finally {
      setEnviando(false);
    }
  };
  if (pagamentos.length === 0) return null;
  return (
    <Dialog open={aberto} onOpenChange={setAberto}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <FileDown className="h-4 w-4" />
          Pedir exportacao
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Pedir exportacao dos pagamentos</DialogTitle>
          <DialogDescription>
            A planilha sai do sistema so por pedido registrado: {pagamentos.length} pagamento(s) nesta lista.
            {' '}Informe o motivo para o Financeiro conferir depois.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="motivo-exportacao">Motivo</Label>
          <Textarea
            id="motivo-exportacao"
            value={motivo}
            onChange={(ev) => setMotivo(ev.target.value)}
            placeholder="Ex.: conciliacao bancaria de dezembro, pedido do contador"
            rows={3}
          />
          {erro && <p className="text-sm text-destructive">{erro}</p>}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setAberto(false)} disabled={enviando}>Cancelar</Button>
          <Button onClick={registrarPedido} disabled={enviando || motivo.trim().length < MOTIVO_MINIMO}>
            {enviando ? 'Registrando...' : 'Registrar pedido'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
