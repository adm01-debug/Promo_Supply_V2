/**
 * Dados de envio da devolucao ao fornecedor: NF de devolucao, transportadora e codigo de
 * rastreio. Colunas `devolucoes.nf_devolucao|transportadora|codigo_rastreamento` (todas
 * `text` nullable). Os tres sao opcionais; vazio vira `null` para limpar o campo.
 */

export interface RastreioDevolucaoInput {
  nf_devolucao: string;
  transportadora: string;
  codigo_rastreamento: string;
}

export interface RastreioDevolucaoGravavel {
  nf_devolucao: string | null;
  transportadora: string | null;
  codigo_rastreamento: string | null;
}

export type RastreioDevolucaoErros = Partial<Record<keyof RastreioDevolucaoInput, string>>;

/** Status em que o envio ja foi autorizado: antes de `aprovada` nao ha o que despachar. */
export const STATUS_EDITAVEIS_RASTREIO = new Set(['aprovada', 'em_transito', 'recebida_fornecedor']);

const NF_RE = /^[0-9A-Za-z][0-9A-Za-z./-]{0,29}$/;
const RASTREIO_RE = /^[A-Z0-9-]{5,40}$/;

export function devolucaoAceitaRastreio(status: string): boolean {
  return STATUS_EDITAVEIS_RASTREIO.has(status);
}

export function validarRastreioDevolucao(input: RastreioDevolucaoInput): {
  valores: RastreioDevolucaoGravavel;
  erros: RastreioDevolucaoErros;
} {
  const nf = input.nf_devolucao.trim();
  const transportadora = input.transportadora.trim().replace(/\s+/g, ' ');
  // Codigo de rastreio e digitado com espaco/minuscula (copiado de e-mail): normaliza.
  const rastreio = input.codigo_rastreamento.replace(/\s+/g, '').toUpperCase();

  const erros: RastreioDevolucaoErros = {};
  if (nf && !NF_RE.test(nf)) {
    erros.nf_devolucao = 'NF inválida: use até 30 caracteres entre letras, números, ponto, barra e hífen.';
  }
  if (transportadora.length > 80) {
    erros.transportadora = 'Transportadora: no máximo 80 caracteres.';
  }
  if (rastreio && !RASTREIO_RE.test(rastreio)) {
    erros.codigo_rastreamento = 'Código de rastreio inválido: de 5 a 40 letras, números ou hífen.';
  }

  return {
    valores: {
      nf_devolucao: nf || null,
      transportadora: transportadora || null,
      codigo_rastreamento: rastreio || null,
    },
    erros,
  };
}
