import { formatCurrency } from "@/lib/utils";
import { formatDateBR } from "@/lib/dateUtils";

export const getTipoLabel = (tipo: string) => {
  const map: Record<string, string> = {
    'produto': 'Produto', 'servico': 'Serviço', 'material': 'Material',
    'pe_liso': 'P.E. Liso', 'fabricacao_liso': 'Fab. Liso', 'fabricacao_personalizado': 'Fab. Personalizado',
    'PE_LISO': 'P.E. Liso', 'FAB_LISO': 'Fab. Liso', 'FAB_PERSONALIZADO': 'Fab. Personalizado',
  };
  return map[tipo] || tipo;
};

interface OrderData {
  produto: string;
  quantidadeReal: number;
  valorUnitario: number;
  prazoEntrega: string;
  tipo: string;
}

/**
 * QA J4-12: a condicao de pagamento ia CRAVADA nos dois documentos que saem para
 * o fornecedor -- a mensagem de WhatsApp e o corpo do e-mail -- como clausula
 * comercial da ordem. Em producao nenhuma cotacao ou pedido e a vista: as 61
 * cotacoes e os 34 pedidos sao 30 DDL ou 28 DDL
 * (`select condicao_pagamento, count(*) ... group by 1`). A OC afirmava ao
 * fornecedor uma condicao que a empresa nao praticava.
 *
 * O valor real vem de `cotacoes.condicao_pagamento`, que a consulta do hook de
 * cotacoes ja traz. Sem valor, o documento DIZ que nao foi informada, em vez de
 * inventar uma condicao: clausula errada e pior do que clausula ausente.
 */
export const rotuloCondicaoPagamento = (valor?: string | null): string => {
  const limpo = (valor ?? '').trim();
  return limpo.length > 0 ? limpo : 'nao informada na cotacao';
};

interface SupplierData {
  nome_fantasia: string;
  razao_social: string;
}

export function buildWhatsAppMessage(
  fornecedor: SupplierData,
  solicitacao: OrderData,
  ordemNumero: string,
  total: number,
  frete: number,
  desconto: number,
  observacoes: string,
  condicaoPagamento?: string | null,
): string {
  return `Olá ${fornecedor.nome_fantasia || fornecedor.razao_social}!

Gostaríamos de confirmar o pedido abaixo:

*ORDEM DE COMPRA: ${ordemNumero}*

📦 *Produto:* ${solicitacao.produto}
📊 *Quantidade:* ${solicitacao.quantidadeReal} unidades
💰 *Valor Unitário:* ${formatCurrency(solicitacao.valorUnitario)}
${frete > 0 ? `🚚 *Frete:* ${formatCurrency(frete)}` : '🚚 *Frete:* por nossa conta (iremos coletar)'}
${desconto > 0 ? `🎁 *Desconto:* ${formatCurrency(desconto)}` : ''}
💵 *TOTAL:* ${formatCurrency(total)}

📅 *Prazo de Entrega:* ${formatDateBR(solicitacao.prazoEntrega)}
💳 *Condição de pagamento:* ${rotuloCondicaoPagamento(condicaoPagamento)}
${observacoes ? `\n📝 *Observações:* ${observacoes}` : ''}
Por favor, confirme o recebimento e disponibilidade.

Atenciosamente,
Equipe de Compras - Promo Supply`;
}

export interface DadosEntrega {
  /** Nome da empresa emitente da ordem (nome fantasia, razao social ou name). */
  empresa?: string | null;
  /** Endereco ja formatado da empresa. Sem ele o bloco e omitido. */
  endereco?: string | null;
}

const CAMPOS_ENDERECO: readonly (readonly string[])[] = [
  ["logradouro", "rua", "endereco", "street"],
  ["numero", "n", "number"],
  ["complemento", "complement"],
  ["bairro", "neighborhood"],
  ["cidade", "municipio", "city"],
  ["uf", "estado", "state"],
  ["cep", "zip", "zipcode", "postal_code"],
];

