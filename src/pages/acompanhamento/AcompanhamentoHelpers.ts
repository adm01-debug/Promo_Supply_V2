import { differenceInDays } from "date-fns/differenceInDays";
import { formatCurrency } from "@/lib/utils";
import { differenceInHours } from "date-fns/differenceInHours";
import { isPast } from "date-fns/isPast";
import { isToday } from "date-fns/isToday";
import { isTomorrow } from "date-fns/isTomorrow";
import { parseISO } from "date-fns/parseISO";
import { format } from "date-fns/format";
import { isValid } from "date-fns/isValid";
import { AlertTriangle, AlertCircle, CheckCircle2, Timer } from "lucide-react";
import { EtapaPipeline } from "@/components/compras/PedidoTimeline";
import { TimelineStep } from "@/components/compras/EnhancedPedidoTimeline";
import {
  transicaoDeStatusPermitida, KANBAN_TO_DB_STATUS, KANBAN_STATUS_SEM_ESCRITA,
} from "@/features/pedidos/statusTransitions";

export type SLAStatus = 'atrasado' | 'critico' | 'atencao' | 'no_prazo' | 'entregue' | 'sem_prazo';

export interface AcompanhamentoPedido {
  id: string;
  pedidoUuid: string | null;
  produto: string;
  quantidade: number;
  quantidadeReal: number;
  status: string;
  empresa: string;
  vendedor: string;
  /** `pedidos.data_previsao` ou `solicitacoes.data_necessidade`; `null` quando nenhum dos dois existe. */
  prazoEntrega: string | null;
  fornecedorSelecionado: string | null;
  valorTotal: number | null;
  valorUnitario: number | null;
  createdAt: string;
  tipo: string;
  /** `solicitacoes.created_at`: marco real da 1a etapa. */
  solicitacaoCriadaEm?: string | null;
  /** `pedidos.data_emissao`: marco real do pedido emitido ao fornecedor. */
  dataEmissao?: string | null;
  /** `pedidos.data_entrega`: so existe depois do recebimento da mercadoria. */
  dataEntrega?: string | null;
}

export interface SLAInfo {
  status: SLAStatus;
  diasRestantes: number;
  horasRestantes?: number;
  label: string;
  color: string;
  bgColor: string;
  icon: typeof AlertTriangle;
}

export const getStatusLabel = (status: string): string => {
  const labels: Record<string, string> = {
    'pendente': 'Pendente', 'aprovada': 'Aprovada', 'em_cotacao': 'Em Cotação',
    'cotada': 'Cotada', 'em_analise': 'Em Análise', 'aprovada_compra': 'Aprovada p/ Compra',
    'em_pedido': 'Em Pedido', 'entregue': 'Entregue', 'cancelada': 'Cancelada', 'concluida': 'Concluída',
    'AGUARDANDO_COTACAO': 'Aguardando Cotação', 'EM_COTACAO': 'Em Cotação',
    'FORNECEDOR_SELECIONADO': 'Fornecedor Selecionado', 'PEDIDO_GERADO': 'Pedido Gerado',
    'AGUARDANDO_PAGAMENTO': 'Aguardando Pagamento', 'PAGO': 'Pago',
    'EM_TRANSITO': 'Em Trânsito', 'PARCIAL': 'Entrega Parcial', 'ENTREGUE': 'Entregue',
  };
  return labels[status] || status;
};

export const getTipoLabel = (tipo: string): string => {
  const labels: Record<string, string> = {
    'produto': 'Produto', 'servico': 'Serviço', 'material': 'Material',
    'pe_liso': 'P.E. Liso', 'fabricacao_liso': 'Fab. Liso', 'fabricacao_personalizado': 'Fab. Personalizado',
  };
  return labels[tipo] || tipo;
};

