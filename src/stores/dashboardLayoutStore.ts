import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { supabase } from '@/integrations/supabase/client';
import { Json } from '@/integrations/supabase/types';
import { logger } from '@/lib/logger';

export interface DashboardWidget {
  id: string;
  type: string;
  title: string;
  visible: boolean;
  order: number;
  size: 'small' | 'medium' | 'large' | 'full';
}

interface DashboardLayoutState {
  widgets: DashboardWidget[];
  isLoading: boolean;
  /** ISO timestamp of the last local mutation — used for conflict resolution */
  updatedAt: string | null;
  setWidgets: (widgets: DashboardWidget[]) => void;
  toggleWidgetVisibility: (id: string) => void;
  reorderWidgets: (fromIndex: number, toIndex: number) => void;
  resizeWidget: (id: string, size: DashboardWidget['size']) => void;
  resetLayout: () => void;
  loadFromDb: (dashboardId: string) => Promise<void>;
  saveToDb: (dashboardId: string) => Promise<void>;
}

const defaultWidgets: DashboardWidget[] = [
  // KPIs (top row)
  { id: 'kpi-aguardando', type: 'kpi', title: 'Aguard. Cotação', visible: true, order: 0, size: 'small' },
  { id: 'kpi-volume', type: 'kpi', title: 'Volume Mês', visible: true, order: 1, size: 'small' },
  { id: 'kpi-economia', type: 'kpi', title: 'Economia Gerada', visible: true, order: 2, size: 'small' },
  { id: 'kpi-sla', type: 'kpi', title: 'Taxa SLA', visible: true, order: 3, size: 'small' },

  // Charts (hierarchy: bigger first)
  { id: 'dashboard-insights', type: 'ai', title: 'Insights de IA', visible: true, order: 4, size: 'full' },
  { id: 'trend-charts', type: 'chart', title: 'Tendências e Distribuição', visible: true, order: 5, size: 'full' },
  { id: 'chart-pipeline', type: 'chart', title: 'Pipeline', visible: true, order: 6, size: 'large' },
  { id: 'chart-sla', type: 'chart', title: 'Distribuição SLA', visible: true, order: 7, size: 'large' },

  // Panels
  { id: 'buyer-performance', type: 'panel', title: 'Performance Comprador', visible: true, order: 8, size: 'large' },
  { id: 'supplier-ranking', type: 'panel', title: 'Ranking Fornecedores', visible: true, order: 9, size: 'medium' },
  { id: 'supplier-alerts', type: 'panel', title: 'Alertas Fornecedores', visible: true, order: 10, size: 'medium' },
  { id: 'savings-goal', type: 'panel', title: 'Meta de Economia', visible: true, order: 11, size: 'medium' },

  // Operational widgets
  { id: 'delivery-calendar', type: 'calendar', title: 'Calendário Entregas', visible: true, order: 12, size: 'full' },
  { id: 'urgent-items', type: 'list', title: 'Itens Urgentes', visible: true, order: 13, size: 'medium' },

  // AI widgets
  { id: 'demand-prediction', type: 'ai', title: 'Previsão de Demanda (IA)', visible: true, order: 14, size: 'large' },
  { id: 'risk-heatmap', type: 'ai', title: 'Análise de Riscos', visible: true, order: 15, size: 'full' },
  { id: 'active-sourcing', type: 'panel', title: 'RFx Ativos', visible: true, order: 16, size: 'medium' },
  { id: 'sourcing-intelligence', type: 'ai', title: 'Sourcing Predictive Intelligence', visible: true, order: 17, size: 'full' },
  { id: 'kpi-serie-diaria', type: 'chart', title: 'Evolucao Diaria de Compras', visible: true, order: 18, size: 'full' },
];