/**
 * Normaliza `tenants.endereco_fiscal` (jsonb livre) em uma linha legivel.
 * Devolve `null` quando nao ha nenhum campo reconhecido - e o sinal para o
 * e-mail omitir o bloco de entrega em vez de imprimir um placeholder.
 */
export function formatarEnderecoEntrega(endereco: unknown): string | null {
  if (typeof endereco === "string") return endereco.trim() || null;
  if (!endereco || typeof endereco !== "object" || Array.isArray(endereco)) return null;

  const dados = endereco as Record<string, unknown>;
  const texto = (chaves: readonly string[]): string | null => {
    for (const chave of chaves) {
      const valor = dados[chave];
      if (typeof valor === "string" && valor.trim()) return valor.trim();
      if (typeof valor === "number" && Number.isFinite(valor)) return String(valor);
    }
    return null;
  };

  const [rua, numero, complemento, bairro, cidade, uf, cep] = CAMPOS_ENDERECO.map(texto);
  const via = rua ? (numero ? `${rua}, ${numero}` : rua) : numero;
  const local = [cidade, uf].filter(Boolean).join("/");
  const partes = [
    [via, complemento].filter(Boolean).join(" - "),
    [bairro, local].filter(Boolean).join(" - "),
    cep ? `CEP ${cep}` : null,
  ].filter((parte) => Boolean(parte));

  return partes.length > 0 ? partes.join(" - ") : null;
}

export function buildEmailMessage(
  solicitacao: OrderData,
  ordemNumero: string,
  subtotal: number,
  total: number,
  frete: number,
  desconto: number,
  observacoes: string,
  entrega?: DadosEntrega | null,
  condicaoPagamento?: string | null,
): { assunto: string; corpo: string } {
  const nomeEntrega = entrega?.empresa?.trim() || "Promo Supply";
  const enderecoEntrega = entrega?.endereco?.trim() || null;
  const blocoEntrega = enderecoEntrega
    ? `\nDADOS PARA ENTREGA:\n${nomeEntrega}\n${enderecoEntrega}`
    : "";
  const assunto = `Ordem de Compra ${ordemNumero} - ${solicitacao.produto}`;
  const corpo = `Prezados,

Segue abaixo os detalhes da Ordem de Compra para confirmação:

═══════════════════════════════════════════
ORDEM DE COMPRA: ${ordemNumero}
═══════════════════════════════════════════

DADOS DO PEDIDO:
• Produto: ${solicitacao.produto}
• Quantidade: ${solicitacao.quantidadeReal} unidades
• Tipo: ${getTipoLabel(solicitacao.tipo)}

VALORES:
• Valor Unitário: ${formatCurrency(solicitacao.valorUnitario)}
• Subtotal: ${formatCurrency(subtotal)}
• Frete: ${frete > 0 ? formatCurrency(frete) : 'por nossa conta (iremos coletar)'}
${desconto > 0 ? `• Desconto: ${formatCurrency(desconto)}` : ''}
• Total: ${formatCurrency(total)}

CONDIÇÕES:
• Pagamento: ${rotuloCondicaoPagamento(condicaoPagamento)}
• Prazo de Entrega: ${formatDateBR(solicitacao.prazoEntrega)}
${observacoes ? `\nOBSERVAÇÕES:\n${observacoes}` : ''}${blocoEntrega}

═══════════════════════════════════════════

Por favor, confirme o recebimento desta ordem e a disponibilidade do prazo informado.

Atenciosamente,
Equipe de Compras
Promo Supply
compras@promobrindes.com.br`;

  return { assunto, corpo };
}

/** Ordem de compra ja emitida para a solicitacao, do ponto de vista do bloqueio. */
export interface OrdemExistente {
  numero: string;
  status: string;
}

