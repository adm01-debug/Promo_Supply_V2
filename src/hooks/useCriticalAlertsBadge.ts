import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { abrirCanalPostgres } from "@/lib/realtime";
import { useAuth } from "@/features/auth/hooks/useAuthContext";
import { exigeAcao, SEVERIDADES_QUE_EXIGEM_ACAO } from "./criticalAlertsSeverity";

const STORAGE_KEY = "critical_alerts_last_seen_at";

/**
 * Conta alertas não resolvidos que exigem ação (EMERGENCY, CRITICAL e HIGH)
 * criados após a última visita do usuário ao dashboard de saúde. Assina Realtime
 * para incremento instantâneo e reproduz um beep curto nesses alertas.
 *
 * HIGH entra na conta porque é a severidade que o banco realmente usa: em
 * 06/12/2026 produção tinha 487 alertas HIGH (2 abertos, entre eles
 * xbz_sync_stalled) contra 4 CRITICAL, todos resolvidos desde 12/11 — o sininho
 * ficava apagado com o sistema avisando que a integração estava parada.
 */
export function useCriticalAlertsBadge() {
  const { tenantId } = useAuth();
  const [count, setCount] = useState(0);

  const getLastSeen = () => {
    try {
      return localStorage.getItem(STORAGE_KEY) ?? new Date(0).toISOString();
    } catch {
      return new Date(0).toISOString();
    }
  };

  const refresh = useCallback(async () => {
    const lastSeen = getLastSeen();
    let query = supabase
      .from("system_alerts")
      .select("id", { count: "exact", head: true })
      .in("severity", [...SEVERIDADES_QUE_EXIGEM_ACAO])
      .is("resolved_at", null)
      .gt("created_at", lastSeen);
    // Scanners, cron e watchdog gravam alerta global (tenant_id nulo); a RLS so o entrega a admin.
    if (tenantId) query = query.or(`tenant_id.eq.${tenantId},tenant_id.is.null`);
    const { count: c } = await query;
    setCount(c ?? 0);
  }, [tenantId]);

  const markAsSeen = useCallback(() => {
    try {
      localStorage.setItem(STORAGE_KEY, new Date().toISOString());
    } catch {
      /* ignore */
    }
    setCount(0);
  }, []);

  useEffect(() => {
    refresh();
    const channel = abrirCanalPostgres("critical_alerts_badge")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "system_alerts",
        },
        (payload) => {
          const row = payload.new as { severity?: string; tenant_id?: string };
          if (tenantId && row.tenant_id && row.tenant_id !== tenantId) return;
          if (exigeAcao(row.severity)) {
            setCount((prev) => prev + 1);
            playBeep();
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [refresh, tenantId]);

  return { count, markAsSeen, refresh };
}

function playBeep() {
  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 880;
    gain.gain.value = 0.05;
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    setTimeout(() => {
      osc.stop();
      ctx.close();
    }, 220);
  } catch {
    /* ignore */
  }
}
