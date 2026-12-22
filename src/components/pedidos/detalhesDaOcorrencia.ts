/**
 * O que o Estoki apontou na ocorrencia, alem do que a tela ja mostrava.
 *
 * `public.pedido_ocorrencias.detalhes` guarda o `dados` do evento
 * `ocorrencia.aberta@1` inteiro -- o INSERT grava `coalesce(p_dados, '{}')`
 * (20261215160000_ocorrencia_ids_nao_uuid_recusa_sem_500.sql:109) -- e o
 * COMMENT da coluna diz para que serve: "Payload do evento ocorrencia.aberta@1
 * como o Estoki mandou, para o comprador ver o que foi apontado".
 *
 * O schema do contrato e `.passthrough()` (ocorrenciaAberta.ts:38-43): alem de
 * `ocorrencia_id`, `quantidade_divergente`, `motivo` e `aberta_em`, o Estoki
 * pode mandar qualquer outro campo, e era exatamente esse resto que a tela
 * jogava fora -- o comprador via "divergencia no recebimento" sem saber o que
 * foi apontado, e tinha de ligar para o Estoki.
 */

/** Campos que a linha da ocorrencia ja mostra em coluna propria; repetir seria ruido. */
const JA_NA_TELA = new Set(['ocorrencia_id', 'quantidade_divergente', 'motivo', 'aberta_em']);

/** Rotulo em PT-BR para as chaves que o Estoki costuma mandar. */
const ROTULOS: Record<string, string> = {
  nota_fiscal: 'Nota fiscal',
  numero_nota: 'Nota fiscal',
  lote: 'Lote',
  quantidade_recebida: 'Quantidade recebida',
  quantidade_esperada: 'Quantidade esperada',
  quantidade_aprovada: 'Quantidade aprovada',
  quantidade_reprovada: 'Quantidade reprovada',
  recebido_em: 'Recebido em',
  conferente: 'Conferido por',
  observacao: 'Observação',
  observacoes: 'Observação',
  tipo: 'Tipo da divergência',
  defeito: 'Defeito apontado',
  destino: 'Destino do material',
  deposito: 'Depósito',
  fotos: 'Fotos',
};

export interface CampoDaOcorrencia {
  chave: string;
  rotulo: string;
  valor: string;
}

/** "quantidade_recebida" -> "Quantidade recebida", quando nao ha rotulo conhecido. */
function rotuloDaChave(chave: string): string {
  if (ROTULOS[chave]) return ROTULOS[chave];
  const limpo = chave.replace(/[_-]+/g, ' ').trim();
  return limpo.charAt(0).toUpperCase() + limpo.slice(1);
}

function valorLegivel(valor: unknown): string | null {
  if (valor === null || valor === undefined) return null;
  if (typeof valor === 'boolean') return valor ? 'sim' : 'não';
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor.toLocaleString('pt-BR') : null;
  if (typeof valor === 'string') return valor.trim() === '' ? null : valor.trim();
  if (Array.isArray(valor)) {
    const itens = valor.map(valorLegivel).filter((v): v is string => v !== null);
    return itens.length ? itens.join(', ') : null;
  }
  if (typeof valor === 'object') {
    const partes = Object.entries(valor as Record<string, unknown>)
      .map(([k, v]) => {
        const texto = valorLegivel(v);
        return texto === null ? null : `${rotuloDaChave(k)}: ${texto}`;
      })
      .filter((v): v is string => v !== null);
    return partes.length ? partes.join(' · ') : null;
  }
  return null;
}

/**
 * Lista o que sobra do payload do Estoki, ja pronto para a tela: sem os campos que
 * a linha mostra em coluna propria, sem valor vazio, em ordem alfabetica de chave
 * (o jsonb nao preserva ordem de insercao, entao ordenar e o que torna a tela estavel).
 */
export function camposDaOcorrencia(detalhes: unknown): CampoDaOcorrencia[] {
  if (!detalhes || typeof detalhes !== 'object' || Array.isArray(detalhes)) return [];
  return Object.entries(detalhes as Record<string, unknown>)
    .filter(([chave]) => !JA_NA_TELA.has(chave))
    .map(([chave, valor]) => ({ chave, rotulo: rotuloDaChave(chave), valor: valorLegivel(valor) }))
    .filter((c): c is CampoDaOcorrencia => c.valor !== null)
    .sort((a, b) => a.chave.localeCompare(b.chave, 'pt-BR'));
}

/**
 * Identificacao do item divergente, como o Estoki a manda. Sao ids de OUTRO sistema
 * (texto, nao uuid -- ocorrenciaAberta.ts:31-36): servem para o comprador citar a
 * ocorrencia ao fornecedor e ao Estoki, nao para join local.
 */
export function referenciasDaOcorrencia(o: {
  champions_item_id?: string | null;
  champions_pedido_id?: string | null;
  singu_fornecedor_id?: string | null;
}): CampoDaOcorrencia[] {
  return [
    { chave: 'champions_item_id', rotulo: 'Item no Champions', valor: o.champions_item_id },
    { chave: 'champions_pedido_id', rotulo: 'Pedido no Champions', valor: o.champions_pedido_id },
    { chave: 'singu_fornecedor_id', rotulo: 'Fornecedor no Singu', valor: o.singu_fornecedor_id },
  ]
    .map((c) => ({ ...c, valor: valorLegivel(c.valor) }))
    .filter((c): c is CampoDaOcorrencia => c.valor !== null);
}
