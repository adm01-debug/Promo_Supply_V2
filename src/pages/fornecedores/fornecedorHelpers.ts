import type { Fornecedor } from "@/hooks/useFornecedores";
import { nullishStr } from "@/lib/dbMapping";

export interface LegacyFornecedor {
  id: string;
  razao_social: string;
  nome_fantasia: string;
  razaoSocial: string;
  nomeFantasia: string;
  cnpj: string;
  tipo: "IMPORTADORA" | "FABRICANTE" | "DISTRIBUIDORA";
  ramos: string[];
  vendeProduto: "LISO" | "PERSONALIZADO" | "AMBOS";
  email: string;
  telefone: string;
  whatsapp: string;
  apiIntegrada: boolean;
  /**
   * Nota na escala 0-5 com fracao (`fornecedores.avaliacao` e numeric(3,2)).
   * Nao arredondar: o cartao mobile imprime toFixed(1) e escolhe a cor em
   * 4.1 / 4.5 — arredondar apagava justamente essa diferenca.
   */
  rating: number;
  totalMes: number;
  ultimaCompra: string;
  /**
   * Status real da linha (`fornecedores_status_check`: ativo | inativo |
   * bloqueado | pendente). Sobe cru porque o menu de acoes da linha precisa
   * saber se oferece "Ativar" ou "Desativar" (QA L03).
   */
  status: 'ativo' | 'inativo' | 'bloqueado' | 'pendente';
}

// `Fornecedor` (DB row) uses `field: T | null`; `LegacyFornecedor` (UI) uses
// non-nullable fields with empty-string sentinels. The conversion is funnelled
// through `nullishStr` (NOT `||`) so legitimate empty strings round-trip and
// `null` becomes `''` only when truly absent. `nome_fantasia` falls back to
// `razao_social` because the UI always wants a display name.
export const adaptToLegacy = (f: Fornecedor): LegacyFornecedor => ({
  id: f.id,
  razao_social: f.razao_social,
  nome_fantasia: nullishStr(f.nome_fantasia, f.razao_social),
  razaoSocial: f.razao_social,
  nomeFantasia: nullishStr(f.nome_fantasia, f.razao_social),
  cnpj: nullishStr(f.cnpj),
  tipo: f.tipo === 'internacional' ? 'IMPORTADORA' : f.tipo === 'local' ? 'DISTRIBUIDORA' : 'FABRICANTE',
  status: (f.status as LegacyFornecedor['status']) ?? 'pendente',
  ramos: f.segmento ? [f.segmento] : [],
  vendeProduto: 'AMBOS',
  email: nullishStr(f.email),
  telefone: nullishStr(f.telefone),
  whatsapp: nullishStr(f.telefone),
  apiIntegrada: !!f.integrado_api,
  rating: Math.min(Math.max(f.avaliacao ?? 0, 0), 5),
  totalMes: 0,
  ultimaCompra: '-',
});

export const getTipoLabel = (tipo: LegacyFornecedor["tipo"]) => {
  const labels = { IMPORTADORA: "Importadora", FABRICANTE: "Fabricante", DISTRIBUIDORA: "Distribuidora" };
  return labels[tipo];
};

export const getTipoBadgeColor = (tipo: LegacyFornecedor["tipo"]) => {
  const colors = { 
    IMPORTADORA: "bg-info/20 text-info border-blue-500/30",
    FABRICANTE: "bg-purple-500/20 text-purple-400 border-purple-500/30",
    DISTRIBUIDORA: "bg-cyan-500/20 text-cyan-400 border-cyan-500/30"
  };
  return colors[tipo];
};

export const getProdutoLabel = (produto: LegacyFornecedor["vendeProduto"]) => {
  const labels = { LISO: "Liso", PERSONALIZADO: "Personalizado", AMBOS: "Liso + Personalizado" };
  return labels[produto];
};
