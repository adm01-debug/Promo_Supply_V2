import { useId } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Trash2 } from 'lucide-react';
import type { XbzCarrinhoItem } from '@/hooks/useXbzIntegration';

import { formatBRL, validarQuantidade } from './xbzHelpers';
import {
  avisoAbaixoDoMinimo, itemAlterado, marcadoParaEnvio, pendenciasParaPedido, positivo, sinalizado,
  type XbzItemEdicao,
} from './xbzCarrinho';

export interface XbzOpcao {
  id: number;
  nome: string;
}

interface XbzCarrinhoItemRowProps {
  item: XbzCarrinhoItem;
  edicao: XbzItemEdicao;
  entregas: XbzOpcao[];
  pagamentos: XbzOpcao[];
  empresas: XbzOpcao[];
  canWrite: boolean;
  ocupado: boolean;
  onEditar: (mudanca: XbzItemEdicao) => void;
  onDescartar: () => void;
  onSalvar: () => void;
  onRemover: () => void;
}

interface CampoOpcaoProps {
  rotulo: string;
  valor: number;
  opcoes: XbzOpcao[];
  disabled: boolean;
  onChange: (id: number) => void;
}

function CampoOpcao({ rotulo, valor, opcoes, disabled, onChange }: CampoOpcaoProps) {
  const id = useId();
  // Valor gravado que a lista não traz (ou lista que não carregou) continua visível.
  const lista = valor && !opcoes.some((o) => o.id === valor)
    ? [...opcoes, { id: valor, nome: `Código ${valor}` }]
    : opcoes;
  return (
    <div className="space-y-1">
      <Label htmlFor={id}>{rotulo}</Label>
      <Select value={valor ? String(valor) : ''} onValueChange={(v) => onChange(Number(v))} disabled={disabled}>
        <SelectTrigger id={id}>
          <SelectValue placeholder="Escolha" />
        </SelectTrigger>
        <SelectContent>
          {lista.map((o) => (
            <SelectItem key={o.id} value={String(o.id)}>{o.nome}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export function XbzCarrinhoItemRow({
  item, edicao, entregas, pagamentos, empresas, canWrite, ocupado,
  onEditar, onDescartar, onSalvar, onRemover,
}: XbzCarrinhoItemRowProps) {
  const id = useId();
  const nome = String(item.produtoNome ?? item.produtoId ?? '—');
  const codigo = item.produtoCodigoComposto ?? item.produtoCodigoSistema;
  const semId = !positivo(item.id);
  const bloqueado = !canWrite || ocupado || semId;
  const alterado = itemAlterado(item, edicao);

  const quantidade = edicao.quantidade ?? String(item.quantidade ?? '');
  const multiplo = positivo(item.vendaEmMultiplos);
  // Só valida a quantidade que o usuário mudou: a que já veio da XBZ não pode
  // impedir salvar os outros campos (inclusive desmarcar o "Enviar").
  const quantidadeMudou = edicao.quantidade !== undefined && itemAlterado(item, { quantidade });
  const erroQuantidade = quantidadeMudou ? validarQuantidade(Number(quantidade), 1, multiplo) : null;
  const avisoMinimo = erroQuantidade ? null : avisoAbaixoDoMinimo(item, Number(quantidade));

  const enviar = edicao.gerarPedido === undefined ? marcadoParaEnvio(item) : edicao.gerarPedido === 1;
  const ciente = edicao.sobEncomendaCiente ?? sinalizado(item.sobEncomendaCiente);
  const pendencias = marcadoParaEnvio(item) ? pendenciasParaPedido(item) : [];
  const total = typeof item.precoTotalComTaxas === 'number' ? item.precoTotalComTaxas : null;

  return (
    <li className="space-y-4 rounded-lg border border-border p-4" aria-label={nome}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-medium">{nome}</p>
          {codigo ? <p className="text-xs text-muted-foreground">{codigo}</p> : null}
        </div>
        <div className="flex items-center gap-4">
          <p className="text-sm">
            <span className="text-muted-foreground">Total com impostos: </span>
            <span className="font-semibold">{formatBRL(total)}</span>
          </p>
          {canWrite ? (
            <Button
              size="sm"
              variant="ghost"
              onClick={onRemover}
              disabled={bloqueado}
              aria-label="Remover item do carrinho XBZ"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </Button>
          ) : null}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1">
          <Label htmlFor={`${id}-qtd`}>Quantidade</Label>
          <Input
            id={`${id}-qtd`}
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            value={quantidade}
            onChange={(e) => onEditar({ quantidade: e.target.value })}
            disabled={bloqueado}
            aria-invalid={erroQuantidade !== null}
          />
          {multiplo > 1 ? <p className="text-xs text-muted-foreground">Múltiplo de {multiplo}</p> : null}
          {erroQuantidade ? <p className="text-xs text-destructive">{erroQuantidade}</p> : null}
          {avisoMinimo ? <p className="text-xs text-warning">{avisoMinimo}</p> : null}
        </div>
        <CampoOpcao
          rotulo="Entrega"
          valor={edicao.entregaTipoId ?? positivo(item.entregaTipoId)}
          opcoes={entregas}
          disabled={bloqueado}
          onChange={(entregaTipoId) => onEditar({ entregaTipoId })}
        />
        <CampoOpcao
          rotulo="Pagamento"
          valor={edicao.pagtoTipoSelecionadoId ?? positivo(item.pagtoTipoSelecionadoId)}
          opcoes={pagamentos}
          disabled={bloqueado}
          onChange={(pagtoTipoSelecionadoId) => onEditar({ pagtoTipoSelecionadoId })}
        />
        <CampoOpcao
          rotulo="Empresa"
          valor={edicao.pedidoPessoaId ?? positivo(item.pedidoPessoaId)}
          opcoes={empresas}
          disabled={bloqueado}
          onChange={(pedidoPessoaId) => onEditar({ pedidoPessoaId })}
        />
        <div className="space-y-1">
          <Label htmlFor={`${id}-oc`}>Ordem de compra</Label>
          <Input
            id={`${id}-oc`}
            value={edicao.clienteOC ?? String(item.clienteOC ?? '')}
            onChange={(e) => onEditar({ clienteOC: e.target.value })}
            disabled={bloqueado}
          />
        </div>
        <div className="space-y-1 lg:col-span-3">
          <Label htmlFor={`${id}-obs`}>Observações</Label>
          <Textarea
            id={`${id}-obs`}
            value={edicao.pedidoDetalhes ?? String(item.pedidoDetalhes ?? '')}
            onChange={(e) => onEditar({ pedidoDetalhes: e.target.value })}
            disabled={bloqueado}
          />
        </div>
      </div>

      {item.duplicidadeDetectada ? (
        <p className="text-sm text-warning">
          Possível pedido duplicado.{item.duplicidadeDetalhes ? ` ${String(item.duplicidadeDetalhes)}` : ''}
        </p>
      ) : null}

      {item.sobEncomendaAviso ? (
        <div className="space-y-2">
          <p className="text-sm text-warning">
            {typeof item.sobEncomendaAviso === 'string' ? item.sobEncomendaAviso : 'Item sob encomenda.'}
          </p>
          <div className="flex items-center gap-2">
            <Checkbox
              id={`${id}-ciente`}
              checked={ciente}
              onCheckedChange={(v) => onEditar({ sobEncomendaCiente: v === true })}
              disabled={bloqueado}
            />
            <Label htmlFor={`${id}-ciente`}>Ciente sob encomenda</Label>
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Checkbox
            id={`${id}-enviar`}
            checked={enviar}
            onCheckedChange={(v) => onEditar({ gerarPedido: v === true ? 1 : 0 })}
            disabled={bloqueado}
          />
          <Label htmlFor={`${id}-enviar`}>Enviar</Label>
          {pendencias.length > 0 ? (
            <span className="text-xs text-destructive">Falta: {pendencias.join(', ')}</span>
          ) : null}
        </div>
        {semId ? (
          <p className="text-xs text-muted-foreground">
            A XBZ não informou o identificador deste item: altere-o no portal da XBZ.
          </p>
        ) : null}
        {canWrite && alterado ? (
          <div className="flex gap-2">
            <Button size="sm" variant="ghost" onClick={onDescartar} disabled={ocupado}>
              Descartar
            </Button>
            <Button size="sm" onClick={onSalvar} disabled={bloqueado || erroQuantidade !== null}>
              Salvar item
            </Button>
          </div>
        ) : null}
      </div>
    </li>
  );
}
