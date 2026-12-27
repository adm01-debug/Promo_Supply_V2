/**
 * Recusa de schema dos webhooks de evento, no formato unico de 422.
 *
 * Dois defeitos iguais nos quatro handlers (`pagamentoEfetuado`, `triagemOk`,
 * `prazoIniciado`, `ocorrenciaAberta`):
 *
 *  1. falha de schema devolvia **400**, nao 422 -- o despachante do emissor
 *     trata 400 como erro permanente e 422 como payload recusado;
 *  2. so o PRIMEIRO campo errado saia na resposta (`campo`, singular): quem
 *     mandou tres campos errados corrigia um, reenviava e levava outro 400.
 *
 * As chaves legadas (`erro`, `campo`, `versao`) continuam no corpo: os
 * despachantes do Finance, do Estoki e do Promo Champions ja as leem, e tira-las
 * quebraria a integracao. O formato unico entra ao lado delas.
 */
import {
  camposDeIssuesZod,
  corpoDeContrato,
  erroVersaoDesconhecida,
  ErroDeContrato,
  STATUS_CONTRATO,
  type IssueZod,
} from "../_shared/contrato_erro.ts";

/** Versao de envelope que os emissores assinam hoje. */
export const VERSAO_ENVELOPE = 1;

function responder(erro: ErroDeContrato, legado: Record<string, unknown>): Response {
  return new Response(
    JSON.stringify({ ...corpoDeContrato(erro, crypto.randomUUID().slice(0, 8)), ...legado }),
    {
      status: STATUS_CONTRATO,
      headers: {
        "content-type": "application/json; charset=utf-8",
        ...(erro.contract ? { "X-Contract-Version": erro.contract.version } : {}),
      },
    },
  );
}

/**
 * Recusa de schema do envelope: TODOS os campos errados, 422, mantendo
 * `erro: "evento_invalido"` e `campo` (o primeiro) para quem ja os le.
 */
export function recusaDeEvento(nome: string, issues: IssueZod[], versao: number = VERSAO_ENVELOPE): Response {
  const fields = camposDeIssuesZod(issues);
  const erro = new ErroDeContrato(
    "contrato_invalido",
    "evento fora do contrato",
    fields,
    { name: nome, version: `v${versao}` },
  );
  return responder(erro, { erro: "evento_invalido", campo: fields[0]?.field });
}

/**
 * Versao de envelope que esta edge nao sabe ler. Ja era 422; o que muda e que a
 * resposta passa a DIZER quais versoes sao aceitas, em vez de so ecoar a pedida.
 */
export function recusaDeVersao(nome: string, pedida: unknown, aceita: number = VERSAO_ENVELOPE): Response {
  const erro = erroVersaoDesconhecida(nome, String(pedida), [`v${aceita}`]);
  return responder(erro, { erro: "versao_nao_suportada", versao: pedida });
}
