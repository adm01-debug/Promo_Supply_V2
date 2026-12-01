/**
 * Higieniza o nome do arquivo de nota fiscal antes de montar a chave do storage.
 *
 * Contrato compartilhado com a edge `process-invoice-idp`: ela valida a chave por
 * allowlist (`uploads/<user.id>/<arquivo>`, nome só com `[A-Za-z0-9._-]`, sem `%`)
 * para fechar o desvio de travessia por ponto codificado — ver
 * `supabase/functions/process-invoice-idp/filePath.ts`. Se o front subisse o nome
 * cru (`${Date.now()}-${file.name}`), um PDF chamado "NF 12 (via única).pdf"
 * geraria uma chave que a própria edge recusaria depois do upload.
 *
 * Mantenha as duas implementações iguais: o teste
 * `src/features/documentos/__tests__/nomeArquivoFiscal.test.ts` compara esta
 * função com a regra da edge lendo o arquivo da edge.
 */
export function higienizarNomeArquivoFiscal(nome: string): string {
  const semAcento = nome.normalize("NFD").replace(/[̀-ͯ]/g, "");
  const limpo = semAcento
    .replace(/[^A-Za-z0-9._-]+/g, "_")
    .replace(/_{2,}/g, "_")
    .replace(/_+(?=\.)/g, "")
    .replace(/_+$/, "");
  const semPontoInicial = limpo.replace(/^[._-]+/, "");
  return semPontoInicial.length > 0 ? semPontoInicial.slice(0, 200) : "arquivo";
}

/** Monta a chave do storage no formato que a edge aceita. */
export function montarChaveNotaFiscal(userId: string, nomeOriginal: string, agora = Date.now()): string {
  return `uploads/${userId}/${agora}-${higienizarNomeArquivoFiscal(nomeOriginal)}`;
}
