/**
 * Revisao de nota importada por IA antes de entrar no acervo fiscal.
 *
 * O caminho de IA (`process-invoice-idp`) le o PDF e grava o documento como
 * `pendente`: nada foi conferido por ninguem. Sem esta etapa, a nota ficava
 * `pendente` para sempre e ninguem corrigia numero, serie, data ou valor lidos
 * errado pelo modelo (QA J7-28).
 */

export interface CamposRevisaoFiscal {
  numero_nf: string;
  serie: string;
  data_emissao: string;
  valor_total: string;
}

export type ResultadoRevisaoFiscal =
  | {
      ok: true;
      campos: {
        numero_nf: string;
        serie: string | null;
        data_emissao: string | null;
        valor_total: number;
      };
    }
  | { ok: false; motivo: string };

/**
 * Data de hoje no fuso de Brasilia (AAAA-MM-DD).
 *
 * A NF-e e' emitida e escriturada no fuso da empresa: uma nota emitida as 22h do
 * dia 10 nao pode ser recusada como "futura" no dia 10.
 */
export function hojeBrasilia(agora: Date = new Date()): string {
  const brasilia = new Date(agora.getTime() - 3 * 60 * 60 * 1000);
  return brasilia.toISOString().slice(0, 10);
}

/** Aceita "1500,50", "1.500,50" e "1500.50"; recusa qualquer outra coisa. */
export function valorMonetarioDigitado(texto: string): number | null {
  const limpo = texto.replace(/\s|R\$/g, "");
  if (!limpo) return null;
  const normalizado = limpo.includes(",")
    ? limpo.replace(/\./g, "").replace(",", ".")
    : limpo;
  if (!/^\d+(\.\d{1,2})?$/.test(normalizado)) return null;
  const valor = Number.parseFloat(normalizado);
  if (!Number.isFinite(valor) || valor <= 0) return null;
  return Math.round(valor * 100) / 100;
}

export function validarRevisaoFiscal(
  campos: CamposRevisaoFiscal,
  hoje: string = hojeBrasilia(),
): ResultadoRevisaoFiscal {
  const numero = campos.numero_nf.replace(/\D/g, "");
  if (!numero) return { ok: false, motivo: "Informe o numero da nota (so digitos)." };

  const serie = campos.serie.replace(/\D/g, "");
  if (campos.serie.trim() && !serie) {
    return { ok: false, motivo: "Serie da nota aceita apenas digitos." };
  }

  const data = campos.data_emissao.trim();
  if (!data) return { ok: false, motivo: "Informe a data de emissao." };
  // `new Date("2026-02-31")` nao falha: rola para 03/03. Comparar o texto de
  // volta e' o que pega data inexistente.
  const dataObjeto = new Date(`${data}T00:00:00Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(data)
    || Number.isNaN(dataObjeto.getTime())
    || dataObjeto.toISOString().slice(0, 10) !== data
  ) {
    return { ok: false, motivo: "Data de emissao invalida." };
  }
  if (data > hoje) {
    return { ok: false, motivo: "Data de emissao no futuro: confira a data da nota." };
  }

  const valor = valorMonetarioDigitado(campos.valor_total);
  if (valor === null) {
    return { ok: false, motivo: "Valor total invalido: informe um valor maior que zero." };
  }

  return {
    ok: true,
    campos: {
      numero_nf: numero,
      serie: serie || null,
      data_emissao: data,
      valor_total: valor,
    },
  };
}