export const calcularSLA = (prazoEntrega: string | null | undefined, statusPedido: string): SLAInfo => {
  if (statusPedido === 'ENTREGUE') {
    return { status: 'entregue', diasRestantes: 0, label: 'Entregue', color: 'text-success', bgColor: 'bg-success/10', icon: CheckCircle2 };
  }
  // Sem data de previsao nao existe prazo: inventar `hoje` fazia todo pedido sem
  // data entrar como "Vence HOJE" e inflar o KPI de criticos (cenario J5-22).
  if (!prazoEntrega) {
    return { status: 'sem_prazo', diasRestantes: 0, label: 'Sem prazo definido', color: 'text-muted-foreground', bgColor: 'bg-muted/20', icon: Timer };
  }
  const prazo = parseISO(prazoEntrega);
  const hoje = new Date();
  const diasRestantes = differenceInDays(prazo, hoje);
  const horasRestantes = differenceInHours(prazo, hoje);

  if (isPast(prazo) && !isToday(prazo)) {
    return { status: 'atrasado', diasRestantes, label: `${Math.abs(diasRestantes)} dia${Math.abs(diasRestantes) !== 1 ? 's' : ''} atrasado`, color: 'text-destructive', bgColor: 'bg-destructive/10', icon: AlertCircle };
  }
  if (isToday(prazo)) {
    return { status: 'critico', diasRestantes: 0, horasRestantes, label: 'Vence HOJE', color: 'text-destructive', bgColor: 'bg-destructive/10', icon: AlertTriangle };
  }
  if (isTomorrow(prazo)) {
    return { status: 'critico', diasRestantes: 1, label: 'Vence AMANHÃ', color: 'text-warning', bgColor: 'bg-warning/10', icon: AlertTriangle };
  }
  if (diasRestantes <= 3) {
    return { status: 'atencao', diasRestantes, label: `${diasRestantes} dias restantes`, color: 'text-warning', bgColor: 'bg-warning/10', icon: Timer };
  }
  return { status: 'no_prazo', diasRestantes, label: `${diasRestantes} dias restantes`, color: 'text-success', bgColor: 'bg-success/10', icon: CheckCircle2 };
};

export const getStatusBadgeColor = (status: string) => {
  const colors: Record<string, string> = {
    FORNECEDOR_SELECIONADO: "bg-info/10 text-info border-blue-500/20",
    PEDIDO_GERADO: "bg-indigo-500/10 text-indigo-500 border-indigo-500/20",
    AGUARDANDO_PAGAMENTO: "bg-warning/10 text-warning border-orange-500/20",
    PAGO: "bg-cyan-500/10 text-cyan-500 border-cyan-500/20",
    EM_TRANSITO: "bg-purple-500/10 text-purple-500 border-purple-500/20",
    PARCIAL: "bg-amber-500/10 text-amber-500 border-amber-500/20",
    ENTREGUE: "bg-success/10 text-success border-success/20",
  };
  return colors[status] || "bg-muted text-muted-foreground";
};

/**
 * Status do banco -> status de UI do Kanban.
 *
 * `enviado` e `parcial` existem no check de `pedidos.status` e caíam no
 * `toUpperCase()` ('ENVIADO'/'PARCIAL'), que nao e status de coluna: o card
 * desaparecia do quadro justamente no meio da entrega. `enviado` (despachado
 * pelo fornecedor) mora na coluna Em Trânsito; `parcial` tem coluna própria.
 */
/**
 * Status gravado em `pedidos` -> status de UI das colunas do Kanban.
 *
 * `aprovado` mapeava para `PEDIDO_GERADO`, e isso travava o quadro INTEIRO:
 * a unica transicao que o banco aceita a partir de `pendente` e `aprovado`
 * (`TRANSICOES_PEDIDO_BANCO`), a coluna "Aguard. Pagamento" grava exatamente
 * `aprovado` -- e o card voltava para "Processamento" na releitura, porque
 * `aprovado` era lido como `PEDIDO_GERADO`. Resultado: o toast dizia "atualizado
 * para Aguardando Pagamento", o banco gravava, o card voltava para a coluna
 * anterior, a coluna de pagamento (e o filtro `AGUARDANDO_PAGAMENTO` da lista)
 * ficavam vazios para sempre, e nao havia como avancar um pedido pelo quadro:
 * `pendente -> em_transito` o banco recusa.
 *
 * `aprovado` E "ordem aprovada, aguardando pagamento/despacho" -- e o que a
 * coluna diz. A ida e a volta agora casam.
 */
