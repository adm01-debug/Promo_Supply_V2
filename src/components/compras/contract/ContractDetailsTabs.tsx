import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Clock, DollarSign, ShieldAlert, AlertTriangle,
} from "lucide-react";
import type { Contract } from "@/types/contract";

export function ContractSLAReadonlyTab({ contract }: { contract: Contract }) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="border-destructive/30">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-destructive flex items-center gap-2"><Clock className="w-4 h-4" />Prazo de Entrega</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{contract.sla_delivery_days ?? 30} dias</p>
            <p className="text-xs text-muted-foreground">Máximo para entrega</p>
          </CardContent>
        </Card>
        <Card className="border-destructive/30">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-destructive flex items-center gap-2"><DollarSign className="w-4 h-4" />Multa por Atraso</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{contract.penalty_rate_per_day ?? 0.5}%<span className="text-sm font-normal">/dia</span></p>
            <p className="text-xs text-muted-foreground">Teto: {contract.penalty_cap_percent ?? 20}% do pedido</p>
          </CardContent>
        </Card>
        <Card className="border-destructive/30">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-destructive flex items-center gap-2"><ShieldAlert className="w-4 h-4" />Score Mínimo</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{contract.min_supplier_score ?? 3.0}<span className="text-sm font-normal">/5.0</span></p>
            <p className="text-xs text-muted-foreground">{contract.auto_block_below_score !== false ? "🔒 Auto-bloqueio ativo" : "Sem auto-bloqueio"}</p>
          </CardContent>
        </Card>
      </div>
      <Card className="border-amber-300 dark:border-amber-700">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2"><AlertTriangle className="w-4 h-4 text-warning" />Qualidade & Devolução</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <p className="text-sm"><strong>Score mínimo qualidade:</strong> {contract.min_quality_score ?? 3.0}/5.0</p>
          <p className="text-sm"><strong>Multa qualidade:</strong> {contract.quality_penalty_percent ?? 10}% sobre o lote</p>
          <p className="text-sm"><strong>Política de devolução:</strong> {contract.return_policy || "Conforme padrão"}</p>
        </CardContent>
      </Card>
    </div>
  );
}
