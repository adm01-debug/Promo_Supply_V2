import { useState } from "react";
import { RotateCcw, ThumbsDown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatCurrency } from "@/lib/utils";
import { type CotacaoAPI } from "./cotacaoHelpers";

interface CotacoesRejeitadasPanelProps {
  rejeitadas: CotacaoAPI[];
  mostrar: boolean;
  onAlternar: () => void;
  /** Quem pode mexer em cotacao (admin, coordenador, comprador). Os demais so veem. */
  podeReabrir: boolean;
  /** Devolve a cotacao para 'pendente'; true quando o banco gravou. */
  onReabrir: (cotacao: CotacaoAPI) => Promise<boolean>;
}

/**
 * Propostas que o comprador recusou. Ficam fora do comparador e do ranking,
 * mas continuam visiveis com o motivo: e o historico de por que o fornecedor
 * foi descartado. Reabrir devolve a cotacao para 'pendente' — a unica saida
 * que `validate_cotacao_status_transition` admite a partir de 'rejeitada'.
 */
export function CotacoesRejeitadasPanel({
  rejeitadas,
  mostrar,
  onAlternar,
  podeReabrir,
  onReabrir,
}: CotacoesRejeitadasPanelProps) {
  const [reabrindoId, setReabrindoId] = useState<string | null>(null);

  if (rejeitadas.length === 0) return null;

  const reabrir = async (cotacao: CotacaoAPI) => {
    setReabrindoId(cotacao.id);
    try {
      await onReabrir(cotacao);
    } finally {
      setReabrindoId(null);
    }
  };

  return (
    <Card className="p-6 rounded-[2rem] border-rose-500/20 bg-rose-500/5" data-testid="cotacoes-rejeitadas">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <ThumbsDown className="w-5 h-5 text-rose-400" />
          <p className="text-sm font-bold text-rose-200">
            {rejeitadas.length === 1
              ? "1 proposta recusada saiu da comparação."
              : `${rejeitadas.length} propostas recusadas saíram da comparação.`}
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={onAlternar} aria-pressed={mostrar}>
          {mostrar ? "Ocultar recusadas" : "Mostrar recusadas"}
        </Button>
      </div>

      {mostrar && (
        <ul className="mt-6 space-y-2">
          {rejeitadas.map((c) => (
            <li
              key={c.id}
              className="flex flex-col gap-2 rounded-2xl border border-white/5 bg-white/[0.02] px-4 py-3 opacity-90"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-bold text-zinc-200">{c.fornecedor}</span>
                  <Badge
                    variant="outline"
                    className="border-rose-500/30 text-rose-400 text-[10px] font-black uppercase tracking-widest"
                  >
                    Recusada
                  </Badge>
                  {c.numero && <span className="text-xs text-zinc-500">{c.numero}</span>}
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-sm font-bold text-zinc-300">{formatCurrency(c.total)}</span>
                  {podeReabrir && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={reabrindoId !== null}
                      onClick={() => {
                        void reabrir(c);
                      }}
                      aria-label={`Reabrir cotação de ${c.fornecedor}`}
                    >
                      <RotateCcw className="w-3.5 h-3.5 mr-2" />
                      {reabrindoId === c.id ? "Reabrindo..." : "Reabrir"}
                    </Button>
                  )}
                </div>
              </div>
              {c.justificativa ? (
                <p className="text-xs text-zinc-400">
                  <span className="font-bold text-zinc-500">Motivo:</span> {c.justificativa}
                </p>
              ) : (
                <p className="text-xs text-zinc-600">Recusada sem motivo registrado.</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
