/**
 * RB-040 (PLANO-REPLICACAO-BITRIX): cotacao prevenda no modulo de cotacao --
 * tipo "comercial" (produto fora do catalogo, pedido pelo vendedor) e tipo
 * "gravacao" (gravadora, quando a tecnica nao esta cadastrada).
 *
 * No Bitrix eram duas SPAs: "Cotacoes Comercial" (2018) e "Cotacao Gravacao"
 * (2034) -- N2-103/N2-101 do manual. No Supply toda cotacao nasce presa a uma
 * solicitacao de material (`solicitacoes.tipo` so tem 'material' e
 * 'equipamento'), entao pedido comercial e cotacao de gravadora nao tinham
 * por onde entrar. A coluna `cotacoes.tipo` (migration do RB-040) abre os dois
 * tipos e este modulo e a parte pura: valida, calcula totais e monta os dois
 * rankings (mais barato e mais rapido) e o historico por item / por gravacao.
 */

export const TIPOS_COMERCIAIS = ['comercial', 'servico_gravacao'] as const;
export type TipoDeCotacaoComercial = (typeof TIPOS_COMERCIAIS)[number];

/** Tecnicas de gravacao do manual (P32b, as 24 do legado N1-76). */
export const TECNICAS_DE_GRAVACAO = [
  'Hot Stamping',
  'Silk Screen',
  'Serigrafia',
  'Tampografia',
  'Laser',
  'Gravacao a fogo',
  'Bordado',
  'Sublimacao',
  'UV Digital',
  'Transfer',
  'DTF',
  'Plotter de recorte',
  'Vinil adesivo',
  'Alto relevo',
  'Baixo relevo',
  'Deboss',
  'Emboss',
  'Costura',
  'Laminacao',
  'Verniz localizado',
  'Estampagem digital',
  'Impressao digital',
  'Jato de tinta',
  'Metalizado',
] as const;

export interface NovaProposta {
  tipo: TipoDeCotacaoComercial;
  /** Comercial: nome do produto fora do catalogo (obrigatorio). Gravacao: descricao da peca (opcional). */
  descricao_item: string;
  /** Gravacao: tecnica (obrigatoria). Comercial: ignorada. */
  tecnica: string;
  fornecedor_id: string;
  quantidade: number;
  valor_unitario: number;
  valor_frete: number;
  prazo_entrega: number;
  condicao_pagamento?: string;
  validade_proposta?: string;
  observacoes?: string;
}

export type Validacao = { ok: true } | { ok: false; erro: string };

/**
 * Regras de preenchimento do formulario. Comercial sem item nao da para
 * historiar; gravacao sem tecnica nao da para agrupar por tecnica. Numeros
 * precisam ser positivos -- a tela nao grava proposta com total zerado.
 */
export function validarNovaProposta(p: Partial<NovaProposta>): Validacao {
  if (p.tipo !== 'comercial' && p.tipo !== 'servico_gravacao') {
    return { ok: false, erro: 'Escolha o tipo da cotacao: comercial ou gravacao.' };
  }
  if (p.tipo === 'comercial' && !(p.descricao_item ?? '').trim()) {
    return { ok: false, erro: 'Diga qual produto esta sendo cotado (fora do catalogo).' };
  }
  if (p.tipo === 'servico_gravacao' && !(p.tecnica ?? '').trim()) {
    return { ok: false, erro: 'Escolha a tecnica de gravacao cotada.' };
  }
  if (!(p.fornecedor_id ?? '').trim()) {
    return { ok: false, erro: 'Escolha o fornecedor que passou a proposta.' };
  }
  if (!Number.isFinite(p.quantidade) || (p.quantidade ?? 0) <= 0) {
    return { ok: false, erro: 'Quantidade precisa ser maior que zero.' };
  }
  if (!Number.isFinite(p.valor_unitario) || (p.valor_unitario ?? 0) <= 0) {
    return { ok: false, erro: 'Valor unitario precisa ser maior que zero.' };
  }
  if (!Number.isFinite(p.prazo_entrega) || (p.prazo_entrega ?? 0) <= 0) {
    return { ok: false, erro: 'Prazo de entrega em dias precisa ser maior que zero.' };
  }
  if (!Number.isFinite(p.valor_frete ?? 0) || (p.valor_frete ?? 0) < 0) {
    return { ok: false, erro: 'Frete nao pode ser negativo.' };
  }
  return { ok: true };
}