export const useDashboardLayoutStore = create<DashboardLayoutState>()(
  persist(
    (set, get) => ({
      widgets: defaultWidgets,
      isLoading: false,
      updatedAt: null,

      setWidgets: (widgets) => set({ widgets, updatedAt: new Date().toISOString() }),

      toggleWidgetVisibility: (id) => set((state) => ({
        widgets: state.widgets.map(w =>
          w.id === id ? { ...w, visible: !w.visible } : w
        ),
        updatedAt: new Date().toISOString(),
      })),

      reorderWidgets: (fromIndex, toIndex) => set((state) => {
        const widgets = [...state.widgets];
        const [removed] = widgets.splice(fromIndex, 1);
        widgets.splice(toIndex, 0, removed);
        return { widgets: widgets.map((w, i) => ({ ...w, order: i })), updatedAt: new Date().toISOString() };
      }),

      resizeWidget: (id, size) => set((state) => ({
        widgets: state.widgets.map(w =>
          w.id === id ? { ...w, size } : w
        ),
        updatedAt: new Date().toISOString(),
      })),

      resetLayout: () => set({ widgets: defaultWidgets, updatedAt: new Date().toISOString() }),

      loadFromDb: async (dashboardId) => {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        set({ isLoading: true });
        try {
          const { data, error } = await supabase
            .from('dashboard_layouts')
            .select('layout, updated_at')
            .eq('user_id', user.id)
            .eq('dashboard_id', dashboardId)
            .maybeSingle();

          if (error) throw error;
          if (data?.layout) {
            const { updatedAt: localUpdatedAt } = get();

            // Conflict resolution: DB wins only when its timestamp is strictly newer
            // than the local copy, or the local copy has never been written.
            const dbTs = data.updated_at ? new Date(data.updated_at).getTime() : 0;
            const localTs = localUpdatedAt ? new Date(localUpdatedAt).getTime() : 0;

            if (dbTs >= localTs) {
              const savedWidgets = data.layout as unknown as DashboardWidget[];
              const mergedWidgets = [...savedWidgets];
              defaultWidgets.forEach(defaultWidget => {
                if (!mergedWidgets.find(w => w.id === defaultWidget.id)) {
                  mergedWidgets.push(defaultWidget);
                }
              });
              // updatedAt is not bumped here — we're syncing FROM db, not mutating
              set({ widgets: mergedWidgets.sort((a, b) => a.order - b.order), updatedAt: data.updated_at ?? localUpdatedAt });
            } else {
              // Local is newer — push it back to DB to avoid losing the user's work
              const { widgets } = get();
              await supabase.from('dashboard_layouts').upsert({
                user_id: user.id,
                dashboard_id: dashboardId,
                layout: widgets as unknown as NonNullable<Json>,
                updated_at: localUpdatedAt ?? new Date().toISOString(),
              }, { onConflict: 'user_id,dashboard_id' });
            }
          }
        } catch (error) {
          logger.error('Error loading dashboard layout:', { error });
        } finally {
          set({ isLoading: false });
        }
      },

      saveToDb: async (dashboardId) => {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        const { widgets, updatedAt } = get();
        const now = updatedAt ?? new Date().toISOString();
        try {
          const { error } = await supabase
            .from('dashboard_layouts')
            .upsert({
              user_id: user.id,
              dashboard_id: dashboardId,
              layout: widgets as unknown as NonNullable<Json>,
              updated_at: now,
            }, { onConflict: 'user_id,dashboard_id' });

          if (error) throw error;
        } catch (error) {
          logger.error('Error saving dashboard layout:', { error });
        }
      }
    }),
    {
      name: 'dashboard-layout',
      // O estado persistido no navegador nao passa pelo merge de loadFromDb quando o
      // usuario nunca gravou layout em dashboard_layouts: sem isso, widget novo some
      // para quem ja visitou o dashboard antes.
      version: 1,
      migrate: (persisted) => {
        const estado = persisted as Partial<DashboardLayoutState> | undefined;
        const salvos = Array.isArray(estado?.widgets) ? estado.widgets : [];
        const completos = [...salvos];
        defaultWidgets.forEach((padrao) => {
          if (!completos.some((w) => w.id === padrao.id)) completos.push(padrao);
        });
        return { ...estado, widgets: completos.sort((a, b) => a.order - b.order) } as DashboardLayoutState;
      },
    }
  )
);
