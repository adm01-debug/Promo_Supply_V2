import { useEffect, useState } from "react";
import { ClipboardCheck, Loader2 } from "lucide-react";
import { format } from "date-fns/format";
import { parseISO } from "date-fns/parseISO";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  CRITERIOS_CHECKLIST,
  NOTA_MAXIMA,
  NOTA_MINIMA,
  formatarNota,
  listarChecklists,
  type ChecklistDraft,
  type ChecklistRegistrado,
} from "./recebimentoChecklist";

interface ReceivingChecklistCardProps {
  pedidoId: string;
  draft: ChecklistDraft;
  onChange: (draft: ChecklistDraft) => void;
  isOnline: boolean;
}

const NOTAS = Array.from({ length: NOTA_MAXIMA - NOTA_MINIMA + 1 }, (_, i) => NOTA_MINIMA + i);

export function ReceivingChecklistCard({ pedidoId, draft, onChange, isOnline }: ReceivingChecklistCardProps) {
  const [historico, setHistorico] = useState<ChecklistRegistrado[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!isOnline) return;
    let ativo = true;
    setCarregando(true);
    setErro(null);
    listarChecklists(pedidoId)
      .then(({ data, error }) => {
        if (!ativo) return;
        setHistorico(data);
        setErro(error);
      })
      .catch((e: unknown) => {
        if (ativo) setErro(e instanceof Error ? e.message : "erro desconhecido");
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });
    return () => {
      ativo = false;
    };
  }, [pedidoId, isOnline]);

  const atualizar = (parcial: Partial<ChecklistDraft>) => onChange({ ...draft, ...parcial });

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <ClipboardCheck className="w-4 h-4 text-primary" />
          Conferência de qualidade
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {!isOnline ? (
          <p className="text-sm text-muted-foreground">
            A conferência de qualidade só pode ser registrada com conexão. Registre a quantidade
            agora e faça a conferência de qualidade depois, ao reabrir o pedido online.
          </p>
        ) : (
          <>
            <div className="flex items-start gap-3">
              <Checkbox
                id="checklist-enabled"
                checked={draft.enabled}
                onCheckedChange={(v) => atualizar({ enabled: v === true })}
                className="mt-0.5"
              />
              <Label htmlFor="checklist-enabled" className="text-sm font-normal leading-snug cursor-pointer">
                Registrar conferência de qualidade deste recebimento
                <span className="block text-xs text-muted-foreground">
                  A nota geral é calculada pelo sistema (média das quatro notas) e alimenta o
                  desempenho do fornecedor.
                </span>
              </Label>
            </div>

            {draft.enabled && (
              <div className="space-y-4">
                {CRITERIOS_CHECKLIST.map(({ key, label }) => (
                  <div key={key} className="flex items-center justify-between gap-3">
                    <span id={`nota-${key}`} className="text-sm">{label}</span>
                    <div role="group" aria-labelledby={`nota-${key}`} className="flex gap-1">
                      {NOTAS.map((n) => (
                        <Button
                          key={n}
                          type="button"
                          size="icon"
                          variant={draft[key] === n ? "default" : "outline"}
                          className="h-8 w-8"
                          aria-pressed={draft[key] === n}
                          aria-label={`${label}: nota ${n}`}
                          onClick={() => atualizar({ [key]: n })}
                        >
                          {n}
                        </Button>
                      ))}
                    </div>
                  </div>
                ))}

                <div className="space-y-2">
                  <Label htmlFor="checklist-defeitos" className="text-sm">Defeitos encontrados</Label>
                  <Textarea
                    id="checklist-defeitos"
                    value={draft.defects_found}
                    onChange={(e) => atualizar({ defects_found: e.target.value })}
                    placeholder="Descreva avarias, falhas de gravação, itens divergentes..."
                    rows={2}
                  />
                </div>

                <div className="flex items-start gap-3">
                  <Checkbox
                    id="checklist-rejeitado"
                    checked={draft.rejected}
                    onCheckedChange={(v) => atualizar({ rejected: v === true })}
                    className="mt-0.5"
                  />
                  <Label htmlFor="checklist-rejeitado" className="text-sm font-normal cursor-pointer">
                    Rejeitar a entrega na conferência de qualidade
                  </Label>
                </div>
                {draft.rejected && (
                  <div className="space-y-2">
                    <Label htmlFor="checklist-motivo" className="text-sm">Motivo da rejeição</Label>
                    <Textarea
                      id="checklist-motivo"
                      value={draft.rejection_reason}
                      onChange={(e) => atualizar({ rejection_reason: e.target.value })}
                      rows={2}
                    />
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {isOnline && (
          <div className="space-y-2 border-t pt-3">
            <p className="text-xs font-medium text-muted-foreground">Conferências anteriores deste pedido</p>
            {carregando ? (
              <p className="text-xs text-muted-foreground flex items-center gap-2">
                <Loader2 className="w-3 h-3 animate-spin" /> Carregando...
              </p>
            ) : erro ? (
              <p className="text-xs text-destructive">Não foi possível carregar o histórico: {erro}</p>
            ) : historico.length === 0 ? (
              <p className="text-xs text-muted-foreground">Nenhuma conferência de qualidade registrada.</p>
            ) : (
              <ul className="space-y-2">
                {historico.map((h) => (
                  <li key={h.id} className="flex items-start justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <p className="text-xs text-muted-foreground">
                        {format(parseISO(h.inspection_date), "dd/MM/yyyy HH:mm")}
                      </p>
                      {h.defects_found && <p className="text-xs">Defeitos: {h.defects_found}</p>}
                      {h.rejection_reason && (
                        <p className="text-xs text-destructive">Motivo: {h.rejection_reason}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge variant={h.status === "rejected" ? "destructive" : "secondary"}>
                        {h.status === "rejected" ? "Rejeitado" : "Aprovado"}
                      </Badge>
                      <span className="font-medium">Nota {formatarNota(h.overall_score)}/{NOTA_MAXIMA}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
