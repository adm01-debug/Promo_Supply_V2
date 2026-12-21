/**
 * Contatos e endereco do fornecedor para o espelho do Singu.
 *
 * `companies` nao guarda telefone/email/endereco usaveis: eles vivem em
 * `company_phones`, `company_emails` e `company_addresses`, que so respondem a
 * `external-data` com filtro por `company_id`. Medido em 2026-12-21 (leitura
 * real no Singu, 100 fornecedores por chamada): 0,6-0,9 s e ~38/31/109 linhas
 * com `range` de 500. Por isso a leitura e por lote de empresa, nunca por varredura.
 *
 * Consequencia de nao fazer isso: o espelho nascia com 1944 fornecedores ativos e
 * ZERO telefone, entao nenhuma cotacao, ordem de compra ou aviso conseguia sair
 * para o fornecedor pelo Zapp (RB-073).
 *
 * A regra de escolha do contato principal e pura (sem rede) para poder ser testada:
 * telefone com WhatsApp > principal > comercial/fixo em ordem de id; e-mail principal
 * > primeiro; endereco principal > comercial > primeiro.
 */

export type Valor = string | number | boolean | null | undefined;

/** Linha crua de `company_phones`, `company_emails` ou `company_addresses`. */
export type RegistroContato = Record<string, Valor>;

export interface ContatosFornecedor {
  telefone: string | null;
  email: string | null;
  endereco: string | null;
  cidade: string | null;
  estado: string | null;
  cep: string | null;
}

export const CONTATOS_VAZIOS: ContatosFornecedor = {
  telefone: null,
  email: null,
  endereco: null,
  cidade: null,
  estado: null,
  cep: null,
};

/** Tipos de telefone em ordem de preferencia comercial; o resto vai depois por id. */
const ORDEM_TIPO_TELEFONE = ["celular", "whatsapp", "movel", "comercial", "fixo_comercial", "fixo"];

/** So aceita o que o Zapp consegue abrir: DDD + numero, com ou sem pais. */
export function normalizarTelefoneContato(valor: Valor): string | null {
  if (valor === null || valor === undefined) return null;
  const bruto = String(valor).trim();
  if (!bruto) return null;

  // Ramal e anotacao nunca fazem parte do numero: "+55 (11) 4002-8922 ramal 23".
  const semTexto = bruto.replace(/\b(ramal|r\.)\s*\d+/gi, " ").replace(/\bx\d+\b/gi, " ");
  const digitos = semTexto.replace(/\D/g, "");
  if (!digitos) return null;

  // E.164 brasileiro: 55 + DDD + 8 (fixo) ou 9 (celular) digitos.
  if (digitos.startsWith("55") && (digitos.length === 12 || digitos.length === 13)) {
    return `+${digitos}`;
  }
  // Nacional: DDD + 8/9. Sem DDD o numero nao serve para ligar nem para WhatsApp.
  if (digitos.length === 10 || digitos.length === 11) {
    return `+55${digitos}`;
  }
  return null;
}

/** Compara o fim do numero e ignora formato e o 9 extra do celular. */
function mesmoNumero(a: string, b: string): boolean {
  const a9 = a.startsWith("+55") ? a.slice(3).replace(/^(\d{2})9/, "$1") : a.slice(3);
  const b9 = b.startsWith("+55") ? b.slice(3).replace(/^(\d{2})9/, "$1") : b.slice(3);
  return a9 === b9 || a.endsWith(b9);
}

/** "Rua X, 181 - Loja 46, Centro, Sao Paulo/SP, CEP 01023-001" (o que couber). */
function montarEndereco(registro: RegistroContato): string | null {
  const texto = (campo: string): string | null => {
    const valor = registro[campo];
    if (valor === null || valor === undefined) return null;
    const limpo = String(valor).trim();
    return limpo === "" ? null : limpo;
  };

  const tipoLogradouro = texto("tipo_logradouro");
  const logradouro = texto("logradouro");
  const numero = texto("numero");
  const complemento = texto("complemento");
  const bairro = texto("bairro");
  const cidade = normalizarTexto(registro.cidade);
  const estado = normalizarUf(registro.estado);
  const cep = normalizarCep(registro.cep);

  const via = [tipoLogradouro, logradouro].filter(Boolean).join(" ") || logradouro;
  const linhaVia = [via, numero].filter(Boolean).join(", ");
  const pedacos = [linhaVia, complemento, bairro, [cidade, estado].filter(Boolean).join("/")]
    .map((p) => p?.trim())
    .filter((p): p is string => Boolean(p));

  if (pedacos.length === 0) return cep ? `CEP ${cep}` : null;
  return cep ? `${pedacos.join(", ")} - CEP ${cep}` : pedacos.join(", ");
}

function pontuarTelefone(registro: RegistroContato): number {
  let pontos = 0;
  if (registro.is_whatsapp === true) pontos += 100;
  if (registro.is_primary === true) pontos += 50;
  const tipo = String(registro.phone_type ?? "").toLowerCase();
  const indice = ORDEM_TIPO_TELEFONE.findIndex((t) => tipo === t);
  // Sem tipo conhecido fica no meio: e melhor que fixo de central e pior que celular.
  pontos += indice >= 0 ? ORDEM_TIPO_TELEFONE.length - indice : 0;
  return pontos;
}

