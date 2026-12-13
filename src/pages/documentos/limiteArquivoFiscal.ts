/**
 * Limite de tamanho para arquivos de nota fiscal.
 *
 * A edge `process-invoice-idp` recusa acima de 10 MB (MAX_FILE_BYTES), mas só
 * depois de baixar o arquivo do bucket — sem checagem na tela, um PDF de 40 MB
 * subia inteiro, gastava banda do usuário e do storage e só então era recusado
 * (QA J7-24). O bucket `fiscal-documents` não tem `file_size_limit`, então o
 * tamanho também é a única trava no caminho do XML.
 */
export const TAMANHO_MAXIMO_NOTA_BYTES = 10 * 1024 * 1024;

const MEGABYTE = 1024 * 1024;

function emMegabytes(bytes: number): string {
  const valor = bytes / MEGABYTE;
  if (valor < 1) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${valor.toFixed(valor < 100 ? 1 : 0)} MB`;
}

/**
 * Devolve a mensagem de recusa, ou `null` quando o arquivo cabe no limite.
 * Recebe só o tamanho para poder ser testado sem `File`.
 *
 * Tamanho que não é número finito (`File.size` ausente) não é prova de arquivo
 * grande: `NaN <= limite` é `false`, e sem esta guarda o upload era recusado com
 * "Arquivo de NaN MB". Sem medida, deixa passar — a edge `process-invoice-idp`
 * ainda recusa acima de 10 MB.
 */
export function mensagemArquivoGrande(bytes: number): string | null {
  if (!Number.isFinite(bytes)) return null;
  if (bytes <= TAMANHO_MAXIMO_NOTA_BYTES) return null;
  return (
    `Arquivo de ${emMegabytes(bytes)}: o limite para notas fiscais é ` +
    `${TAMANHO_MAXIMO_NOTA_BYTES / MEGABYTE} MB. Reduza o PDF (comprima as imagens) ou importe o XML.`
  );
}
