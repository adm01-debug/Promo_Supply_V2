/**
 * Privacidade e teto de volume do que vai para o Sentry (serviço externo).
 *
 * Decisão do dono em 25/12/2026: o monitoramento de erros usa o Sentry online
 * (organização `promobrindes`, dados na Europa). Regra da casa: nenhuma
 * informação de pessoa sai do sistema — só o erro técnico. Este módulo é a
 * última barreira antes do envio.
 *
 * Limite conhecido: a máscara reconhece FORMATO (e-mail, CPF, telefone, token,
 * valor de chave do Postgres). Nome de pessoa em texto livre não tem formato e
 * não é reconhecido — por isso mensagem de erro não deve carregar nome.
 * Número de 10 ou 11 dígitos é tratado como telefone/CPF mesmo quando é só um
 * código: errar para o lado de esconder é o comportamento desejado.
 */

const PADROES: Array<[RegExp, string]> = [
  // Arquivo do Storage: o caminho depois do balde leva o nome que a pessoa deu.
  [
    /(\/storage\/v1\/(?:object|render\/image)\/(?:(?:sign|public|authenticated|upload\/sign|info)\/)?[^/\s"'?#]+\/)[^\s"'?#]+/g,
    "$1[arquivo]",
  ],
  // Nome de arquivo solto, com as palavras em maiúscula que o antecedem.
  [
    /(?:\p{Lu}[\p{L}\d]*[ _-]+(?:(?:da|de|do|dos|das|e)[ _-]+)?)*[^\s/\\"'=(:[\]]+\.(pdf|docx?|xlsx?|csv|jpe?g|png|webp|heic|mp3|m4a|ogg|wav|mp4|webm|zip|xml)\b/giu,
    "[arquivo].$1",
  ],
  // Token JWT (sessão do Supabase) — nunca pode sair.
  [/eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g, "[token]"],
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[email]"],
  // Detalhe de erro do Postgres: `Key (nome)=(Maria da Silva) already exists`.
  // O valor entre parênteses é dado de cadastro, qualquer que seja a coluna.
  [/\)=\([^)]{1,200}\)/g, ")=([valor])"],
  // `Failing row contains (...)`: o Postgres copia a linha inteira do cadastro.
  [/(Failing row contains )\([\s\S]*\)/g, "$1([valor])"],
  // CPF com ou sem pontuação.
  [/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, "[cpf]"],
  // Telefone com o código do país colado no DDD (`+5511987654321`): o padrão
  // geral abaixo exige uma fronteira antes do DDD, que não existe neste formato.
  [/\+?\b55[\s.-]?\(?[1-9]\d\)?[\s.-]?9?\d{4}[\s.-]?\d{4}\b/g, "[telefone]"],
  // Telefone brasileiro: +55, DDD e 8 ou 9 dígitos.
  [/(?:\+?55\s?)?\(?\b[1-9]\d\)?[\s.-]?9?\d{4}[\s.-]?\d{4}\b/g, "[telefone]"],
  // Query string de endereço citado no meio do texto: leva filtro, busca e token.
  // Fica por último, para os formatos acima ainda verem o DDD e o resto do contexto.
  // O trecho com `&` depois de um espaço é o resto de uma query não codificada.
  [/((?:\/[^\s"'<>?#/]*)+)[?#][^\s"'<>]+(?:\s+[^\s"'<>]*&[^\s"'<>]*)*/g, "$1"],
];

/** Troca e-mail, CPF, telefone, token e valor de chave do Postgres por marcadores. */
export function mascararTexto(texto: string): string {
  let saida = texto;
  for (const [padrao, marcador] of PADROES) saida = saida.replace(padrao, marcador);
  return saida;
}

const PROFUNDIDADE_MAXIMA = 6;
/** Campo cujo valor é segredo, qualquer que seja o formato. */
const CHAVE_DE_SEGREDO =
  /token|senha|password|passwd|secret|authorization|api[-_]?key|cookie|credential/i;

/**
 * Aplica `mascararTexto` em todo texto de um valor qualquer. Abaixo da
 * profundidade máxima o conteúdo é cortado em vez de sair sem máscara.
 */
export function mascararValor(valor: unknown, profundidade = 0): unknown {
  if (typeof valor === "string") return mascararTexto(valor);
  if (valor === null || typeof valor !== "object") return valor;
  if (profundidade >= PROFUNDIDADE_MAXIMA) return "[cortado]";
  if (Array.isArray(valor)) return valor.map((item) => mascararValor(item, profundidade + 1));
  const saida: Record<string, unknown> = {};
  for (const [chave, item] of Object.entries(valor as Record<string, unknown>)) {
    saida[chave] = CHAVE_DE_SEGREDO.test(chave)
      ? "[oculto]"
      : mascararValor(item, profundidade + 1);
  }
  return saida;
}

/**
 * Tira a query string e o fragmento de um endereço. As chamadas ao banco levam
 * o filtro na query (`?nome=ilike.*maria*`), e nome não tem formato para a
 * máscara reconhecer: o trecho inteiro sai.
 */
export function semQueryString(url: string): string {
  const corte = url.search(/[?#]/);
  return corte === -1 ? url : url.slice(0, corte);
}

/**
 * A trilha de clique e os spans de interação descrevem o elemento com os
 * atributos de texto da tela (`[aria-label="Excluir Maria da Silva"]`). Nome não
 * tem formato para a máscara: o valor do atributo sai, o nome do atributo fica.
 */
export function semRotulos(texto: string): string {
  return texto.replace(/\[(aria-label|title|alt|name)="(?:(?!"\]).)*(?:"\]|$)/gs, "[$1]");
}

/** Atributos de span que carregam só a query string ou o fragmento. */
const ATRIBUTOS_DESCARTADOS = /(^|\.)(query|fragment)$/;
/** Do usuário, o span só leva o id (o SDK copia e-mail e nome do escopo). */
const DADOS_DO_USUARIO = /^user\.(?!id$)/;
/** Atributos de span que carregam um endereço. */
const ATRIBUTOS_DE_ENDERECO = /(^|\.)(url|full|target|route|path|name|description|referer)$|url/i;

/**
 * Limpa um span de desempenho antes do envio: tira a query string do nome e dos
 * atributos de endereço e passa a máscara no resto. Spans não passam pelo
 * `beforeSend` dos erros, então precisam de limpeza própria.
 */
export function limparSpan<T extends { name: string; attributes: Record<string, unknown> }>(
  span: T
): T {
  span.name = mascararTexto(semRotulos(span.name).replace(/[?#]\S*/g, ""));
  const atributos: Record<string, unknown> = {};
  for (const [chave, valor] of Object.entries(span.attributes ?? {})) {
    if (ATRIBUTOS_DESCARTADOS.test(chave) || DADOS_DO_USUARIO.test(chave)) continue;
    if (/header\.referer/i.test(chave) || CHAVE_DE_SEGREDO.test(chave)) continue;
    if (typeof valor === "string") {
      const texto = semRotulos(valor);
      atributos[chave] = mascararTexto(
        ATRIBUTOS_DE_ENDERECO.test(chave) ? texto.replace(/[?#]\S*/g, "") : texto
      );
    } else {
      atributos[chave] = mascararValor(valor);
    }
  }
  span.attributes = atributos as T["attributes"];
  return span;
}

type Trilha = { category?: string; message?: string; data?: Record<string, unknown> };

/**
 * Limpa uma trilha (breadcrumb). A de `console` é descartada inteira: o que se
 * escreve no console é texto livre e objetos com nome de pessoa.
 */
export function limparTrilha<T extends Trilha>(trilha: T): T | null {
  if (trilha.category === "console") return null;
  if (typeof trilha.message === "string") {
    const texto = trilha.category?.startsWith("ui.") ? semRotulos(trilha.message) : trilha.message;
    trilha.message = mascararTexto(texto);
  }
  if (trilha.data) {
    const dados = mascararValor(trilha.data) as Record<string, unknown>;
    for (const chave of ["url", "to", "from"]) {
      const valor = dados[chave];
      if (typeof valor === "string") dados[chave] = semQueryString(valor);
    }
    trilha.data = dados;
  }
  return trilha;
}

type Quadro = { filename?: string; abs_path?: string };

type Evento = {
  message?: string;
  transaction?: string;
  logentry?: unknown;
  extra?: unknown;
  contexts?: unknown;
  tags?: unknown;
  breadcrumbs?: Trilha[];
  user?: { id?: string | number };
  request?: {
    url?: string;
    headers?: Record<string, string>;
    query_string?: unknown;
    cookies?: unknown;
    data?: unknown;
  };
  exception?: {
    values?: Array<{
      type?: string;
      value?: string;
      mechanism?: { data?: unknown };
      stacktrace?: { frames?: Quadro[] };
    }>;
  };
};

/** Limpa um evento de erro inteiro antes do envio. */
export function limparEvento<T extends Evento>(entrada: T): T {
  const evento: Evento = entrada;
  if (evento.request) {
    const { url, headers } = evento.request;
    const navegador = headers?.["User-Agent"];
    evento.request = {
      ...(url ? { url: mascararTexto(semQueryString(url)) } : {}),
      ...(navegador ? { headers: { "User-Agent": navegador } } : {}),
    };
  }
  if (typeof evento.message === "string") evento.message = mascararTexto(evento.message);
  if (typeof evento.transaction === "string") {
    evento.transaction = mascararTexto(semQueryString(evento.transaction));
  }
  if (evento.logentry) evento.logentry = mascararValor(evento.logentry);
  for (const excecao of evento.exception?.values ?? []) {
    if (typeof excecao.value === "string") excecao.value = mascararTexto(excecao.value);
    for (const quadro of excecao.stacktrace?.frames ?? []) {
      for (const chave of ["filename", "abs_path"] as const) {
        const endereco = quadro[chave];
        if (endereco) quadro[chave] = semQueryString(endereco);
      }
    }
    if (excecao.mechanism?.data) {
      excecao.mechanism.data = mascararValor(excecao.mechanism.data);
    }
  }
  if (evento.extra) {
    const extra = mascararValor(evento.extra) as Record<string, unknown>;
    // Quando o que foi lançado não é um Error, o SDK copia o objeto inteiro (a linha do
    // banco, o formulário). Só o código e a mensagem seguem.
    const copia = extra.__serialized__ as Record<string, unknown> | undefined;
    if (copia) extra.__serialized__ = { code: copia.code, message: copia.message };
    evento.extra = extra;
  }
  if (evento.contexts) evento.contexts = mascararValor(evento.contexts);
  if (evento.tags) evento.tags = mascararValor(evento.tags);
  if (evento.breadcrumbs) {
    evento.breadcrumbs = evento.breadcrumbs
      .map((trilha) => limparTrilha(trilha))
      .filter((trilha): trilha is Trilha => trilha !== null);
  }
  if (evento.user) evento.user = evento.user.id === undefined ? {} : { id: evento.user.id };
  return entrada;
}

/** Assinatura do erro, usada pelo teto para reconhecer repetição. */
export function assinaturaDoEvento(evento: Evento): string {
  const excecao = evento.exception?.values?.[0];
  return (excecao ? `${excecao.type ?? ""}|${excecao.value ?? ""}` : (evento.message ?? "")).slice(
    0,
    300
  );
}

/**
 * Teto de eventos enviados por aba.
 *
 * O plano gratuito do Sentry aceita 5.000 erros por mês somando TODOS os
 * sistemas e não tem limite de taxa por projeto (isso é do plano Business).
 * Sem este teto, uma tela em laço de erro gastaria a cota do mês em minutos.
 *
 * - O MESMO erro sai no máximo `tetoRepeticao` vezes enquanto a aba estiver
 *   aberta (não zera: laço de erro não volta a gastar cota).
 * - Erros DIFERENTES saem no máximo `tetoTotal` vezes por janela; a janela zera
 *   para que uma aba aberta o dia inteiro continue relatando erro novo.
 */
export const TETO_EVENTOS_POR_JANELA = 20;
export const TETO_REPETICAO_POR_ABA = 2;
export const JANELA_DO_TETO_MS = 60 * 60 * 1000;
/** Limite de assinaturas lembradas; acima disso a aba para de enviar. */
const MAXIMO_DE_ASSINATURAS = 500;

export function criarTetoPorSessao(
  tetoTotal = TETO_EVENTOS_POR_JANELA,
  tetoRepeticao = TETO_REPETICAO_POR_ABA,
  janelaMs = JANELA_DO_TETO_MS,
  agora: () => number = Date.now
): (assinatura: string) => boolean {
  let inicioDaJanela = agora();
  let enviadosNaJanela = 0;
  const repeticoes = new Map<string, number>();
  return (assinatura: string): boolean => {
    const instante = agora();
    if (instante - inicioDaJanela >= janelaMs) {
      inicioDaJanela = instante;
      enviadosNaJanela = 0;
    }
    if (enviadosNaJanela >= tetoTotal) return false;
    const vezes = repeticoes.get(assinatura) ?? 0;
    if (vezes >= tetoRepeticao) return false;
    if (vezes === 0 && repeticoes.size >= MAXIMO_DE_ASSINATURAS) return false;
    repeticoes.set(assinatura, vezes + 1);
    enviadosNaJanela += 1;
    return true;
  };
}
