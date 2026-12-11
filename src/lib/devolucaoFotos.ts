/**
 * Fotos de itens de devolucao (`devolucao_itens.fotos`, jsonb) — documentam o defeito do
 * produto para a triagem e para justificar a devolucao ao fornecedor. A coluna existe desde
 * a migration `20260321004207` mas nunca foi usada em codigo (JSONB default '[]' intocado).
 *
 * Reusa o bucket privado `documentos`: as storage policies aceitam qualquer sub-caminho de
 * `{tenantId}/{userId}/...` (ver `20261113180001_storage_policies_por_bucket.sql`), entao
 * nao precisa de bucket novo nem migration de storage.
 */

export const MAX_FOTOS_POR_ITEM = 6;
export const TAMANHO_MAXIMO_FOTO_BYTES = 8 * 1024 * 1024; // 8MB

/** `null` quando o arquivo passa; mensagem pronta para toast quando nao passa. */
export function validarArquivoFoto(file: File): string | null {
  if (!file.type.startsWith('image/')) return `${file.name}: só fotos (imagem) são aceitas aqui`;
  if (file.size > TAMANHO_MAXIMO_FOTO_BYTES) return `${file.name}: maior que 8MB`;
  return null;
}

/**
 * Normaliza o jsonb salvo em `devolucao_itens.fotos` para string[]. Aceita `null`/`undefined`
 * (coluna nunca usada), array (formato atual) e string avulsa (defensivo contra gravação manual).
 */
export function fotosParaArray(fotos: unknown): string[] {
  if (Array.isArray(fotos)) return fotos.filter((f): f is string => typeof f === 'string' && f.trim().length > 0);
  if (typeof fotos === 'string' && fotos.trim()) return [fotos];
  return [];
}

/**
 * Soma fotos novas às já salvas no item, limitando ao máximo por item (a triagem documenta o
 * defeito, não cria um álbum — item com dezenas de fotos esconde a evidência que importa).
 */
export function mesclarFotos(
  atuais: unknown,
  novas: string[],
  max = MAX_FOTOS_POR_ITEM,
): { fotos: string[]; descartadas: number } {
  const base = fotosParaArray(atuais);
  const espaco = Math.max(0, max - base.length);
  const aceitas = novas.slice(0, espaco);
  return { fotos: [...base, ...aceitas], descartadas: novas.length - aceitas.length };
}

/** Remove uma foto do array salvo (comparação exata do caminho). */
export function removerFoto(atuais: unknown, caminho: string): string[] {
  return fotosParaArray(atuais).filter((f) => f !== caminho);
}