/** Mesmo calculo de `createCotacao`: unitario * quantidade + frete, em reais. */
export function totalDaProposta(p: Pick<NovaProposta, 'quantidade' | 'valor_unitario' | 'valor_frete'>): number {
  const total = p.valor_unitario * p.quantidade + (p.valor_frete || 0);
  return Math.round(total * 100) / 100;
}

export interface PropostaParaRanking {
  id: string;
  fornecedor: string;
  tipo: string;
  descricao_item?: string | null;
  tecnica?: string | null;
  valor_total: number;
  prazo_entrega: number;
  condicao_pagamento?: string | null;
  selecionada?: boolean | null;
  created_at?: string | null;
}

export interface GrupoDeCotacao {
  chave: string;
  rotulo: string;
  tipo: TipoDeCotacaoComercial;
  propostas: PropostaParaRanking[];
  /** Menor total; empate desempata pelo prazo mais curto. */
  maisBarato: PropostaParaRanking | null;
  /** Menor prazo (> 0); empate desempata pelo menor total. Sem prazo, fica fora. */
  maisRapido: PropostaParaRanking | null;
}

/** Caixa e espacos nao separam o mesmo item: "Copo 300ml" == "copo  300ml". */
export function normalizarChave(valor: string): string {
  return valor.trim().replace(/\s+/g, ' ').toLocaleLowerCase('pt-BR');
}

/**
 * Chave do grupo: comercial agrupa pelo produto cotado; gravacao agrupa pela
 * tecnica (historico por gravacao). Qualquer outro tipo nao entra.
 */
export function chaveDaProposta(p: PropostaParaRanking): string | null {
  if (p.tipo === 'comercial') {
    const item = (p.descricao_item ?? '').trim();
    return item ? normalizarChave(item) : null;
  }
  if (p.tipo === 'servico_gravacao') {
    const tecnica = (p.tecnica ?? '').trim();
    return tecnica ? normalizarChave(tecnica) : null;
  }
  return null;
}

function rotuloDaProposta(p: PropostaParaRanking): string {
  if (p.tipo === 'servico_gravacao') return (p.tecnica ?? '').trim();
  return (p.descricao_item ?? '').trim();
}

/**
 * Agrupa as propostas comerciais/de gravacao e calcula os dois rankings por
 * grupo. Proposta com total invalido (<= 0) nao entra: nao e preco.
 */
export function agruparPropostas(propostas: PropostaParaRanking[]): GrupoDeCotacao[] {
  const grupos = new Map<string, GrupoDeCotacao>();
  for (const proposta of propostas) {
    if (proposta.tipo !== 'comercial' && proposta.tipo !== 'servico_gravacao') continue;
    if (!Number.isFinite(proposta.valor_total) || proposta.valor_total <= 0) continue;
    const chave = chaveDaProposta(proposta);
    if (!chave) continue;
    const existente = grupos.get(chave);
    if (existente) {
      existente.propostas.push(proposta);
    } else {
      grupos.set(chave, {
        chave,
        rotulo: rotuloDaProposta(proposta),
        tipo: proposta.tipo,
        propostas: [proposta],
        maisBarato: null,
        maisRapido: null,
      });
    }
  }

  for (const grupo of grupos.values()) {
    grupo.propostas.sort(
      (a, b) => a.valor_total - b.valor_total
        || a.prazo_entrega - b.prazo_entrega
        || a.fornecedor.localeCompare(b.fornecedor, 'pt-BR'),
    );
    grupo.maisBarato = grupo.propostas[0] ?? null;

    const comPrazo = grupo.propostas.filter(p => Number.isFinite(p.prazo_entrega) && p.prazo_entrega > 0);
    grupo.maisRapido = comPrazo.length > 0
      ? comPrazo.slice().sort(
          (a, b) => a.prazo_entrega - b.prazo_entrega
            || a.valor_total - b.valor_total
            || a.fornecedor.localeCompare(b.fornecedor, 'pt-BR'),
        )[0]
      : null;
  }

  return [...grupos.values()].sort(
    (a, b) => b.propostas.length - a.propostas.length || a.rotulo.localeCompare(b.rotulo, 'pt-BR'),
  );
}

/** Total do grupo para o resumo da tela: quantas propostas, menor e medio. */
export function resumoDoGrupo(grupo: GrupoDeCotacao): { propostas: number; menor: number; medio: number } {
  const totais = grupo.propostas.map(p => p.valor_total);
  const soma = totais.reduce((acc, v) => acc + v, 0);
  return {
    propostas: totais.length,
    menor: Math.min(...totais),
    medio: Math.round((soma / totais.length) * 100) / 100,
  };
}
