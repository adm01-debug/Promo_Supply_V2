/**
 * Regras de SLA por fornecedor. A chave e o fornecedores.id real (uuid) -- antes
 * a tela usava ids inventados ('xbz', 'stricker'...) e nenhuma regra chegava ao
 * fornecedor. O objeto e gravado em notification_preferences.supplier_sla_config.
 */
/** Formato gravado em notification_preferences (chave = fornecedores.id). */
export interface SupplierSlaConfigEntry {
  supplierId: string;
  supplierName?: string;
  enabled: boolean;
  customThreshold?: number;
}

export const toSupplierSlaConfig = (
  configs: SupplierSlaConfigEntry[]
): SupplierSlaConfig =>
  configs.reduce<SupplierSlaConfig>((acc, c) => {
    acc[c.supplierId] = { enabled: c.enabled, customThreshold: c.customThreshold };
    return acc;
  }, {});

export interface SupplierSlaRule {
  enabled: boolean;
  customThreshold?: number;
}

export type SupplierSlaConfig = Record<string, SupplierSlaRule>;

/** Threshold efetivo do fornecedor: regra propria > global; null quando desativado. */
export const resolveSupplierThreshold = (
  supplierId: string,
  rule: SupplierSlaRule | undefined,
  globalThreshold: number
): number | null => {
  if (!rule) return globalThreshold;
  if (!rule.enabled) return null;
  return rule.customThreshold ?? globalThreshold;
};