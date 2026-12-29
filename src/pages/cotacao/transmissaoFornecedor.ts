/**
 * RB-073 - pedido de cotacao ao fornecedor pelo Zapp.
 *
 * O Bitrix mandava a cotacao por WhatsApp a partir do cartao (n8n N2-129 e
 * N2-130, 8 textos por fluxo) e a confirmacao da ordem de compra pelo N2-131.
 * Aqui os 6 textos-modelo sao montados por funcao pura e entregues ao Zapp como
 * rascunho (`buildZappConversaUrl`): quem atende revisa e envia, a conversa
 * fica no numero da empresa e nao no celular de um comprador.
 *
 * Nao existe envio automatico: as credenciais `ZAPP_MENSAGENS_URL` e
 * `ZAPP_MENSAGENS_SECRET` nao estao configuradas no projeto, entao o caminho e
 * sempre o "abrir no Zapp".
 *
 * Regras que os textos respeitam:
 * - A10: nunca pedir/confirmar chave PIX por WhatsApp (o N2-131 perguntava);
 * - RN-n8n-15: compra sempre com frete por conta da Promo (coleta);
 * - P21: cada texto e uma variacao para nao parecer robo no WhatsApp.
 *
 * Tamanho: `buildZappConversaUrl` corta em 2000 caracteres e o Zapp descarta o
 * rascunho cortado; `limitarTexto` corta aqui, em fim de linha, antes de enviar.
 */

import { normalizarTelefone } from "@/lib/negotiationOutreach";

export const TEXTO_MAX_TRANSMISSAO = 2000;

/**
 * O espelho do Singu manda telefone de 10 ou 11 digitos; a normalizacao final
 * e do `buildZappConversaUrl`, entao aqui so dizemos se ha numero utilizavel
 * (a tela desabilita o botao do fornecedor sem telefone).
 */
export const telefoneValido = (telefone?: string | null): boolean =>
  normalizarTelefone(telefone) !== null;

export type ModeloTransmissao =
  | "disponibilidade"
  | "preco_quantidade"
  | "estoque_cores"
  | "proposta_rapida"
  | "lote_sequencia"
  | "condicoes_pagamento"
  | "gravacao";

export interface OpcaoModelo {
  valor: ModeloTransmissao;
  rotulo: string;
}

export const MODELOS_TRANSMISSAO: readonly OpcaoModelo[] = [
  { valor: "disponibilidade", rotulo: "Disponibilidade e prazo" },
  { valor: "preco_quantidade", rotulo: "Preco por quantidade" },
  { valor: "estoque_cores", rotulo: "Estoque e cores disponiveis" },
  { valor: "proposta_rapida", rotulo: "Proposta rapida (resposta curta)" },
  { valor: "lote_sequencia", rotulo: "Lote, sequencia e personalizacao" },
  { valor: "condicoes_pagamento", rotulo: "Condicoes de pagamento e nota" },
  { valor: "gravacao", rotulo: "Servico de gravacao (tecnica)" },
];

/** Ficha da gravacao que vem do Gifts (DD-37); vazio nao vira linha. */
export interface FichaGravacao {
  tecnica?: string | null;
  local?: string | null;
  cores?: string | null;
  tamanho?: string | null;
}

export interface DemandaParaCotacao {
  /** Numero da solicitacao no Supply (ex.: SOL-002311). */
  numeroSolicitacao?: string | null;
  /** Produto + descricao ja resumidos (primeira linha do item). */
  produto: string;
  quantidade?: number | null;
  unidade?: string | null;
  /** Cores pedidas, quando o item ja define. */
  cores?: string | null;
  /** Prazo que o vendedor prometeu ao cliente, em texto (ex.: 10/01/2027). */
  prazoDesejado?: string | null;
  /** Observacoes ja resumidas do item. */
  observacoes?: string | null;
  /** Gravacao a cotar junto (N2-130). */
  gravacao?: FichaGravacao | null;
}

export interface ContextoTransmissao {
  /** Nome de quem esta pedindo a cotacao; aparece no fim da mensagem. */
  comprador?: string | null;
  /** Onde o fornecedor responde quando nao quiser usar o WhatsApp. */
  emailCompras?: string | null;
}

const EMAIL_COMPRAS_PADRAO = "compras@promobrindes.com.br";

