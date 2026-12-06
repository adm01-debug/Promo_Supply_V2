import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { supabase } from '@/integrations/supabase/client';
import type { SupplierAlertConfig } from '@/stores/slaSettingsStore';

/**
 * Lista de referencia usada apenas quando o cadastro de fornecedores responde vazio.
 * A tela sempre prefere os fornecedores ativos do banco, para que nome e id batam
 * com os pedidos reais (antes a lista era fixa e um fornecedor novo nao aparecia).
 */
export const KNOWN_SUPPLIERS = [
  { id: 'xbz', name: 'XBZ Brindes' },
  { id: 'tech', name: 'Tech Brindes' },
  { id: 'stricker', name: 'Stricker / Spot Gifts' },
  { id: 'premium', name: 'Premium Gifts' },
  { id: 'asia', name: 'Asia Import' },
  { id: 'eco', name: 'Eco Brindes' },
];

interface SupplierThresholdConfigProps {
  globalThreshold: number;
  supplierConfigs: SupplierAlertConfig[];
  onConfigChange: (configs: SupplierAlertConfig[]) => void;
}


export const SupplierThresholdConfig = ({
  globalThreshold,
  supplierConfigs,
  onConfigChange,
}: SupplierThresholdConfigProps) => {
  const [isOpen, setIsOpen] = useState(false);

  // `v_fornecedores_ativos` ja entrega so os ativos (espelhados do Singu V2 +
  // avulsos sem CNPJ), entao a tela nao repete o filtro de status.
  const { data: suppliers = [], isLoading } = useQuery({
    queryKey: ['sla-suppliers-ativos'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('v_fornecedores_ativos')
        .select('id, razao_social, nome_fantasia')
        .order('razao_social');
      if (error) throw error;
      return (data || []).map((f) => ({
        id: f.id,
        name: f.nome_fantasia || f.razao_social,
      }));
    },
    staleTime: 300_000,
    enabled: isOpen,
  });

  // Sem cadastro carregado (ou lista vazia) a tela nao pode ficar em branco: cai na
  // lista de referencia para o alerta continuar configuravel.
  const fornecedores = useMemo(
    () => (suppliers.length > 0 ? suppliers : KNOWN_SUPPLIERS),
    [suppliers]
  );

  const configById = useMemo(
    () => new Map(supplierConfigs.map((c) => [c.supplierId, c])),
    [supplierConfigs]
  );

  // Descarta regras antigas cujo supplierId nao e um fornecedor real (ids 'xbz', 'tech'...).
  // Roda uma unica vez por conjunto de fornecedores carregado para nao apagar config em edicao.
  const prunedRef = useRef(false);
  useEffect(() => {
    if (prunedRef.current || !suppliers.length || !supplierConfigs.length) return;
    const valid = new Set(suppliers.map((s) => s.id));
    const unknown = supplierConfigs.filter((c) => !valid.has(c.supplierId));
    if (unknown.length) onConfigChange(supplierConfigs.filter((c) => valid.has(c.supplierId)));
    prunedRef.current = true;
  }, [suppliers, supplierConfigs, onConfigChange]);

  const updateSupplierConfig = (
    supplierId: string,
    supplierName: string,
    updates: Partial<SupplierAlertConfig>
  ) => {
    const existing = configById.get(supplierId);
    if (existing) {
      onConfigChange(
        supplierConfigs.map((c) => (c.supplierId === supplierId ? { ...c, ...updates } : c))
      );
    } else {
      onConfigChange([
        ...supplierConfigs,
        {
          supplierId,
          supplierName,
          enabled: updates.enabled ?? true,
          customThreshold: updates.customThreshold,
        },
      ]);
    }
  };

  const hasCustomConfig = (supplierId: string): boolean => {
    const config = configById.get(supplierId);
    return config?.customThreshold !== undefined || config?.enabled === false;
  };

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <CollapsibleTrigger asChild>
        <Button variant="ghost" size="sm" className="w-full justify-between gap-2 h-auto py-2">
          <span className="inline-flex items-center gap-2">
            <span className="text-sm font-medium">Configurações por Fornecedor</span>
            {supplierConfigs.length > 0 && (
              <span className="text-[10px] text-muted-foreground">
                ({supplierConfigs.length} regra{supplierConfigs.length > 1 ? 's' : ''})
              </span>
            )}
          </span>
          <span className="inline-flex items-center">
            {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </span>
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent className="space-y-3 pt-3">
        <p className="text-xs text-muted-foreground mb-3">
          Configure thresholds individuais ou desative alertas para fornecedores específicos
        </p>
        {isLoading && (
          <p className="text-xs text-muted-foreground">Carregando fornecedores do cadastro…</p>
        )}
        {fornecedores.map((supplier) => {
          const config = configById.get(supplier.id);
          const isEnabled = config?.enabled !== false;
          const customThreshold = config?.customThreshold;

          return (
            <div
              key={supplier.id}
              className={`p-3 rounded-lg border ${
                hasCustomConfig(supplier.id)
                  ? 'border-primary/30 bg-primary/5'
                  : 'border-border bg-muted/30'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium">{supplier.name}</span>
                <Switch
                  checked={isEnabled}
                  onCheckedChange={(checked) =>
                    updateSupplierConfig(supplier.id, supplier.name, { enabled: checked })
                  }
                />
              </div>
              {isEnabled && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id={`custom-${supplier.id}`}
                      checked={customThreshold !== undefined}
                      onChange={(e) =>
                        updateSupplierConfig(supplier.id, supplier.name, {
                          customThreshold: e.target.checked ? globalThreshold : undefined,
                        })
                      }
                      className="rounded border-border"
                    />
                    <Label htmlFor={`custom-${supplier.id}`} className="text-xs">
                      Threshold personalizado
                    </Label>
                  </div>
                  {customThreshold !== undefined && (
                    <div className="flex items-center gap-3">
                      <Slider
                        value={[customThreshold]}
                        onValueChange={(value) =>
                          updateSupplierConfig(supplier.id, supplier.name, {
                            customThreshold: value[0],
                          })
                        }
                        min={50}
                        max={100}
                        step={1}
                        className="flex-1"
                      />
                      <span className="text-sm font-bold w-12 text-right">
                        {customThreshold}%
                      </span>
                    </div>
                  )}
                  {customThreshold === undefined && (
                    <p className="text-xs text-muted-foreground">
                      Usando threshold global: {globalThreshold}%
                    </p>
                  )}
                </div>
              )}
              {!isEnabled && (
                <p className="text-xs text-muted-foreground">Alertas desativados</p>
              )}
            </div>
          );
        })}
      </CollapsibleContent>
    </Collapsible>
  );
};