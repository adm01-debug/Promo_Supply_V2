export interface PendingApprovalItem {
  id: string;
  workflow_id: string;
  solicitacao_id: string;
  solicitacao_numero: string;
  descricao: string;
  solicitante: string;
  valor: number;
  categoria: string;
  data_solicitacao: string;
  prazo_limite: string;
  etapa_atual: number;
  total_etapas: number;
  aprovadores_anteriores: string[];
  urgente: boolean;
  escalado: boolean;
}

export type SortOption = 'prazo' | 'valor' | 'data';
export type FilterStatus = 'all' | 'urgente' | 'escalado' | 'normal';

export const getTimeStatus = (prazoLimite: string) => {
  const now = new Date();
  const deadline = new Date(prazoLimite);
  const diffMs = deadline.getTime() - now.getTime();
  const diffHours = diffMs / (1000 * 60 * 60);

  if (diffHours < 0) {
    return { 
      status: "overdue", 
      color: "text-destructive", 
      bgColor: "bg-destructive",
      label: `Atrasado ${Math.abs(Math.round(diffHours))}h`
    };
  }
  if (diffHours <= 4) {
    return { 
      status: "critical", 
      color: "text-warning", 
      bgColor: "bg-warning",
      label: `${Math.round(diffHours)}h restantes`
    };
  }
  return { 
    status: "normal", 
    color: "text-info", 
    bgColor: "bg-info",
    label: `${Math.round(diffHours)}h restantes`
  };
};

export const getTimeProgress = (dataSolicitacao: string, prazoLimite: string) => {
  const start = new Date(dataSolicitacao).getTime();
  const end = new Date(prazoLimite).getTime();
  const now = Date.now();
  const progress = ((now - start) / (end - start)) * 100;
  return Math.min(Math.max(progress, 0), 100);
};
