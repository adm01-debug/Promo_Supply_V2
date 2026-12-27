/**
 * RB-020: regras do checklist de homologacao de fornecedor.
 *
 * O plano Bitrix->Supply pede a homologacao como tarefa com checklist
 * obrigatorio (Receita, Escavador, consulta financeira, Street View, Google,
 * Reclame Aqui, visita) e desfecho explicito. As regras que decidem o que pode
 * ser aprovado ficam aqui, puras, para a tela e o teste usarem o mesmo codigo.
 */

import { formatDateBR, isPastDay } from '@/lib/dateUtils';
import { formatCurrency } from '@/lib/utils';

export const ITENS_HOMOLOGACAO = [
  { chave: 'receita', rotulo: 'Receita Federal', ajuda: 'Situacao cadastral do CNPJ e atividade economica' },
  { chave: 'escavador', rotulo: 'Escavador (processos)', ajuda: 'Processos judiciais do fornecedor, ate 3' },
  { chave: 'financeiro', rotulo: 'Consulta financeira', ajuda: 'Serasa/SPC: protestos, cheques, score' },
  { chave: 'street_view', rotulo: 'Street View', ajuda: 'O endereco informado existe e parece operacao real' },
  { chave: 'google', rotulo: 'Google / reputacao', ajuda: 'Avaliacoes e presenca do fornecedor na web' },
  { chave: 'reclame_aqui', rotulo: 'Reclame Aqui', ajuda: 'Reclamacoes e indice de solucao' },
  { chave: 'visita', rotulo: 'Visita / contato', ajuda: 'Visita ao fornecedor ou contato telefonico registrado' },
] as const;

export type ItemHomologacao = (typeof ITENS_HOMOLOGACAO)[number]['chave'];
export type ResultadoItem = 'pendente' | 'aprovado' | 'reprovado' | 'nao_se_aplica';
export type Desfecho = 'homologado' | 'nao_homologado' | 'provisorio';

/** RN-22: compra provisoria vai ate R$ 5.000, uma compra, pagamento na entrega, 15 dias. */
export const PROVISORIO_LIMITE = 5000;
export const PROVISORIO_DIAS = 15;

export const RESULTADOS: { valor: ResultadoItem; rotulo: string }[] = [
  { valor: 'pendente', rotulo: 'Pendente' },
  { valor: 'aprovado', rotulo: 'Aprovado' },
  { valor: 'reprovado', rotulo: 'Reprovado' },
  { valor: 'nao_se_aplica', rotulo: 'Nao se aplica' },
];

export interface LinhaChecklist {
  item: string;
  resultado: ResultadoItem | string;
}

/** Itens que ainda nao foram conferidos (nem aprovados, nem reprovados, nem dispensados). */
export function itensPendentes(linhas: LinhaChecklist[]): ItemHomologacao[] {
  const conferidos = new Set(
    linhas.filter((l) => l.resultado !== 'pendente').map((l) => l.item),
  );
  return ITENS_HOMOLOGACAO.map((i) => i.chave).filter((c) => !conferidos.has(c));
}

/** Item reprovado trava a homologacao. */
export function itensReprovados(linhas: LinhaChecklist[]): ItemHomologacao[] {
  return linhas.filter((l) => l.resultado === 'reprovado').map((l) => l.item) as ItemHomologacao[];
}

/**
 * Desfecho permitido com o checklist atual. `null` = ainda nao da para
 * homologar (falta conferir) e nao ha reprovacao que force "nao homologado".
 * Reprovar qualquer item fecha a porta do "homologado" e sobrescreve a falta
 * de conferencia: nao se aprova quem ja mostrou risco.
 */
export function desfechoPermitido(linhas: LinhaChecklist[]): Desfecho | null {
  if (itensReprovados(linhas).length > 0) return 'nao_homologado';
  if (itensPendentes(linhas).length > 0) return null;
  return 'homologado';
}

export function podeHomologar(linhas: LinhaChecklist[]): boolean {
  return desfechoPermitido(linhas) === 'homologado';
}

/** Motivo legivel do bloqueio, para a tela dizer o que falta em vez de so esconder o botao. */
export function motivoBloqueioHomologacao(linhas: LinhaChecklist[]): string | null {
  const reprovados = itensReprovados(linhas);
  if (reprovados.length > 0) {
    const nomes = reprovados.map((c) => ITENS_HOMOLOGACAO.find((i) => i.chave === c)?.rotulo ?? c);
    return `Checklist com item reprovado (${nomes.join(', ')}): o fornecedor so pode ser marcado como nao homologado.`;
  }
  const pendentes = itensPendentes(linhas);
  if (pendentes.length > 0) {
    const nomes = pendentes.map((c) => ITENS_HOMOLOGACAO.find((i) => i.chave === c)?.rotulo ?? c);
    return `Falta conferir: ${nomes.join(', ')}.`;
  }
  return null;
}

export function inicioDoProvisorio(dias: number = PROVISORIO_DIAS): string {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  return d.toISOString().slice(0, 10);
}

/** Provisorio vencido deixa de valer: a tela mostra "vencido" e o fornecedor volta a pendente. */
export function provisorioVencido(
  homologacao: { desfecho: string; provisorio_expira_em?: string | null } | null | undefined,
  hoje: string = new Date().toISOString().slice(0, 10),
): boolean {
  if (!homologacao || homologacao.desfecho !== 'provisorio') return false;
  if (!homologacao.provisorio_expira_em) return true;
  return homologacao.provisorio_expira_em < hoje;
}

/**
 * Fornecedor liberado para cotacao, ordem e pagamento. Provisorio libera so ate
 * o limite da RN-22 -- acima disso nao passa.
 */
export function fornecedorLiberado(
  homologacao: { desfecho: string; provisorio_limite?: number | null; provisorio_expira_em?: string | null } | null | undefined,
  valorCompra?: number,
  hoje: string = new Date().toISOString().slice(0, 10),
): boolean {
  if (!homologacao) return false;
  if (homologacao.desfecho === 'homologado') return true;
  if (homologacao.desfecho !== 'provisorio') return false;
  if (provisorioVencido(homologacao, hoje)) return false;
  if (valorCompra === undefined) return true;
  return valorCompra <= (homologacao.provisorio_limite ?? PROVISORIO_LIMITE);
}

/**
 * Aviso mostrado na geracao da ordem de compra; nao bloqueia a emissao.
 * `null` = fornecedor homologado, nada a avisar.
 */
export function avisoDeHomologacao(
  homologacao: { desfecho: string; provisorio_limite?: number | null; provisorio_expira_em?: string | null } | null,
  valorCompra: number,
): string | null {
  if (!homologacao) return 'Fornecedor sem homologação registrada.';
  if (homologacao.desfecho === 'homologado') return null;
  if (homologacao.desfecho !== 'provisorio') return 'Fornecedor reprovado na homologação (não homologado).';
  const { provisorio_expira_em: expira } = homologacao;
  if (!expira) return 'Homologação provisória do fornecedor vencida.';
  // O dia do vencimento ainda vale, no fuso de quem compra.
  if (isPastDay(expira)) return `Homologação provisória do fornecedor vencida em ${formatDateBR(expira)}.`;
  const limite = homologacao.provisorio_limite ?? PROVISORIO_LIMITE;
  const excesso = valorCompra > limite ? ' O total desta ordem passa do limite.' : '';
  return `Fornecedor com homologação provisória, válida até ${formatDateBR(expira)} e limitada a ${formatCurrency(limite)}.${excesso}`;
}
