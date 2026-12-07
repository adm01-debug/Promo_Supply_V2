// Regras puras da tela /admin/cambio (cotacao de cambio). Espelham o schema de
// public.exchange_rates: rate numeric(18,8) => ate 10 digitos inteiros e 8 decimais.

// numeric(18,8): o valor precisa ser estritamente menor que 10^10.
export const TAXA_LIMITE_EXCLUSIVO = 1e10;
export const FONTE_MANUAL = "manual";

export interface CotacaoForm {
  base: string;
  quote: string;
  taxa: string;
  data: string;
}

export const normalizarMoeda = (code: string): string => code.trim().toUpperCase();

/** Aceita "5,4321" e "5.4321"; devolve NaN quando nao for um numero. */
export const parseTaxa = (texto: string): number => {
  const limpo = texto.trim().replace(/\s/g, "");
  if (!limpo) return NaN;
  const ponto = limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo;
  return /^\d+(\.\d+)?$/.test(ponto) ? Number(ponto) : NaN;
};

const dataValida = (iso: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const d = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso;
};

/** Mensagem de erro em PT-BR, ou null quando o formulario pode ser salvo. */
export const validarCotacao = (f: CotacaoForm): string | null => {
  if (!f.base || !f.quote) return "Escolha a moeda base e a moeda cotada.";
  if (normalizarMoeda(f.base) === normalizarMoeda(f.quote)) return "A moeda base e a cotada precisam ser diferentes.";
  const taxa = parseTaxa(f.taxa);
  if (!Number.isFinite(taxa) || taxa <= 0) return "Informe uma taxa maior que zero.";
  if (taxa >= TAXA_LIMITE_EXCLUSIVO) return "Taxa acima do limite aceito pelo banco (10 digitos inteiros).";
  if (!dataValida(f.data)) return "Informe uma data valida.";
  return null;
};

export const formatarTaxa = (taxa: number): string =>
  taxa.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 8 });

export const formatarData = (iso: string): string => {
  const [a, m, d] = iso.split("-");
  return d && m && a ? `${d}/${m}/${a}` : iso;
};

export const hojeISO = (): string => new Date().toISOString().slice(0, 10);

/** Erro do PostgREST/Postgres -> texto para o admin. */
export const mensagemErroCotacao = (err: { code?: string; message?: string }): string => {
  if (err.code === "23505") return "Ja existe cotacao desse par, nessa data e fonte.";
  if (err.code === "23503") return "Moeda nao cadastrada em currencies.";
  if (err.code === "42501") return "Sem permissao: so administradores gravam cotacoes.";
  return err.message ?? "Erro desconhecido.";
};
