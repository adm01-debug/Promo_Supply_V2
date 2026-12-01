/**
 * Validação do caminho do arquivo de nota fiscal no storage.
 *
 * Por que existe: a checagem anterior era blacklist (`filePath.includes("..")`)
 * mais um prefixo (`uploads/<user.id>/`). As duas juntas deixavam passar o
 * ponto codificado em percent: `uploads/<meu-id>/%2e%2e/%2e%2e/uploads/<outro>/nf.pdf`
 * começa com o prefixo certo e não contém a sequência literal `..`, mas a API
 * de storage decodifica o percent antes de resolver a chave — o download sairia
 * do diretório do usuário e entregaria a NF de outra pessoa (etapa QA-023).
 *
 * A regra aqui é allowlist: o caminho precisa ter exatamente três segmentos
 * (`uploads/<user.id>/<arquivo>`), não pode conter `%` (nenhum caminho gerado
 * pelo app tem — `DocumentosFiscais.tsx` higieniza o nome antes de subir) e o
 * nome do arquivo só aceita um conjunto fechado de caracteres. Qualquer forma
 * de escapar do diretório do usuário precisa de um caractere que não está nessa
 * lista, então não existe variação de codificação que passe.
 */

export interface FilePathOk {
  ok: true;
  path: string;
}

export interface FilePathErro {
  ok: false;
  status: 400 | 403;
  error: string;
  motivo: string;
}

export type FilePathResultado = FilePathOk | FilePathErro;

/** Teto de tamanho da chave: o storage do Supabase não aceita chave maior. */
export const MAX_FILE_PATH_LEN = 512;

/** Nome de arquivo: letras ASCII, dígitos, ponto, hífen e underscore. */
const NOME_ARQUIVO = /^[A-Za-z0-9._-]+$/;

/** Prefixo fixo gravado pelo front (`DocumentosFiscais.tsx`). */
const PASTA_RAIZ = "uploads";

function recusa(status: 400 | 403, error: string, motivo: string): FilePathErro {
  return { ok: false, status, error, motivo };
}

/**
 * Valida que `filePath` é a chave de um arquivo que pertence a `userId`.
 *
 * Devolve `{ ok: true, path }` com o caminho já normalizado, ou a recusa com o
 * status HTTP que a edge deve responder (400 = entrada malformada, 403 = o
 * caminho é válido mas é de outro usuário).
 */
export function validarFilePathNota(filePath: unknown, userId: string): FilePathResultado {
  if (typeof filePath !== "string" || filePath.length === 0) {
    return recusa(400, "filePath inválido", "filePath ausente ou não é string");
  }

  if (filePath.length > MAX_FILE_PATH_LEN) {
    return recusa(400, "filePath inválido", `filePath acima de ${MAX_FILE_PATH_LEN} caracteres`);
  }

  // Sem `%` não existe `%2e`, `%252e`, `%2f` nem qualquer outra camada de
  // codificação: o caminho que a edge valida é o mesmo que o storage resolve.
  if (filePath.includes("%")) {
    return recusa(400, "filePath inválido", "filePath com caractere percent (codificação não é aceita)");
  }

  // Barra invertida, nulo e controle nunca aparecem em chave legítima e podem
  // ser normalizados de forma diferente por cada camada.
  if (/[\\\u0000-\u001f\u007f]/.test(filePath)) {
    return recusa(400, "filePath inválido", "filePath com barra invertida ou caractere de controle");
  }

  if (filePath.startsWith("/")) {
    return recusa(400, "filePath inválido", "filePath absoluto");
  }

  const segmentos = filePath.split("/");
  if (segmentos.length !== 3) {
    return recusa(
      400,
      "filePath inválido",
      `filePath deve ter 3 segmentos (uploads/<user>/<arquivo>), tem ${segmentos.length}`,
    );
  }

  const [raiz, dono, nome] = segmentos;

  if (raiz !== PASTA_RAIZ) {
    return recusa(400, "filePath inválido", `primeiro segmento deve ser "${PASTA_RAIZ}"`);
  }

  if (nome.length === 0 || nome === "." || nome === "..") {
    return recusa(400, "filePath inválido", "nome de arquivo vazio ou relativo");
  }

  if (!NOME_ARQUIVO.test(nome)) {
    return recusa(400, "filePath inválido", "nome de arquivo com caractere fora da lista permitida");
  }

  // A comparação de dono é a última: assim um caminho malformado responde 400
  // (erro do cliente) e só um caminho bem formado de outra pessoa responde 403.
  if (!userId || dono !== userId) {
    return recusa(403, "Acesso negado: arquivo nao pertence ao usuario", "segundo segmento não é o usuário do token");
  }

  return { ok: true, path: filePath };
}

/**
 * Higieniza o nome do arquivo antes de montar a chave do storage.
 *
 * O front usa isto no upload; a edge usa a mesma regra na validação. Mantê-las
 * iguais é o que garante que nenhum arquivo legítimo é recusado depois de subir.
 */
export function higienizarNomeArquivo(nome: string): string {
  const semAcento = nome.normalize("NFD").replace(/[̀-ͯ]/g, "");
  const limpo = semAcento
    .replace(/[^A-Za-z0-9._-]+/g, "_")
    .replace(/_{2,}/g, "_")
    .replace(/_+(?=\.)/g, "")
    .replace(/_+$/, "");
  const semPontoInicial = limpo.replace(/^[._-]+/, "");
  return semPontoInicial.length > 0 ? semPontoInicial.slice(0, 200) : "arquivo";
}