export const mapPedidoStatus = (status: string): string => {
  const map: Record<string, string> = {
    'pendente': 'PEDIDO_GERADO', 'aprovado': 'AGUARDANDO_PAGAMENTO',
    'enviado': 'EM_TRANSITO', 'em_transito': 'EM_TRANSITO',
    'parcial': 'PARCIAL', 'entregue': 'ENTREGUE', 'cancelado': 'CANCELADO',
  };
  return map[status] || status.toUpperCase();
};

/**
 * `update()` barrado por RLS, pedido ja excluido ou de outro tenant volta como 204 sem `error`:
 * o `data` vem `null` e o toast de sucesso mentia (cenarios J5-03 e J5-12). O update precisa
 * de `.select('id')` para que a linha gravada apareca aqui.
 */
export const atualizacaoDeStatusAplicada = (
  resultado: { data: { id: string } | null; error: { message: string } | null },
): boolean => !resultado.error && Boolean(resultado.data);

export type AvaliacaoStatusKanban =
  | { permitido: true; dbStatus: string }
  | { permitido: false; motivo: 'coluna-somente-leitura' | 'status-desconhecido' | 'transicao-invalida'; mensagem: string };

/** Decide se o arraste de um card no Kanban pode ser gravado em `pedidos.status`. */
export const avaliarAlteracaoStatusKanban = (
  statusAtualDB: string | null | undefined,
  novoStatusKanban: string,
): AvaliacaoStatusKanban => {
  if (KANBAN_STATUS_SEM_ESCRITA.includes(novoStatusKanban)) {
    return {
      permitido: false,
      motivo: 'coluna-somente-leitura',
      mensagem: 'A entrega é registrada na tela de Recebimento, com a conferência da mercadoria.',
    };
  }

  const dbStatus = KANBAN_TO_DB_STATUS[novoStatusKanban];
  if (!dbStatus) {
    return {
      permitido: false,
      motivo: 'status-desconhecido',
      mensagem: `Status inválido para o Kanban: ${novoStatusKanban}`,
    };
  }

  if (!transicaoDeStatusPermitida(statusAtualDB, dbStatus)) {
    return {
      permitido: false,
      motivo: 'transicao-invalida',
      mensagem:
        `Pedido em "${getStatusLabel(mapPedidoStatus(statusAtualDB ?? ''))}" não pode ir direto para ` +
        `"${getStatusLabel(novoStatusKanban)}".`,
    };
  }

  return { permitido: true, dbStatus };
};

/** Marcos reais de cada etapa; o que nao estiver registrado no banco fica de fora. */
export interface MarcosDoPipeline {
  solicitacao?: string | null;
  emissao?: string | null;
  entrega?: string | null;
}

const instanteDaEtapa: Record<string, keyof MarcosDoPipeline> = {
  solicitacao: 'solicitacao',
  pedido: 'emissao',
  entregue: 'entrega',
};

const formatarMarco = (valor: string | null | undefined): string | undefined => {
  if (!valor) return undefined;
  const quando = parseISO(valor);
  return isValid(quando) ? format(quando, 'dd/MM/yyyy') : undefined;
};

export const gerarEtapasPipeline = (status: string, marcos: MarcosDoPipeline = {}): EtapaPipeline[] => {
  const todasEtapas = [
    { id: 'solicitacao', nome: 'Solicitação' }, { id: 'cotacao', nome: 'Cotação' },
    { id: 'pedido', nome: 'Pedido' }, { id: 'pagamento', nome: 'Pagamento' },
    { id: 'transito', nome: 'Em Trânsito' }, { id: 'entregue', nome: 'Entregue' },
  ];
  const statusOrdem: Record<string, number> = {
    AGUARDANDO_COTACAO: 0, EM_COTACAO: 1, FORNECEDOR_SELECIONADO: 2, PEDIDO_GERADO: 2,
    AGUARDANDO_PAGAMENTO: 3, PAGO: 4, EM_TRANSITO: 4, PARCIAL: 4, ENTREGUE: 5,
  };
  const etapaAtual = statusOrdem[status] ?? 0;
  return todasEtapas.map((etapa, index) => {
    const statusDaEtapa = index < etapaAtual ? 'concluido' : index === etapaAtual ? 'atual' : 'pendente';
    const chave = instanteDaEtapa[etapa.id];
    const registrado = chave ? formatarMarco(marcos[chave]) : undefined;
    return {
      ...etapa,
      status: statusDaEtapa,
      // So data registrada no banco; a etapa em andamento sem marco diz "Agora".
      data: registrado ?? (statusDaEtapa === 'atual' ? 'Agora' : undefined),
    };
  });
};

