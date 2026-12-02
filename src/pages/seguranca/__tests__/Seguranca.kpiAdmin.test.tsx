import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import Seguranca from '../Seguranca';

// QA J15-03: /seguranca e o destino de "Meu Perfil" de qualquer usuario, mas os
// quatro KPIs do topo vinham de queries com `enabled: !!user && isAdmin`
// (useSecurityLogs.ts:89,105,120,135). Para quem nao e admin eles liam
// "Falhas (24h): 0" e "Eventos Criticos: 0" — zero por falta de permissao, nao
// por ausencia de ataque. O painel agora so aparece para admin.

const mocks = vi.hoisted(() => ({ isAdmin: false }));

// A pagina carrega paineis que importam o client no topo do modulo (useMFA.ts:3).
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => ({
      select: () => ({ order: () => Promise.resolve({ data: [], error: null }) }),
    }),
    rpc: () => Promise.resolve({ data: [], error: null }),
    auth: { getUser: () => Promise.resolve({ data: { user: null }, error: null }) },
  },
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({
    user: { id: 'u1' },
    isAdmin: mocks.isAdmin,
    role: mocks.isAdmin ? 'admin' : 'viewer',
  }),
}));

vi.mock('@/hooks/useSecurityLogs', () => ({
  useSecurityLogs: () => ({
    getStats: () => (mocks.isAdmin
      ? { failedLogins24h: 7, blockedIPsActive: 2, criticalEvents: 3, activeSessionsCount: 5 }
      : { failedLogins24h: 0, blockedIPsActive: 0, criticalEvents: 0, activeSessionsCount: 0 }),
  }),
}));

vi.mock('@/hooks/usePermissions', () => ({
  usePermissions: () => ({
    hasPermission: () => false,
    hasAllPermissions: () => false,
    hasAnyPermission: () => false,
    isLoading: false,
  }),
}));

vi.mock('@/components/notifications/NotificationSettingsPanel', () => ({
  NotificationSettingsPanel: () => <div>painel de notificacoes</div>,
}));

afterEach(() => {
  cleanup();
  mocks.isAdmin = false;
});

describe('Central de Seguranca / KPIs so para quem tem acesso aos dados (J15-03)', () => {
  it('nao mostra numero de seguranca para usuario sem permissao', () => {
    mocks.isAdmin = false;
    render(<Seguranca />);

    expect(screen.queryByText('Falhas (24h)')).toBeNull();
    expect(screen.queryByText('IPs Bloqueados')).toBeNull();
    expect(screen.queryByText('Eventos Críticos')).toBeNull();
    expect(screen.queryByText('Sessões Ativas')).toBeNull();
    // as abas de uso pessoal continuam disponiveis
    expect(screen.getByText('painel de notificacoes')).toBeTruthy();
  });

  // O esperado do cenario J15-03 e "negado ou tela reduzida COM aviso". Sumir com os
  // cards em silencio esconde tambem o caso do admin legitimo que perdeu o papel por
  // falha de leitura (useAuth zera `role` quando `user_roles` falha): ele ficaria sem
  // os numeros e sem nenhuma pista do motivo.
  it('explica por que os indicadores nao aparecem, em vez de so sumir', () => {
    mocks.isAdmin = false;
    render(<Seguranca />);

    expect(screen.getByText('Indicadores de segurança ficam com o administrador')).toBeTruthy();
    expect(screen.getByText(/zero.*não significa que não houve incidente/i)).toBeTruthy();
    expect(screen.getByText(/leitura da sua permissão pode ter falhado/i)).toBeTruthy();
  });

  it('para admin nao aparece o aviso, so os numeros', () => {
    mocks.isAdmin = true;
    render(<Seguranca />);

    expect(screen.queryByText('Indicadores de segurança ficam com o administrador')).toBeNull();
  });

  it('mostra os KPIs reais para admin', () => {
    mocks.isAdmin = true;
    render(<Seguranca />);

    expect(screen.getByText('Falhas (24h)')).toBeTruthy();
    expect(screen.getByText('7')).toBeTruthy();
    expect(screen.getByText('Eventos Críticos')).toBeTruthy();
    expect(screen.getByText('3')).toBeTruthy();
  });
});
