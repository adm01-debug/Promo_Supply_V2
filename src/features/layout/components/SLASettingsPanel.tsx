import { useState, useEffect, forwardRef } from 'react';
import { Settings2, RotateCcw, Save, Bell, Mail, Clock, AlertTriangle, Building2, Percent, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Separator } from '@/components/ui/separator';
import { Slider } from '@/components/ui/slider';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from '@/components/ui/dialog';
import { useSLASettings, SLASettings } from '@/stores/slaSettingsStore';
import { useAuth } from '@/features/auth';
import { toast } from "@/lib/feedbackToast";
import { SupplierThresholdConfig } from './sla-settings/SupplierThresholdConfig';
import { toSupplierSlaConfig } from '@/lib/supplierSlaRules';
import { useSupplierSlaConfig } from '@/hooks/useSupplierSlaConfig';
import { useSlaConfig, type LimitesSlaDaEmpresa } from '@/hooks/useSlaConfig';

const DEFAULT_SETTINGS: SLASettings = {
  warningThresholdDays: 2,
  criticalThresholdDays: 1,
  checkIntervalMinutes: 1,
  enableBrowserNotifications: true,
  enableEmailNotifications: true,
  emailRecipients: [],
  supplierSLAThreshold: 85,
  enableSupplierAlerts: true,
  supplierAlertConfigs: [],
};

/** Valores da tela para a empresa; sem linha no banco valem os padrões. */
const limitesDaTela = (linha: LimitesSlaDaEmpresa | null | undefined) => ({
  warningThresholdDays: linha?.warning_days ?? DEFAULT_SETTINGS.warningThresholdDays,
  criticalThresholdDays: linha?.critical_days ?? DEFAULT_SETTINGS.criticalThresholdDays,
});

