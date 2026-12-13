import { Badge } from '@/components/ui/badge';
import { Star, CheckCircle2, AlertTriangle } from 'lucide-react';
import { type PurchaseRecord } from '@/hooks/usePurchaseHistory';
import { StatusIndicator, type StatusType } from '@/components/ui/indicators/StatusIndicator';

export const QualityStars = ({ rating }: { rating: number }) => (
  <div className="flex items-center gap-0.5">
    {[1, 2, 3, 4, 5].map((star) => (
      <Star
        key={star}
        className={`w-3 h-3 ${star <= rating ? "fill-warning text-warning" : "text-muted-foreground/30"}`}
      />
    ))}
    <span className="text-xs text-muted-foreground ml-1">({rating.toFixed(1)})</span>
  </div>
);

export const DeliveryBadge = ({ onTime }: { onTime: boolean }) => (
  <Badge
    variant={onTime ? "default" : "secondary"}
    className={`text-xs ${onTime ? "bg-success/10 text-success border-success/20" : "bg-warning/10 text-warning border-warning/20"}`}
  >
    {onTime ? <CheckCircle2 className="w-3 h-3 mr-1" /> : <AlertTriangle className="w-3 h-3 mr-1" />}
    {onTime ? "No prazo" : "Atrasado"}
  </Badge>
);

// Status do registro -> vocabulario semantico do StatusIndicator compartilhado
// (`@/components/ui/indicators`), o mesmo caminho que PriorityIndicator usa em
// PendingApprovalsList. O rotulo continua o do dominio de compras ("Enviado",
// "Devolvido"), que o componente aceita pela prop `label`; as cores sao os
// mesmos tokens do badge que existia aqui.
const STATUS_REGISTRO: Record<PurchaseRecord["status"], { status: StatusType; label: string }> = {
  pending: { status: "pending", label: "Pendente" },
  shipped: { status: "processing", label: "Enviado" },
  delivered: { status: "completed", label: "Entregue" },
  returned: { status: "cancelled", label: "Devolvido" },
};

export const StatusBadge = ({ status }: { status: PurchaseRecord["status"] }) => {
  const config = STATUS_REGISTRO[status] ?? STATUS_REGISTRO.pending;
  return <StatusIndicator status={config.status} label={config.label} size="sm" animated={false} />;
};

export const COLORS = [
  "hsl(var(--primary))", "hsl(142, 76%, 36%)", "hsl(221, 83%, 53%)",
  "hsl(262, 83%, 58%)", "hsl(38, 92%, 50%)",
];
