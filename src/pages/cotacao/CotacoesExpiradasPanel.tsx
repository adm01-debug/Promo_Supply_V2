import { useState } from "react";
import { Clock, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatCurrency } from "@/lib/utils";
import { rotuloExpiracao, validadeSugeridaRenovacao, type CotacaoAPI } from "./cotacaoHelpers";

interface CotacoesExpiradasPanelProps {
  expiradas: CotacaoAPI[];
  mostrar: boolean;
  onAlternar: () => void;
  /** Quem pode criar cotacao (admin, coordenador, comprador). Os demais so veem. */
  podeRenovar: boolean;
  /** Cria a nova cotacao pendente; devolve true quando o banco gravou. */
  onRenovar: (cotacao: CotacaoAPI, validadeProposta: string) => Promise<boolean>;
}

/**
 * Cotacoes que o cron `check-expiry-alerts` expirou. Ficam fora do comparador
 * e nao podem ser selecionadas; aqui o comprador as ve (com o selo de data) e
 * pode abrir uma renovacao com nova validade.
 */
export function CotacoesExpiradasPanel({ expiradas, mostrar, onAlternar, podeRenovar, onRenovar }: CotacoesExpiradasPanelProps) {
  const [validade, setValidade] = useState(() => validadeSugeridaRenovacao());
  const [renovandoId, setRenovandoId] = useState<string | null>(null);

  if (expiradas.length === 0) return null;

  const renovar = async (cotacao: CotacaoAPI) => {
    setRenovandoId(cotacao.id);
    try {
      await onRenovar(cotacao, validade);
    } finally {
      setRenovandoId(null);
    }
  };

  return (
    <Card className="p-6 rounded-[2rem] border-amber-500/20 bg-amber-500/5" data-testid="cotacoes-expiradas">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Clock className="w-5 h-5 text-amber-400" />
          <p className="text-sm font-bold text-amber-200">
            {expiradas.length === 1
              ? "1 cotação expirou pela validade e saiu da comparação."
              : `${expiradas.length} cotações expiraram pela validade e saíram da comparação.`}
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={onAlternar} aria-pressed={mostrar}>
          {mostrar ? "Ocultar expiradas" : "Mostrar expiradas"}
        </Button>
      </div>

      {mostrar && (
        <div className="mt-6 space-y-4">
          {podeRenovar && (
            <div className="flex flex-wrap items-center gap-3">
              <label htmlFor="validade-renovacao" className="text-xs font-bold uppercase tracking-widest text-zinc-400">
                Nova validade
              </label>
              <Input
                id="validade-renovacao"
                type="date"
                className="w-44"
                min={validadeSugeridaRenovacao(new Date(), 0)}
                value={validade}
                onChange={(e) => setValidade(e.target.value)}
              />
              <span className="text-xs text-zinc-500">
                A renovação cria uma nova cotação pendente com o preço antigo; reconfirme o valor com o fornecedor.
              </span>
            </div>
          )}
          <ul className="space-y-2">
            {expiradas.map((c) => (
              <li
                key={c.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-white/5 bg-white/[0.02] px-4 py-3 opacity-80"
              >
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-bold text-zinc-200">{c.fornecedor}</span>
                  <Badge variant="outline" className="border-amber-500/30 text-amber-400 text-[10px] font-black uppercase tracking-widest">
                    {rotuloExpiracao(c.validadeProposta)}
                  </Badge>
                  {c.numero && <span className="text-xs text-zinc-500">{c.numero}</span>}
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-sm font-bold text-zinc-300">{formatCurrency(c.total)}</span>
                  {podeRenovar && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={renovandoId !== null || !validade || !c.fornecedor_id}
                      onClick={() => { void renovar(c); }}
                    >
                      <RefreshCw className="w-3.5 h-3.5 mr-2" />
                      {renovandoId === c.id ? "Renovando..." : "Renovar validade"}
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}
