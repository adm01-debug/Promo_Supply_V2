/**
 * Regras puras do envio e do parecer de documento de qualificacao.
 *
 * O que existia: `public.supplier_documents` guarda o documento que prova cada
 * requisito (`qualification_requirements`) e alimenta o score do fornecedor, mas
 * NENHUMA tela inseria linha nessa tabela — `grep -rn "supplier_documents" src/`
 * so achava leitura e `update` de status. A aba Documentos era vitrine de dado
 * que ninguem conseguia cadastrar pelo sistema.
 *
 * E o parecer saia pela metade: `QualificacaoFornecedores.tsx:291` recusava com
 * `updateDocumentStatus.mutate({ docId, status: 'rejected' })`, sem `notes`, entao
 * `rejection_reason` ficava NULL — o fornecedor era reprovado sem motivo
 * registrado — e `reviewed_by` nunca era gravado, entao nao havia como saber
 * quem aprovou.
 *
 * Limites do bucket `documentos` (snapshot `contexto`, storage.md): privado,
 * 10 MB por arquivo, sem lista de mime. O caminho tem de ser
 * `{tenant}/{uid}/...` por exigencia de `storage_tenant_dono_insert`.
 */

/** Teto do bucket `documentos` (10 MB). */
export const TAMANHO_MAXIMO_BYTES = 10 * 1024 * 1024;

/**
 * O bucket nao restringe mime, mas documento de qualificacao e certidao, laudo
 * ou contrato: aceitar executavel so cria superficie de ataque.
 */
export const TIPOS_ACEITOS = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
] as const;

export const EXTENSOES_ACEITAS = '.pdf,.png,.jpg,.jpeg,.webp';

/** Minimo do motivo da recusa; mesma faixa usada no bloqueio de fornecedor. */
export const MOTIVO_RECUSA_MINIMO = 10;
export const MOTIVO_RECUSA_MAXIMO = 500;

/** Tira do nome o que o storage recusa ou o que atrapalha a leitura do caminho. */
export function sanitizarNomeDoArquivo(nome: string): string {
  const limpo = nome
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '');
  return limpo || 'documento';
}

/**
 * Caminho no bucket. O prefixo `qualificacao` existe para a policy de leitura do
 * comprador poder alcancar SO este tipo de documento, sem abrir contrato nem
 * devolucao (mesmo desenho da 20261220140000).
 */
export function caminhoDoDocumento(
  fornecedorId: string,
  requirementId: string,
  nomeArquivo: string,
  carimbo: number,
): string[] {
  return ['qualificacao', fornecedorId, requirementId, `${carimbo}-${sanitizarNomeDoArquivo(nomeArquivo)}`];
}

/** Mensagem do que impede enviar, ou `null` quando esta valido. */
export function erroDoEnvio(dados: {
  fornecedorId: string;
  requirementId: string;
  arquivo: { name: string; size: number; type: string } | null;
  emissao: string;
  validade: string;
}): string | null {
  const { fornecedorId, requirementId, arquivo, emissao, validade } = dados;
  if (!fornecedorId) return 'Escolha o fornecedor.';
  if (!requirementId) return 'Escolha o requisito que este documento comprova.';
  if (!arquivo) return 'Escolha o arquivo.';
  if (arquivo.size === 0) return 'O arquivo está vazio.';
  if (arquivo.size > TAMANHO_MAXIMO_BYTES) {
    return `O arquivo passa de ${Math.floor(TAMANHO_MAXIMO_BYTES / (1024 * 1024))} MB, que é o limite do servidor.`;
  }
  if (arquivo.type && !(TIPOS_ACEITOS as readonly string[]).includes(arquivo.type)) {
    return 'Formato não aceito. Envie PDF ou imagem (PNG, JPG, WEBP).';
  }
  if (emissao && validade && validade < emissao) {
    return 'A validade não pode ser anterior à emissão.';
  }
  return null;
}

