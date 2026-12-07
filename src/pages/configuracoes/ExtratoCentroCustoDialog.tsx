import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { formatCurrency, formatDateTime } from '@/lib/utils';

const LIMITE_LANCAMENTOS = 100;

type Props = {
  centro: { id: string; code?: string | null; name: string } | null;
  onClose: () => void;
};

/**
 * Extrato de `budget_transactions` do centro de custo (o gatilho
 * `tr_budget_transaction_update` soma esses lancamentos em
 * `cost_centers.committed_amount/used_amount`). Hoje a tabela pode estar vazia:
 * mostra "sem lancamentos", nunca valor inventado.
 */
export const ExtratoCentroCustoDialog = ({ centro, onClose }: Props) => {
  const { data, isLoading, error } = useQuery({
    queryKey: ['centro-custo-extrato', centro?.id],
    enabled: !!centro,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('budget_transactions')
        .select('id, type, amount, description, reference_type, created_at')
        .eq('cost_center_id', centro!.id)
        .order('created_at', { ascending: false })
        .limit(LIMITE_LANCAMENTOS);
      if (error) throw error;
      return data ?? [];
    },
  });

  return (
    <Dialog open={!!centro} onOpenChange={(aberto) => { if (!aberto) onClose(); }}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Extrato do orçamento</DialogTitle>
          <DialogDescription>
            {centro ? `${centro.code ? `${centro.code} - ` : ''}${centro.name}` : ''} · últimos {LIMITE_LANCAMENTOS} lançamentos
          </DialogDescription>
        </DialogHeader>
        {isLoading ? (
          <div className="flex justify-center py-8" role="status" aria-label="Carregando extrato">
            <Loader2 className="w-6 h-6 animate-spin text-primary" />
          </div>
        ) : error ? (
          <p className="py-8 text-center text-sm text-destructive" role="alert">
            Não foi possível carregar o extrato. Tente novamente.
          </p>
        ) : !data || data.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Nenhum lançamento de orçamento registrado para este centro de custo.
          </p>
        ) : (
          <div className="max-h-[60vh] overflow-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Descrição</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell className="whitespace-nowrap">{t.created_at ? formatDateTime(t.created_at) : '-'}</TableCell>
                    <TableCell>{t.type}</TableCell>
                    <TableCell>{t.description || t.reference_type || '-'}</TableCell>
                    <TableCell className="text-right">{formatCurrency(Number(t.amount))}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
