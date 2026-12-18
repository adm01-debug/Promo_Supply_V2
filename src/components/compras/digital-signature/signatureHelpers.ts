import { Pen, Check, X, Calendar } from 'lucide-react';

export interface SignatureRequest {
  id: string;
  documentName: string;
  documentType: 'contract' | 'order' | 'quote' | 'other';
  status: 'pending' | 'signed' | 'rejected' | 'expired';
  requestedBy: string;
  requestedAt: string;
  signedAt?: string;
  signerName?: string;
  signerEmail?: string;
  expiresAt: string;
  contractId?: string;
}

export const statusConfig = {
  pending: { label: 'Pendente', color: 'bg-warning/10 text-warning dark:bg-warning/15 dark:text-warning', icon: Pen },
  signed: { label: 'Assinado', color: 'bg-success/10 text-success dark:bg-success/15 dark:text-success', icon: Check },
  rejected: { label: 'Cancelado', color: 'bg-destructive/10 text-destructive dark:bg-destructive/15 dark:text-destructive', icon: X },
  expired: { label: 'Expirado', color: 'bg-muted text-muted-foreground', icon: Calendar },
};

export const documentTypeConfig = {
  contract: { label: 'Contrato', color: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400' },
  order: { label: 'Pedido', color: 'bg-info/10 text-info dark:bg-info/15 dark:text-info' },
  quote: { label: 'Cotação', color: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900/30 dark:text-cyan-400' },
  other: { label: 'Outro', color: 'bg-muted text-muted-foreground' },
};
