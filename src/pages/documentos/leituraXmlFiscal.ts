/**
 * Leitura e conferencia do XML de NF-e antes de gravar no acervo fiscal.
 *
 * O acervo e base de conferencia da contabilidade: nota sem numero, sem chave de
 * acesso de 44 digitos ou sem valor total nao e NF-e e nao pode entrar — muito
 * menos com numero inventado por timestamp e status "validada". Qualquer arquivo
 * renomeado para .xml cai aqui e e recusado com a lista do que faltou.
 */

export interface NotaFiscalXml {
  numero_nf: string;
  serie: string;
  chave_acesso: string;
  data_emissao: string | null;
  valor_total: number;
  valor_produtos: number;
  valor_frete: number;
  valor_desconto: number;
  cnpj_emitente: string;
}

export type ResultadoLeituraXml =
  | { ok: true; nota: NotaFiscalXml }
  | { ok: false; camposAusentes: string[]; motivo: string };

const numeroOpcional = (texto: string): number => {
  const numero = Number.parseFloat(texto);
  return Number.isFinite(numero) ? numero : 0;
};

const dataEmissao = (dhEmi: string): string | null => {
  if (!dhEmi) return null;
  const data = new Date(dhEmi);
  return Number.isNaN(data.getTime()) ? null : data.toISOString().split("T")[0];
};

export const lerNotaFiscalXml = (texto: string): ResultadoLeituraXml => {
  const xml = new DOMParser().parseFromString(texto, "text/xml");

  if (xml.getElementsByTagName("parsererror").length > 0) {
    return {
      ok: false,
      camposAusentes: [],
      motivo: "O arquivo nao e um XML valido de NF-e. Nada foi importado.",
    };
  }

  const getTag = (tag: string) => xml.getElementsByTagName(tag)?.[0]?.textContent?.trim() || "";

  const numeroNf = getTag("nNF");
  const rawChave =
    getTag("chNFe") || xml.querySelector("[Id]")?.getAttribute("Id")?.replace("NFe", "").trim() || "";
  const chaveAcesso = /^\d{44}$/.test(rawChave) ? rawChave : "";
  const valorTotal = Number.parseFloat(getTag("vNF"));
  const valorTotalValido = Number.isFinite(valorTotal) && valorTotal > 0;

  const camposAusentes: string[] = [];
  if (!numeroNf) camposAusentes.push("numero da nota (nNF)");
  if (!chaveAcesso) camposAusentes.push("chave de acesso de 44 digitos");
  if (!valorTotalValido) camposAusentes.push("valor total (vNF)");

  if (camposAusentes.length > 0) {
    return {
      ok: false,
      camposAusentes,
      motivo: `XML recusado: falta ${camposAusentes.join(", ")}. Nada foi importado.`,
    };
  }

  return {
    ok: true,
    nota: {
      numero_nf: numeroNf,
      serie: getTag("serie"),
      chave_acesso: chaveAcesso,
      data_emissao: dataEmissao(getTag("dhEmi")),
      valor_total: valorTotal,
      valor_produtos: numeroOpcional(getTag("vProd")),
      valor_frete: numeroOpcional(getTag("vFrete")),
      valor_desconto: numeroOpcional(getTag("vDesc")),
      // O emitente e a contraparte da nota: sem ele a conciliacao nao tem como
      // distinguir dois pedidos de mesmo valor.
      cnpj_emitente: xml.querySelector("emit > CNPJ")?.textContent?.trim() || getTag("CNPJ"),
    },
  };
};