/**
 * QA J4-15 / J4-16 / J4-23: quais OCs ja emitidas impedem emitir outra para a
 * mesma solicitacao.
 *
 * `cancelado` NAO impede: OC cancelada nao consumiu nada e a compra precisa
 * poder ser refeita. Todo o resto impede, porque cada OC nova consome o
 * orcamento outra vez (trg_pedido_budget_sync em `pedidos`).
 *
 * A regra mora aqui, e nao no `.neq()` da consulta, para ficar testavel: era
 * ela que faltava, nao a consulta.
 */
export const ocsQueImpedemNovaOrdem = <T extends OrdemExistente>(ordens: T[]): T[] =>
  (ordens ?? []).filter((o) => o.status !== 'cancelado');
export interface CotacaoDaOrdem {
  id: string;
  selecionada?: boolean | null;
}

export interface ResolucaoCotacao<T extends CotacaoDaOrdem> {
  /** Cotacao que vai precificar a OC: sempre a marcada como vencedora. */
  cotacao: T | undefined;
  /**
   * `?cotacao=` da URL aponta para uma cotacao diferente da vencedora.
   *
   * So e verdade quando a vencedora JA e conhecida. `GerarOrdem` consome
   * `useCotacoes` sem olhar `isLoading`, e o hook devolve `[]` enquanto a query nao
   * resolve (e tambem quando a leitura falha): sem esta condicao a tela afirmava
   * "o link aponta para outra cotacao e ela foi ignorada" antes de saber qual e a
   * vencedora. Sem vencedora, quem fala e o caminho de "nenhuma cotacao vencedora".
   */
  divergente: boolean;
}

/**
 * QA J4-24: a tela resolvia a cotacao como
 * `find(c => c.id === cotacaoId) || find(c => c.selecionada)`, dando prioridade
 * ao parametro `?cotacao=` da URL. Como dessa cotacao saem fornecedor, preco,
 * frete e o `cotacao_id` gravado no pedido, um link editado a mao emitia a
 * ordem de compra para o fornecedor e o preco da cotacao PERDEDORA, sem aviso.
 * Nenhum link da aplicacao passa `?cotacao=` (SolicitacaoCard.tsx:70 so manda
 * `solicitacao`), por isso a vencedora passa a ter a palavra final e a
 * divergencia e avisada na tela.
 */
export function resolverCotacaoVencedora<T extends CotacaoDaOrdem>(
  cotacoes: T[],
  cotacaoIdUrl?: string | null,
): ResolucaoCotacao<T> {
  const vencedora = cotacoes.find((c) => c.selecionada === true);
  return {
    cotacao: vencedora,
    divergente: !!cotacaoIdUrl && !!vencedora && cotacaoIdUrl !== vencedora.id,
  };
}

/**
 * QA J4-13: o desconto nao pode superar o subtotal.
 *
 * O input de desconto em GerarOrdem e numerico livre -- `min={0}` e dica do
 * navegador e nao vale para valor digitado ou colado. Sem esta regra, desconto
 * acima do subtotal fazia `total = subtotal + frete - desconto` ficar NEGATIVO,
 * e a ordem era emitida assim, gravando `valor_total` negativo em `pedidos`.
 *
 * O teto e o subtotal, nao `subtotal + frete`: desconto e abatimento do que foi
 * comprado, e o frete nao e mercadoria. Desconto IGUAL ao subtotal e valido
 * (brinde com frete a pagar).
 */
export const descontoSuperaSubtotal = (desconto: number, subtotal: number): boolean =>
  Number(desconto) > Number(subtotal);

/**
 * Todo pedido nasce de uma solicitacao: `pedidos.solicitacao_id` e NOT NULL e o
 * orcamento, a alcada e o consumo do centro sao lidos a partir dela. Antes desta
 * guarda o insert ia com nulo e a tela mostrava erro de banco depois de preencher
 * a ordem inteira.
 */
export const pedidoSemSolicitacao = (solicitacaoId?: string | null): boolean =>
  !solicitacaoId || !String(solicitacaoId).trim();