function pontuarEmail(registro: RegistroContato): number {
  let pontos = 0;
  if (registro.is_primary === true) pontos += 50;
  if (registro.is_verified === true) pontos += 20;
  const tipo = String(registro.email_type ?? "").toLowerCase();
  // Venda recebe pedido; `sac` e `financeiro` costumam nao responder cotacao.
  if (tipo === "comercial") pontos += 30;
  else if (tipo === "corporativo") pontos += 25;
  else if (tipo === "financeiro") pontos += 5;
  else if (tipo === "sac") pontos += 1;
  return pontos;
}

function pontuarEndereco(registro: RegistroContato): number {
  let pontos = 0;
  if (registro.is_primary === true) pontos += 50;
  if (String(registro.tipo ?? "").toLowerCase() === "comercial") pontos += 20;
  // Endereco sem logradouro/cidade nao ajuda a cotar coleta nem a montar OC.
  if (String(registro.logradouro ?? "").trim() !== "") pontos += 10;
  if (String(registro.cidade ?? "").trim() !== "") pontos += 10;
  return pontos;
}

function escolher(registros: RegistroContato[], pontuar: (r: RegistroContato) => number): RegistroContato | null {
  let melhor: RegistroContato | null = null;
  let melhorPonto = -Infinity;
  // Ordem estavel: o primeiro que empatar ganha, entao `id` desempata de forma
  // deterministica entre rodadas (importante para reprocessar sem churn).
  const ordenados = [...registros].sort((a, b) => String(a.id ?? "").localeCompare(String(b.id ?? "")));
  for (const registro of ordenados) {
    const ponto = pontuar(registro);
    if (ponto > melhorPonto) {
      melhor = registro;
      melhorPonto = ponto;
    }
  }
  return melhorPonto > -Infinity ? melhor : null;
}

/**
 * Monta telefone/e-mail/endereco de uma empresa a partir das tres listas.
 * `telefoneCadastrado` (o numero que o numero que o comprador ja usa no Supply/Escritorio)
 * nunca e trocado por um numero diferente: numero fixo da central responde pior
 * a cotacao do que o contato comercial que ja atende a Promo.
 */
export function montarContatos(
  telefones: RegistroContato[],
  emails: RegistroContato[],
  enderecos: RegistroContato[],
  telefoneCadastrado: string | null = null,
): ContatosFornecedor {
  const telefone = escolher(telefones, pontuarTelefone);
  const telefoneNovo = normalizarTelefoneContato(
    telefone?.numero_e164 ?? telefone?.numero_normalizado ?? telefone?.numero,
  );

  // Um telefone valido e do cadastro manda no numero do Singu quando os dois
  // apontam para numeros diferentes (cadastro operacional > catalogo).
  let telefoneFinal = telefoneNovo;
  const cadastrado = normalizarTelefoneContato(telefoneCadastrado);
  if (cadastrado && (!telefoneNovo || !mesmoNumero(cadastrado, telefoneNovo))) {
    telefoneFinal = cadastrado;
  }

  const email = escolher(emails, pontuarEmail);
  const emailTexto = String(email?.email ?? "").trim();
  const emailFinal = emailTexto.includes("@") ? emailTexto.toLowerCase() : null;

  const endereco = escolher(enderecos, pontuarEndereco);
  return {
    telefone: telefoneFinal,
    email: emailFinal,
    endereco: endereco ? montarEndereco(endereco) : null,
    cidade: normalizarTexto(endereco?.cidade),
    estado: normalizarUf(endereco?.estado),
    cep: normalizarCep(endereco?.cep),
  };
}

function normalizarTexto(valor: Valor): string | null {
  if (valor === null || valor === undefined) return null;
  const texto = String(valor).trim();
  return texto === "" ? null : texto;
}

function normalizarUf(valor: Valor): string | null {
  const texto = normalizarTexto(valor);
  if (!texto) return null;
  // `estado` no Singu e UF de 2 letras; nome completo por extenso nao cabe na coluna.
  const uf = texto.toUpperCase();
  return uf.length === 2 ? uf : null;
}

function normalizarCep(valor: Valor): string | null {
  const texto = normalizarTexto(valor);
  if (!texto) return null;
  const digitos = texto.replace(/\D/g, "");
  if (digitos.length !== 8) return null;
  return `${digitos.slice(0, 5)}-${digitos.slice(5)}`;
}

/** Agrupa as linhas devolvidas pelo Singu por `company_id`. */
export function agruparPorEmpresa(registros: RegistroContato[]): Map<string, RegistroContato[]> {
  const mapa = new Map<string, RegistroContato[]>();
  for (const registro of registros) {
    const id = typeof registro.company_id === "string" ? registro.company_id : null;
    if (!id) continue;
    const lista = mapa.get(id);
    if (lista) lista.push(registro);
    else mapa.set(id, [registro]);
  }
  return mapa;
}