const textoLimpo = (valor?: string | null): string | null => {
  if (typeof valor !== "string") return null;
  const limpo = valor.replace(/\s+/g, " ").trim();
  return limpo === "" ? null : limpo;
};

const formatarQuantidade = (quantidade?: number | null, unidade?: string | null): string | null => {
  if (quantidade === null || quantidade === undefined) return null;
  if (!Number.isFinite(Number(quantidade)) || Number(quantidade) <= 0) return null;
  const numero = Number(quantidade).toLocaleString("pt-BR");
  const un = textoLimpo(unidade);
  return un ? `${numero} ${un}` : numero;
};

const identificacao = (demanda: DemandaParaCotacao): string => {
  const numero = textoLimpo(demanda.numeroSolicitacao);
  return numero ? `Solicitacao ${numero}` : "Cotacao Promo Supply";
};

/**
 * Corta o texto em `limite` caracteres respeitando linha e palavra, para o Zapp
 * nao receber mensagem partida no meio de um valor.
 */
export const limitarTexto = (texto: string, limite = TEXTO_MAX_TRANSMISSAO): string => {
  if (texto.length <= limite) return texto;
  const corte = texto.slice(0, limite - 1);
  const ultimaLinha = corte.lastIndexOf("\n");
  const base = ultimaLinha > limite * 0.6 ? corte.slice(0, ultimaLinha) : corte;
  const ultimoEspaco = base.lastIndexOf(" ");
  const linhaFinal = ultimoEspaco > base.length * 0.9 ? base.slice(0, ultimoEspaco) : base;
  return `${linhaFinal.trimEnd()}…`;
};

const linhasDoItem = (demanda: DemandaParaCotacao): string[] => {
  const linhas = [`Produto: ${textoLimpo(demanda.produto) ?? "item da solicitacao"}`];
  const quantidade = formatarQuantidade(demanda.quantidade, demanda.unidade);
  if (quantidade) linhas.push(`Quantidade: ${quantidade}`);
  const cores = textoLimpo(demanda.cores);
  if (cores) linhas.push(`Cor(es): ${cores}`);
  const prazo = textoLimpo(demanda.prazoDesejado);
  if (prazo) linhas.push(`Precisamos entregar ate: ${prazo}`);
  const observacoes = textoLimpo(demanda.observacoes);
  if (observacoes) linhas.push(`Detalhes: ${observacoes}`);
  return linhas;
};

const linhasDaGravacao = (gravacao?: FichaGravacao | null): string[] => {
  if (!gravacao) return [];
  const campos: Array<[string, string | null]> = [
    ["Tecnica", textoLimpo(gravacao.tecnica)],
    ["Local", textoLimpo(gravacao.local)],
    ["Cores", textoLimpo(gravacao.cores)],
    ["Tamanho", textoLimpo(gravacao.tamanho)],
  ];
  const preenchidos = campos.filter(([, valor]) => valor).map(([rotulo, valor]) => `${rotulo}: ${valor}`);
  if (preenchidos.length === 0) return [];
  return ["", "Na gravacao:", ...preenchidos];
};

const temGravacao = (demanda: DemandaParaCotacao): boolean =>
  linhasDaGravacao(demanda.gravacao).length > 0;

/**
 * Monta o rascunho do pedido de cotacao. `gravacao` e forcado quando a ficha
 * do Gifts existe: sem tecnica/local/cores/tamanho a gravadora nao consegue
 * precificar (N2-130).
 */
