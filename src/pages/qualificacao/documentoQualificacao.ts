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
