import { decidirAlcadaSolicitacao, rotuloInformativoAlcada } from '@/features/aprovacoes/alcadaSolicitacao';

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
  /**
   * Rotulo informativo (nunca normativo) da alcada DD-135 para este valor.
   * Ver `calcularRotuloAlcadaDD135` abaixo para as suposicoes assumidas.
   */
  alcadaDD135Label: string;
  /**
   * Prioridade crua de `solicitacoes.prioridade`
   * (`baixa | media | alta | urgente`). `urgente` continua existindo porque o
   * filtro e o contador da tela so olham esse corte; o campo novo permite
   * mostrar a faixa real em vez de esconder `alta` e `media`.
   */
  prioridade: 'baixa' | 'media' | 'alta' | 'urgente';
  escalado: boolean;
  /** Solicitacao criada pelo proprio usuario: ele nao aprova nem rejeita. */
  proprio?: boolean;
}

export type SortOption = 'prazo' | 'valor' | 'data';
export type FilterStatus = 'all' | 'urgente' | 'escalado' | 'normal';

/**
 * `solicitacoes.prioridade` e' `text` no banco (CHECK baixa|media|alta|urgente),
 * entao o tipo gerado nao estreita. Normaliza aqui para a UI nunca receber
 * string solta — valor desconhecido cai em 'media'.
 */
export function normalizarPrioridade(valor: string | null | undefined): PendingApprovalItem['prioridade'] {
  return valor === 'baixa' || valor === 'media' || valor === 'alta' || valor === 'urgente' ? valor : 'media';
}

/** Dados reais da solicitacao que o rotulo consegue ler hoje. */
export interface DadosAlcadaDD135 {
  /** Fornecedor homologado? Ainda nao ha coluna de homologacao em `fornecedores`. */
  fornecedorHomologado?: boolean;
  /** Cotacoes realmente anexadas (contadas em `cotacoes` por `solicitacao_id`). */
  cotacoesAnexadas?: number;
}

/**
 * Rotulo informativo da alcada DD-135 (docs/pendencias/_indice.md:259-273)
 * para o valor da solicitacao. Quando `dados` nao vem, assume
 * `fornecedorHomologado: true` e `cotacoesAnexadas: 0` — no instante em que o
 * workflow nasce, a solicitacao normalmente ainda nao tem fornecedor (8 de 296
 * linhas em producao). Quem tem a contagem real passa `cotacoesAnexadas`
 * (o certo para "faltam N cotacoes") mas `fornecedorHomologado` continua
 * suposto: nao existe coluna de homologacao em `fornecedores`, a regra DD-43
 * decide isso por fora. SO LEITURA: nunca controla botao de aprovacao.
 */
export function calcularRotuloAlcadaDD135(valor: number, dados?: DadosAlcadaDD135): string {
  return rotuloInformativoAlcada(
    decidirAlcadaSolicitacao({
      valorTotal: valor,
      fornecedorHomologado: dados?.fornecedorHomologado ?? true,
      cotacoesAnexadas: dados?.cotacoesAnexadas ?? 0,
    })
  );
}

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