export function montarMensagemCotacao(
  modelo: ModeloTransmissao,
  demanda: DemandaParaCotacao,
  contexto: ContextoTransmissao = {},
  fornecedor?: string | null,
): string {
  const nomeFornecedor = textoLimpo(fornecedor);
  const saudacao = nomeFornecedor ? `Ola, ${nomeFornecedor}!` : "Ola!";
  const email = textoLimpo(contexto.emailCompras) ?? EMAIL_COMPRAS_PADRAO;
  const comprador = textoLimpo(contexto.comprador);
  const modeloEfetivo: ModeloTransmissao =
    modelo !== "gravacao" && temGravacao(demanda) ? "gravacao" : modelo;

  const inicio = `${saudacao} Sou do Compras da Promo Brindes (${identificacao(demanda)}).`;
  const item = linhasDoItem(demanda);
  const gravacao = linhasDaGravacao(demanda.gravacao);
  const fecho = [
    "",
    comprador ? `Obrigado! ${comprador} - Compras Promo` : "Obrigado! - Compras Promo",
    `E-mail: ${email}`,
  ];

  let corpo: string[];
  switch (modeloEfetivo) {
    case "preco_quantidade":
      corpo = [
        inicio,
        "Preciso do seu melhor preco para a quantidade abaixo e do prazo de producao a partir da confirmacao:",
        "",
        ...item,
        "",
        "Se o preco mudar por faixa de quantidade, me diga a partir de qual volume a condicao melhora.",
        ...gravacao,
      ];
      break;
    case "estoque_cores":
      corpo = [
        inicio,
        "Vou fechar esta compra hoje e preciso confirmar duas coisas antes:",
        "1) Voce tem estoque imediato do item abaixo?",
        "2) Quais cores (e variacoes) estao disponiveis para pronta entrega?",
        "",
        ...item,
        "",
        "Se a cor pedida nao tiver, me passe a mais proxima com saldo.",
        ...gravacao,
      ];
      break;
    case "proposta_rapida":
      corpo = [
        inicio,
        "Preciso de uma resposta curta para fechar a compra: preco unitario, prazo em dias uteis e se tem estoque. Pode ser por aqui mesmo.",
        "",
        ...item,
        ...gravacao,
      ];
      break;
    case "lote_sequencia":
      corpo = [
        inicio,
        "Antes de fechar, confirmo os pontos que costumam travar a producao:",
        "- tem lote minimo ou multiplo de lote para este item?",
        "- precisa de sequencia numerica (com ou sem prefixo) na personalizacao?",
        "- o valor da personalizacao ja esta no preco ou e cobrado a parte?",
        "",
        ...item,
        ...gravacao,
      ];
      break;
    case "condicoes_pagamento":
      corpo = [
        inicio,
        "Alem do preco e do prazo, preciso destas informacoes para emitir o pedido:",
        "- condicoes de pagamento aceitas (prazo em dias e vencimento)",
        "- dados de faturamento (razao social, CNPJ e IE informados na nota)",
        "- frete por nossa conta: a coleta e combinada por e-mail depois do pedido",
        "",
        ...item,
        ...gravacao,
      ];
      break;
    case "gravacao":
      corpo = [
        inicio,
        "Preciso cotar o SERVICO DE GRAVACAO do item abaixo. Me passe o preco por peca, o lote minimo e o prazo:",
        "",
        ...item,
        ...(gravacao.length > 0 ? gravacao : ["", "Na gravacao:", "Tecnica: (a confirmar)"]),
      ];
      break;
    case "disponibilidade":
    default:
      corpo = [
        inicio,
        "Voce teria o item abaixo em estoque, nestas condicoes? Se tiver, me confirme preco unitario e prazo de entrega:",
        "",
        ...item,
        ...gravacao,
      ];
      break;
  }

  return limitarTexto([...corpo, ...fecho].join("\n"));
}

/** Linha de frete usada na OC e na confirmacao do pedido (RN-n8n-15). */
export const TEXTO_FRETE_COLETA = "por nossa conta (iremos coletar)";

/** Modelos que fazem sentido para um fornecedor: gravacao so quando ha ficha. */
export const modelosDisponiveis = (demanda: DemandaParaCotacao): OpcaoModelo[] =>
  MODELOS_TRANSMISSAO.filter((m) => m.valor !== "gravacao" || temGravacao(demanda));

// ───────────────────────── lista de transmissao ─────────────────────────

export interface FornecedorTransmissao {
  id: string;
  nome: string;
  telefone?: string | null;
  email?: string | null;
  cidade?: string | null;
  estado?: string | null;
  segmento?: string | null;
}

export interface FiltrosTransmissao {
  cidade?: string;
  uf?: string;
  segmento?: string;
  /** So quem ja recebeu a cotacao desta solicitacao (N2-129 repetido). */
  apenasJaCotaram?: boolean;
}

export interface SituacaoFornecedorNaCotacao {
  /** Ids de fornecedor com proposta ja lancada nesta solicitacao. */
  jaCotaram?: ReadonlySet<string>;
}

export const FILTROS_TRANSMISSAO_VAZIOS: FiltrosTransmissao = {
  cidade: "",
  uf: "",
  segmento: "",
  apenasJaCotaram: false,
};

