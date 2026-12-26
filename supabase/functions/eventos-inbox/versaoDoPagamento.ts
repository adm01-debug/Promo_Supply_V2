/**
 * Versionamento v1/v2 do payload de `pagamento.efetuado`.
 *
 * O Finance fala DOIS formatos do mesmo evento, e o Supply aceita os dois desde
 * sempre (`normalizarFormato`, pagamentoEfetuado.ts). O que faltava era nomear
 * qual e qual:
 *
 *   - **v1 = RB-012** (ate 12/12/2026): `ids.finance_conta_pagar_id`,
 *     `ids.finance_transferencia_id` e `dados.comprovante` = objeto do arquivo.
 *     DESCONTINUADA em 16/12/2026, quando o Finance #955 entrou; segue aceita.
 *   - **v2 = registro central** (Finance #955, migration 20261216120000):
 *     `ids.finance_titulo_id`, os outros dois ids em `dados`,
 *     `dados.comprovante` = link e o arquivo em `dados.comprovante_arquivo`.
 *
 * Sem isso, quem ainda emite o formato antigo nao tem como saber que ele e
 * antigo: a resposta era identica nos dois casos. Agora a resposta diz a versao
 * lida e, no v1, que existe sucessora e desde quando.
 *
 * Esta checagem NAO substitui `IdsSchema`/`DadosSchema`: ela so identifica a
 * versao e recusa uma versao que esta edge nao sabe ler. O conteudo continua
 * sendo validado pelos schemas de sempre, depois da normalizacao -- por isso os
 * schemas daqui exigem apenas o que DISTINGUE uma versao da outra, com
 * `passthrough`, e nenhum payload que passava antes e recusado aqui.
 */
// Mesmo registry de `_shared/contrato_versao.ts`, que define `VersaoDeContrato`:
// o zod de `deno.land/x` gera tipos nominalmente distintos e nao encaixa em `schema`.
// @ts-ignore import remoto do Deno
import { z } from 'https://esm.sh/zod@3.22.4';
import {
  ErroDeContrato,
  erroVersaoDesconhecida,
  type ContratoRef,
} from '../_shared/contrato_erro.ts';
import {
  headersDeContrato,
  normalizarVersao,
  type ContratoVersionado,
  type Descontinuacao,
} from '../_shared/contrato_versao.ts';

export const NOME_CONTRATO = 'pagamento.efetuado';

/** Quando o Finance #955 entrou e o RB-012 virou formato antigo. */
export const DESCONTINUACAO_V1: Descontinuacao = {
  desde: '2026-12-16',
  sucessora: 'v2',
};

const arquivo = z.object({ bucket: z.string().min(1) }).passthrough();

/** RB-012: os dois ids do Finance em `ids` e o arquivo em `dados.comprovante`. */
export const PagamentoV1Schema = z.object({
  ids: z.object({
    finance_conta_pagar_id: z.string().min(1),
    finance_transferencia_id: z.string().min(1),
  }).passthrough(),
  dados: z.object({ comprovante: arquivo }).passthrough(),
}).passthrough();

/** Registro central: `finance_titulo_id` e o arquivo em `dados.comprovante_arquivo`. */
export const PagamentoV2Schema = z.object({
  ids: z.object({ finance_titulo_id: z.string().min(1) }).passthrough(),
  dados: z.object({ comprovante_arquivo: arquivo }).passthrough(),
}).passthrough();

export const PagamentoEfetuadoContrato: ContratoVersionado = {
  nome: NOME_CONTRATO,
  versoes: {
    v1: { versao: 'v1', schema: PagamentoV1Schema, descontinuada: DESCONTINUACAO_V1 },
    v2: { versao: 'v2', schema: PagamentoV2Schema },
  },
  padrao: 'v1',
  atual: 'v2',
};

export interface VersaoLida {
  versao: 'v1' | 'v2';
  descontinuada?: Descontinuacao;
  contrato: ContratoRef;
}

const VERSOES = ['v1', 'v2'] as const;

function ehObjeto(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/**
 * Qual versao o emissor mandou. O header `X-Contract-Version` vence; sem ele, o
 * formato decide (presenca de `finance_titulo_id` ou `comprovante_arquivo` = v2).
 * Nenhum emissor manda o header hoje, por isso a deteccao por formato e que
 * mantem a compatibilidade retroativa.
 */
export function versaoDoPagamento(
  req: Request,
  ids: unknown,
  dados: unknown,
): VersaoLida | ErroDeContrato {
  const pedida = req.headers.get('X-Contract-Version');
  if (pedida !== null && pedida.trim() !== '') {
    const norm = normalizarVersao(pedida);
    if (norm !== 'v1' && norm !== 'v2') {
      return erroVersaoDesconhecida(NOME_CONTRATO, pedida, [...VERSOES]);
    }
    return versaoLida(norm);
  }
  const ehV2 = (ehObjeto(ids) && ids.finance_titulo_id !== undefined) ||
    (ehObjeto(dados) && dados.comprovante_arquivo !== undefined);
  return versaoLida(ehV2 ? 'v2' : 'v1');
}

function versaoLida(versao: 'v1' | 'v2'): VersaoLida {
  return {
    versao,
    descontinuada: PagamentoEfetuadoContrato.versoes[versao].descontinuada,
    contrato: { name: NOME_CONTRATO, version: versao },
  };
}

/**
 * `X-Contract-Version` sempre; no v1, tambem `Deprecation` e
 * `X-Contract-Successor-Version`, para o emissor descobrir sozinho que migrou.
 */
export function headersDaVersao(lida: VersaoLida): Record<string, string> {
  return headersDeContrato({
    dados: null,
    versao: lida.versao,
    descontinuada: lida.descontinuada,
    contrato: lida.contrato,
  });
}
