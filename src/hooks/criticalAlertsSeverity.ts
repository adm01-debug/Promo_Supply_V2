// Severidade de public.system_alerts: o CHECK do banco
// (system_alerts_severity_canonica_check) so exige MAIUSCULA, e a escada usada
// pelo painel de saude e EMERGENCY > CRITICAL > HIGH > MEDIUM > LOW > INFO
// (src/pages/admin/HealthDashboard.tsx:309). Daquela escada, estes tres sao os
// que pedem acao de alguem agora.
export const SEVERIDADES_QUE_EXIGEM_ACAO = ['EMERGENCY', 'CRITICAL', 'HIGH'] as const;

export type SeveridadeQueExigeAcao = (typeof SEVERIDADES_QUE_EXIGEM_ACAO)[number];

export function exigeAcao(severity: unknown): boolean {
  if (typeof severity !== 'string') return false;
  const canonica = severity.trim().toUpperCase();
  return (SEVERIDADES_QUE_EXIGEM_ACAO as readonly string[]).includes(canonica);
}