const normalizarComparacao = (valor?: string | null): string =>
  (valor ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

/**
 * Aplica os 3 filtros da tela de cotacao (cidade, UF e segmento) e o filtro
 * "ja cotou". Fornecedor sem telefone valido continua na lista: aparece como
 * indisponivel para o Zapp, porque o problema e o cadastro, nao a cotacao.
 */
export function filtrarFornecedoresParaTransmissao(
  fornecedores: readonly FornecedorTransmissao[],
  filtros: FiltrosTransmissao = FILTROS_TRANSMISSAO_VAZIOS,
  situacao: SituacaoFornecedorNaCotacao = {},
): FornecedorTransmissao[] {
  const cidade = normalizarComparacao(filtros.cidade);
  const uf = normalizarComparacao(filtros.uf);
  const segmento = normalizarComparacao(filtros.segmento);
  const jaCotaram = situacao.jaCotaram ?? new Set<string>();

  return fornecedores.filter((fornecedor) => {
    if (cidade && !normalizarComparacao(fornecedor.cidade).includes(cidade)) return false;
    if (uf && normalizarComparacao(fornecedor.estado) !== uf) return false;
    if (segmento && !normalizarComparacao(fornecedor.segmento).includes(segmento)) return false;
    if (filtros.apenasJaCotaram && !jaCotaram.has(fornecedor.id)) return false;
    return true;
  });
}

/** Ordem de envio: quem ja cotou primeiro (retomada), depois alfabetica. */
export function ordenarParaTransmissao(
  fornecedores: readonly FornecedorTransmissao[],
  situacao: SituacaoFornecedorNaCotacao = {},
): FornecedorTransmissao[] {
  const jaCotaram = situacao.jaCotaram ?? new Set<string>();
  return [...fornecedores].sort((a, b) => {
    const jaA = jaCotaram.has(a.id) ? 0 : 1;
    const jaB = jaCotaram.has(b.id) ? 0 : 1;
    if (jaA !== jaB) return jaA - jaB;
    return a.nome.localeCompare(b.nome, "pt-BR");
  });
}

/**
 * Ranking "mais rapido": menor prazo declarado e, no empate, menor preco.
 * Sem proposta lancada nao ha prazo, entao o fornecedor fica no fim da lista
 * como "sem resposta" - a tela mostra o que falta para o ranking fechar.
 */
export interface PropostaParaRanking {
  fornecedorId: string;
  prazoDias?: number | null;
  precoUnitario?: number | null;
}

export interface LinhaRanking {
  fornecedorId: string;
  /** null quando o fornecedor ainda nao respondeu. */
  prazoDias: number | null;
  precoUnitario: number | null;
  posicao: number | null;
  maisRapido: boolean;
}

export function rankingMaisRapido(propostas: readonly PropostaParaRanking[]): LinhaRanking[] {
  const comPrazo = propostas.filter(
    (p) => Number.isFinite(Number(p.prazoDias)) && Number(p.prazoDias) > 0,
  );
  comPrazo.sort((a, b) => {
    const prazo = Number(a.prazoDias) - Number(b.prazoDias);
    if (prazo !== 0) return prazo;
    const precoA = Number.isFinite(Number(a.precoUnitario)) ? Number(a.precoUnitario) : Number.POSITIVE_INFINITY;
    const precoB = Number.isFinite(Number(b.precoUnitario)) ? Number(b.precoUnitario) : Number.POSITIVE_INFINITY;
    return precoA - precoB;
  });
  const posicao = new Map(comPrazo.map((p, indice) => [p.fornecedorId, indice + 1]));
  const semPrazo = propostas.filter((p) => !posicao.has(p.fornecedorId));

  const linhas = [...comPrazo, ...semPrazo].map((p) => {
    const pos = posicao.get(p.fornecedorId) ?? null;
    return {
      fornecedorId: p.fornecedorId,
      prazoDias: pos === null ? null : Number(p.prazoDias),
      precoUnitario:
        p.precoUnitario === null || p.precoUnitario === undefined || !Number.isFinite(Number(p.precoUnitario))
          ? null
          : Number(p.precoUnitario),
      posicao: pos,
      maisRapido: pos === 1,
    };
  });
  return linhas;
}