export const SLASettingsPanel = forwardRef<HTMLDivElement>((_props, ref) => {
  const { settings, updateSettings, resetToDefaults } = useSLASettings();
  const { profile } = useAuth();
  const [localSettings, setLocalSettings] = useState<SLASettings>(settings);
  const [open, setOpen] = useState(false);

  // Email multi-tenant: quando o painel abre e ainda não há destinatário
  // configurado (ou só o e-mail fixo antigo), sinaliza o e-mail real do usuário.
  const seedEmailRecipients = (base: SLASettings): SLASettings => {
    const email = profile?.email;
    if (!email) return base;
    const hasCustom = base.emailRecipients.some(
      (r) => r !== 'compras@promobrindes.com.br'
    );
    if (base.emailRecipients.length > 0 && hasCustom) return base;
    return { ...base, emailRecipients: [...base.emailRecipients, email] };
  };

  // Regras por fornecedor: fonte da verdade no banco (notification_preferences),
  // compartilhadas entre navegadores. O store local so espelha para os alertas.
  const { config: supplierConfigByDb, saveConfig: saveSupplierConfig, error: supplierConfigError } =
    useSupplierSlaConfig();

  // Limites de pedido: fonte da verdade em sla_config (por empresa). O store local
  // so espelha para os alertas da tela.
  const sla = useSlaConfig();
  const editaLimites = sla.podeEditar && sla.carregado;

  useEffect(() => {
    if (!sla.carregado) return;
    const limites = limitesDaTela(sla.limites);
    updateSettings(limites);
    setLocalSettings((atual) => ({ ...atual, ...limites }));
  }, [sla.carregado, sla.limites, updateSettings]);

  const handleOpenChange = (isOpen: boolean) => {
    if (isOpen) {
      const base = seedEmailRecipients(settings);
      const dbConfigs: SLASettings['supplierAlertConfigs'] = Object.entries(supplierConfigByDb).map(
        ([supplierId, rule]) => ({
          supplierId,
          supplierName: supplierId,
          enabled: rule.enabled,
          customThreshold: rule.customThreshold,
        })
      );
      const merged = new Map(base.supplierAlertConfigs.map((c) => [c.supplierId, c]));
      dbConfigs.forEach((c) => merged.set(c.supplierId, { ...merged.get(c.supplierId), ...c } as typeof c));
      setLocalSettings({ ...base, supplierAlertConfigs: Array.from(merged.values()) });
    }
    setOpen(isOpen);
  };

  const handleSave = async () => {
    if (localSettings.warningThresholdDays < localSettings.criticalThresholdDays) {
      toast.error('O threshold de atenção deve ser maior que o crítico');
      return;
    }
    // Campo vazio chega como NaN: `< 1` deixaria passar.
    if (!(localSettings.warningThresholdDays >= 1 && localSettings.criticalThresholdDays >= 1)) {
      toast.error('Os thresholds devem ser pelo menos 1 dia');
      return;
    }
    if (localSettings.warningThresholdDays > 30) {
      toast.error('O threshold de atenção deve ser de no máximo 30 dias');
      return;
    }
    if (localSettings.checkIntervalMinutes < 1) {
      toast.error('O intervalo de verificação deve ser pelo menos 1 minuto');
      return;
    }
    if (localSettings.supplierSLAThreshold < 50 || localSettings.supplierSLAThreshold > 100) {
      toast.error('O threshold de SLA do fornecedor deve estar entre 50% e 100%');
      return;
    }

    if (editaLimites) {
      try {
        await sla.salvar({
          warning_days: localSettings.warningThresholdDays,
          critical_days: localSettings.criticalThresholdDays,
        });
      } catch {
        toast.error('Não foi possível salvar os limites de alerta da empresa');
        return;
      }
    }

    const saved = await saveSupplierConfig(toSupplierSlaConfig(localSettings.supplierAlertConfigs));
    if (!saved) {
      toast.error(supplierConfigError || 'Nao foi possivel salvar as regras por fornecedor');
      return;
    }

    updateSettings(localSettings);
    toast.success('Configurações de SLA salvas');
    setOpen(false);
  };

  const handleReset = async () => {
    if (editaLimites) {
      try {
        await sla.restaurarPadrao();
      } catch {
        toast.error('Não foi possível restaurar os limites de alerta da empresa');
        return;
      }
    }
    await saveSupplierConfig({});
    resetToDefaults();
    // Quem nao edita continua com os limites da empresa.
    const limites = limitesDaTela(editaLimites ? null : sla.limites);
    updateSettings(limites);
    setLocalSettings({ ...DEFAULT_SETTINGS, ...limites });
    toast.info('Configurações restauradas para o padrão');
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon">
          <Settings2 className="h-5 w-5" />
        </Button>
      </DialogTrigger>
      <DialogContent aria-describedby="dialog-desc" className="sm:max-w-[550px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-primary" />
            Configurações de SLA
          </DialogTitle>
          <DialogDescription id="dialog-desc">
            Configure os limites de alerta e canais de notificação para monitoramento de SLA.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Order Thresholds Section */}
          <div className="space-y-4">
            <h4 className="text-sm font-medium flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-warning" />
              Limites de Alerta - Pedidos (dias antes do prazo)
            </h4>

            {sla.isLoading && (
              <p role="status" className="flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="h-3 w-3 animate-spin" />
                Carregando os limites da empresa...
              </p>
            )}
            {sla.isError && (
              <div role="alert" className="flex items-center justify-between gap-2 text-xs text-destructive">
                <span>Não foi possível carregar os limites da empresa.</span>
                <Button variant="outline" size="sm" onClick={() => sla.recarregar()}>
                  Tentar novamente
                </Button>
              </div>
            )}
            {sla.carregado && !sla.podeEditar && (
              <p className="text-xs text-muted-foreground">
                Somente administrador ou coordenador altera estes limites.
              </p>
            )}
            {editaLimites && !sla.limites && (
              <p className="text-xs text-muted-foreground">
                A empresa ainda não salvou limites: o servidor usa 2 dias de atenção e só trata como
                crítico no dia do vencimento. Salve para aplicar os valores abaixo.
              </p>
            )}
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="warning" className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-warning" />
                  Atenção
                </Label>
                <Input
                  id="warning"
                  type="number"
                  disabled={!editaLimites}
                  min={1}
                  max={30}
                  value={Number.isNaN(localSettings.warningThresholdDays) ? '' : localSettings.warningThresholdDays}
                  onChange={(e) =>
                    setLocalSettings({
                      ...localSettings,
                      warningThresholdDays: parseInt(e.target.value, 10),
                    })
                  }
                />
                <p className="text-xs text-muted-foreground">
                  Alerta e cobrança do fornecedor quando faltarem {localSettings.warningThresholdDays || '—'} dias
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="critical" className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-destructive" />
                  Crítico
                </Label>
                <Input
                  id="critical"
                  type="number"
                  disabled={!editaLimites}
                  min={1}
                  max={30}
                  value={Number.isNaN(localSettings.criticalThresholdDays) ? '' : localSettings.criticalThresholdDays}
                  onChange={(e) =>
                    setLocalSettings({
                      ...localSettings,
                      criticalThresholdDays: parseInt(e.target.value, 10),
                    })
                  }
                />
                <p className="text-xs text-muted-foreground">
                  Alerta urgente quando faltar {localSettings.criticalThresholdDays || '—'} dia(s)
                </p>
              </div>
            </div>
          </div>

          <Separator />

          {/* Supplier SLA Threshold */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-medium flex items-center gap-2">
                <Building2 className="h-4 w-4 text-primary" />
                Alertas de Fornecedor
              </h4>
              <Switch
                checked={localSettings.enableSupplierAlerts}
                onCheckedChange={(checked) =>
                  setLocalSettings({
                    ...localSettings,
                    enableSupplierAlerts: checked,
                  })
                }
              />
            </div>

            {localSettings.enableSupplierAlerts && (
              <div className="space-y-4 pl-2 border-l-2 border-primary/20">
                <div className="space-y-2">
                  <span className="flex items-center gap-2">
                    <Percent className="h-3 w-3" />
                    Threshold Global de SLA
                  </span>
                  <div className="flex items-center gap-4">
                    <Slider
                      value={[localSettings.supplierSLAThreshold]}
                      onValueChange={(value) =>
                        setLocalSettings({
                          ...localSettings,
                          supplierSLAThreshold: value[0],
                        })
                      }
                      min={50}
                      max={100}
                      step={1}
                      className="flex-1"
                    />
                    <span className="text-lg font-bold w-14 text-right">
                      {localSettings.supplierSLAThreshold}%
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Threshold padrão para todos os fornecedores
                  </p>
                </div>

                <Separator className="my-3" />

                <SupplierThresholdConfig
                  globalThreshold={localSettings.supplierSLAThreshold}
                  supplierConfigs={localSettings.supplierAlertConfigs}
                  onConfigChange={(configs) =>
                    setLocalSettings({
                      ...localSettings,
                      supplierAlertConfigs: configs,
                    })
                  }
                />
              </div>
            )}
          </div>

          <Separator />

          {/* Check Interval */}
          <div className="space-y-2">
            <Label htmlFor="interval" className="flex items-center gap-2">
              <Clock className="h-4 w-4" />
              Intervalo de Verificação (minutos)
            </Label>
            <Input
              id="interval"
              type="number"
              min={1}
              max={60}
              value={localSettings.checkIntervalMinutes}
              onChange={(e) =>
                setLocalSettings({
                  ...localSettings,
                  checkIntervalMinutes: parseInt(e.target.value, 10) || 1,
                })
              }
              className="w-32"
            />
            <p className="text-xs text-muted-foreground">
              O sistema verificará os prazos a cada {localSettings.checkIntervalMinutes} minuto(s)
            </p>
          </div>

          <Separator />

          {/* Notification Channels */}
          <div className="space-y-4">
            <h4 className="text-sm font-medium">Canais de Notificação</h4>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-muted-foreground" />
                <Label htmlFor="browser-notifications">Notificações do Navegador</Label>
              </div>
              <Switch
                id="browser-notifications"
                checked={localSettings.enableBrowserNotifications}
                onCheckedChange={(checked) =>
                  setLocalSettings({
                    ...localSettings,
                    enableBrowserNotifications: checked,
                  })
                }
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-muted-foreground" />
                <Label htmlFor="email-notifications">Notificações por Email</Label>
              </div>
              <Switch
                id="email-notifications"
                checked={localSettings.enableEmailNotifications}
                onCheckedChange={(checked) =>
                  setLocalSettings({
                    ...localSettings,
                    enableEmailNotifications: checked,
                  })
                }
              />
            </div>
          </div>
        </div>

        <DialogFooter className="flex justify-between sm:justify-between">
          <Button variant="outline" onClick={handleReset} className="gap-2">
            <RotateCcw className="h-4 w-4" />
            Restaurar Padrão
          </Button>
          <Button onClick={handleSave} className="gap-2">
            <Save className="h-4 w-4" />
            Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
});
SLASettingsPanel.displayName = 'SLASettingsPanel';