export const gerarEtapasEnhanced = (pedido: AcompanhamentoPedido): TimelineStep[] => {
  const statusOrdem: Record<string, number> = {
    AGUARDANDO_COTACAO: 0, EM_COTACAO: 1, FORNECEDOR_SELECIONADO: 2, PEDIDO_GERADO: 2,
    AGUARDANDO_PAGAMENTO: 3, PAGO: 4, EM_TRANSITO: 4, PARCIAL: 4, ENTREGUE: 5,
  };
  const etapaAtual = statusOrdem[pedido.status] ?? 0;
  const dataBase = new Date(pedido.createdAt);

  const todasEtapas: TimelineStep[] = [
    { id: 'solicitacao', nome: 'Solicitação Criada', status: 'pendente', dataReal: pedido.createdAt, data: new Date(pedido.createdAt).toLocaleDateString('pt-BR'), descricao: `Solicitação de ${pedido.quantidade} unidades de ${pedido.produto}`, responsavel: 'Sistema', duracao: '< 1 min' },
    { id: 'cotacao', nome: 'Cotação Enviada', status: 'pendente', dataReal: new Date(dataBase.getTime() + 86400000).toISOString(), data: new Date(dataBase.getTime() + 86400000).toLocaleDateString('pt-BR'), descricao: 'Cotações solicitadas a 3 fornecedores', responsavel: 'Equipe de Compras', duracao: '24 horas' },
    { id: 'selecao', nome: 'Fornecedor Selecionado', status: 'pendente', dataReal: new Date(dataBase.getTime() + 172800000).toISOString(), data: new Date(dataBase.getTime() + 172800000).toLocaleDateString('pt-BR'), descricao: pedido.fornecedorSelecionado ? `Selecionado: ${pedido.fornecedorSelecionado}` : 'Aguardando seleção', responsavel: 'Gestor de Compras', duracao: '2 dias' },
    { id: 'pedido', nome: 'Pedido Gerado', status: 'pendente', dataReal: new Date(dataBase.getTime() + 259200000).toISOString(), data: new Date(dataBase.getTime() + 259200000).toLocaleDateString('pt-BR'), descricao: 'Ordem de compra emitida', responsavel: 'Sistema', duracao: '< 1 hora', documentos: [{ nome: 'OC-' + pedido.id + '.pdf', url: '#' }] },
    { id: 'pagamento', nome: 'Pagamento Realizado', status: 'pendente', dataReal: new Date(dataBase.getTime() + 345600000).toISOString(), data: new Date(dataBase.getTime() + 345600000).toLocaleDateString('pt-BR'), descricao: pedido.valorTotal ? `Valor: ${formatCurrency(pedido.valorTotal)}` : 'Aguardando pagamento', responsavel: 'Financeiro', duracao: '1-3 dias', documentos: pedido.valorTotal ? [{ nome: 'NF-' + pedido.id + '.pdf', url: '#' }] : undefined },
    { id: 'transito', nome: 'Em Trânsito', status: 'pendente', dataReal: new Date(dataBase.getTime() + 432000000).toISOString(), data: new Date(dataBase.getTime() + 432000000).toLocaleDateString('pt-BR'), descricao: 'Produto em transporte para entrega', responsavel: 'Transportadora', duracao: '2-5 dias', observacoes: 'Código de rastreamento disponível' },
    { id: 'entregue', nome: 'Entregue', status: 'pendente', data: pedido.prazoEntrega ? new Date(pedido.prazoEntrega).toLocaleDateString('pt-BR') : 'Sem prazo definido', descricao: 'Produto entregue e conferido', responsavel: 'Almoxarifado' },
  ];

  return todasEtapas.map((etapa, index) => ({
    ...etapa,
    status: index < etapaAtual ? 'concluido' : index === etapaAtual ? 'atual' : 'pendente',
  }));
};
