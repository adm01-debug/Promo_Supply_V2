import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatCurrency } from "@/lib/utils";
import {
  ESTADO_ACEITE_LABELS,
  ESTADOS_ACEITE,
  podeRegistrarAceite,
  resumoAceite,
  quantidadeAceitaDoItem,
  type EstadoAceite,
  type ItemAceite,
} from "@/lib/devolucaoAceite";

interface Props {
  status: string;
  valorPedido: number;
  itens: ItemAceite[];
  onSalvar: (itens: { id: string; quantidade: number; quantidade_aceita: number; estado_item: string }[]) => Promise<boolean>;
}

/**
 * QA J8-25: o que o fornecedor aceitou, item por item. Sem isso o crédito saía
 * sempre pelo valor pedido, mesmo com peça recusada na triagem.
 */
export function DevolucaoAceiteSection({ status, valorPedido, itens, onSalvar }: Props) {
  const [editando, setEditando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [aceites, setAceites] = useState<Record<string, { quantidade: number; estado: EstadoAceite }>>({});

  if (itens.length === 0) return null;

  const podeEditar = podeRegistrarAceite(status);
  const resumo = resumoAceite(itens);
  const temTriagem = resumo.triados > 0;

  const abrirEdicao = () => {
    const inicial: Record<string, { quantidade: number; estado: EstadoAceite }> = {};
    for (const item of itens) {
      const estado = ESTADOS_ACEITE.includes(item.estado_item as EstadoAceite)
        ? (item.estado_item as EstadoAceite)
        : "aceito";
      inicial[item.id] = { quantidade: quantidadeAceitaDoItem(item), estado };
    }
    setAceites(inicial);
    setEditando(true);
  };

  const salvar = async () => {
    setSalvando(true);
    try {
      const payload = itens.map((item) => ({
        id: item.id,
        quantidade: item.quantidade,
        quantidade_aceita: aceites[item.id]?.quantidade ?? item.quantidade,
        estado_item: aceites[item.id]?.estado ?? "aceito",
      }));
      if (await onSalvar(payload)) setEditando(false);
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="space-y-2" data-testid="devolucao-aceite">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">O que o fornecedor aceitou</p>
        {podeEditar && !editando && (
          <Button variant="ghost" size="sm" onClick={abrirEdicao}>Registrar aceite</Button>
        )}
      </div>

      {editando ? (
        <div className="space-y-3">
          {itens.map((item) => {
            const linha = aceites[item.id] ?? { quantidade: item.quantidade, estado: "aceito" as EstadoAceite };
            return (
              <div key={item.id} className="space-y-1.5 rounded-lg border border-border/40 p-2">
                <p className="text-xs text-muted-foreground">
                  {item.descricao} — devolvidas {item.quantidade} · {formatCurrency(item.valor_unitario)} cada
                </p>
                <div className="flex items-end gap-2">
                  <div className="flex-1">
                    <Label htmlFor={`aceite-${item.id}`}>Aceitas</Label>
                    <Input
                      id={`aceite-${item.id}`}
                      type="number"
                      min={0}
                      max={item.quantidade}
                      step={1}
                      inputMode="numeric"
                      disabled={salvando}
                      value={linha.quantidade}
                      onChange={(e) => {
                        const valor = Number(e.target.value);
                        setAceites((atual) => ({
                          ...atual,
                          [item.id]: {
                            quantidade: Number.isFinite(valor) ? Math.max(0, Math.floor(valor)) : 0,
                            estado: atual[item.id]?.estado ?? "aceito",
                          },
                        }));
                      }}
                    />
                  </div>
                  <div className="flex-1">
                    <Label htmlFor={`estado-${item.id}`}>Estado</Label>
                    <select
                      id={`estado-${item.id}`}
                      className="h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      disabled={salvando}
                      value={linha.estado}
                      onChange={(e) => {
                        const estado = e.target.value as EstadoAceite;
                        setAceites((atual) => ({
                          ...atual,
                          [item.id]: { quantidade: atual[item.id]?.quantidade ?? item.quantidade, estado },
                        }));
                      }}
                    >
                      {ESTADOS_ACEITE.map((estado) => (
                        <option key={estado} value={estado}>{ESTADO_ACEITE_LABELS[estado]}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            );
          })}
          <div className="flex gap-2">
            <Button size="sm" onClick={salvar} disabled={salvando} className="flex-1">
              {salvando ? "Salvando..." : "Salvar aceite"}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setEditando(false)} disabled={salvando} className="flex-1">
              Cancelar
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-1 text-sm">
          <div>
            <span className="text-muted-foreground">Crédito previsto:</span>{" "}
            <span className="font-semibold text-primary">{formatCurrency(resumo.valorAceito)}</span>
            {temTriagem && resumo.valorAceito !== valorPedido && (
              <span className="text-xs text-muted-foreground"> (pedido {formatCurrency(valorPedido)})</span>
            )}
          </div>
          {temTriagem ? (
            <p className="text-xs text-muted-foreground">
              {resumo.triados} de {resumo.totalItens} itens conferidos
              {resumo.itensComPerda > 0 ? ` · ${resumo.itensComPerda} com peça recusada` : ""}.
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">
              Nenhum aceite registrado: o crédito usa o valor pedido.
            </p>
          )}
          {podeEditar && !temTriagem && (
            <p className="text-xs text-muted-foreground">Se o fornecedor aceitou menos, registre aqui antes de emitir o crédito.</p>
          )}
        </div>
      )}
    </div>
  );
}