/** Mensagem do que impede recusar, ou `null` quando o motivo serve. */
export function erroDoMotivoDeRecusa(texto: string): string | null {
  const limpo = texto.trim();
  if (limpo.length < MOTIVO_RECUSA_MINIMO) {
    return `Diga o motivo da recusa em pelo menos ${MOTIVO_RECUSA_MINIMO} caracteres — ele fica no histórico do fornecedor.`;
  }
  if (limpo.length > MOTIVO_RECUSA_MAXIMO) {
    return `O motivo não pode passar de ${MOTIVO_RECUSA_MAXIMO} caracteres.`;
  }
  return null;
}

interface RequisitoMinimo {
  id: string;
  name: string;
  is_mandatory?: boolean | null;
}

interface DocumentoMinimo {
  fornecedor_id: string;
  requirement_id: string;
  status: string;
}

/**
 * Requisitos obrigatorios do fornecedor ainda sem documento aprovado ou em
 * analise. Documento recusado conta como ausente: e justamente o que falta.
 */
export function requisitosPendentes(
  requisitos: RequisitoMinimo[],
  documentos: DocumentoMinimo[],
  fornecedorId: string,
): RequisitoMinimo[] {
  if (!fornecedorId) return [];
  const cobertos = new Set(
    documentos
      .filter(d => d.fornecedor_id === fornecedorId && d.status !== 'rejected')
      .map(d => d.requirement_id),
  );
  return requisitos.filter(r => r.is_mandatory && !cobertos.has(r.id));
}

/**
 * A UNIQUE `(fornecedor_id, requirement_id)` recusa o segundo documento do mesmo
 * requisito: a tela avisa antes, em vez de deixar vazar o erro 23505 do Postgres.
 */
export function jaTemDocumento(
  documentos: DocumentoMinimo[],
  fornecedorId: string,
  requirementId: string,
): boolean {
  return documentos.some(
    d => d.fornecedor_id === fornecedorId && d.requirement_id === requirementId,
  );
}

/**
 * Tipos de fornecedor que `fornecedores_tipo_check` aceita, com o rotulo que a
 * tela de fornecedores usa (`Fornecedores.tsx:87-90` traduz internacional ->
 * IMPORTADORA, local -> DISTRIBUIDORA, o resto -> FABRICANTE).
 */
export const TIPOS_DE_FORNECEDOR = {
  nacional: 'Fabricante',
  internacional: 'Importadora',
  local: 'Distribuidora',
} as const;

export type TipoDeFornecedor = keyof typeof TIPOS_DE_FORNECEDOR;

/**
 * A quem o requisito de qualificacao se aplica, em portugues.
 *
 * `calculate_supplier_qualification_score` soma o peso do requisito so quando
 * `v_supplier_type = ANY(applies_to_types)`. Logo:
 *   - NULL ou vazio nao casa com tipo nenhum: o requisito nao entra na nota de
 *     ninguem, por mais obrigatorio que esteja marcado;
 *   - valor que nao e tipo de fornecedor (ate 17/12/2026 o DEFAULT da coluna
 *     trazia 'fabricante' e 'distribuidor', que `fornecedores_tipo_check` nao
 *     aceita) tambem nao casa com nada.
 * Sem mostrar isso na tela, o requisito parecia valer e nao valia.
 */
export function aplicacaoDoRequisito(tipos: string[] | null | undefined): {
  rotulos: string[];
  desconhecidos: string[];
  valeParaAlguem: boolean;
} {
  const lista = (tipos ?? []).filter((t) => typeof t === 'string' && t.trim() !== '');
  const rotulos: string[] = [];
  const desconhecidos: string[] = [];
  for (const tipo of lista) {
    const rotulo = (TIPOS_DE_FORNECEDOR as Record<string, string | undefined>)[tipo];
    if (rotulo) rotulos.push(rotulo);
    else desconhecidos.push(tipo);
  }
  return { rotulos, desconhecidos, valeParaAlguem: rotulos.length > 0 };
}
