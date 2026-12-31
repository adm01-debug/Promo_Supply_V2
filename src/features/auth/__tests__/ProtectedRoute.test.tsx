import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import { ProtectedRoute } from '@/features/auth/components/ProtectedRoute';
import type { AppRole } from '@/features/auth';

const signOut = vi.fn();

const authState: {
  loading: boolean;
  user: unknown;
  role: AppRole | null;
  mfaPendente: boolean;
  profile: unknown;
  tenantId: string | null;
  erroDadosDaConta: string | null;
  carregandoDadosDaConta: boolean;
} = {
  loading: false,
  user: { id: 'u1' },
  role: 'admin',
  mfaPendente: false,
  profile: { user_id: 'u1' },
  tenantId: 't1',
  erroDadosDaConta: null,
  carregandoDadosDaConta: false,
};

const recarregarDadosDaConta = vi.fn();

vi.mock('@/features/auth', () => ({
  useAuth: () => ({
    user: authState.user,
    loading: authState.loading,
    mfaPendente: authState.mfaPendente,
    profile: authState.profile,
    tenantId: authState.tenantId,
    erroDadosDaConta: authState.erroDadosDaConta,
    carregandoDadosDaConta: authState.carregandoDadosDaConta,
    recarregarDadosDaConta,
    signOut,
    isAdmin: authState.role === 'admin',
    hasRole: (required: AppRole | AppRole[]) => {
      if (authState.role === 'admin') return true;
      if (authState.role === null) return false;
      return Array.isArray(required) ? required.includes(authState.role) : required === authState.role;
    },
  }),
}));

vi.mock('@/lib/feedbackToast', () => ({
  toast: { warning: vi.fn(), success: vi.fn(), error: vi.fn() },
}));

const renderAt = (requiredRole?: AppRole | AppRole[]) =>
  render(
    <MemoryRouter initialEntries={['/auditoria']}>
      <Routes>
        <Route
          path="/auditoria"
          element={<ProtectedRoute requiredRole={requiredRole}>conteudo</ProtectedRoute>}
        />
        <Route path="/compras" element={<div>dashboard</div>} />
        <Route path="/auth" element={<div>login</div>} />
      </Routes>
    </MemoryRouter>,
  );

describe('ProtectedRoute', () => {
  beforeEach(() => {
    authState.loading = false;
    authState.user = { id: 'u1' };
    authState.role = 'admin';
    authState.mfaPendente = false;
    authState.profile = { user_id: 'u1' };
    authState.tenantId = 't1';
    authState.erroDadosDaConta = null;
    authState.carregandoDadosDaConta = false;
    signOut.mockClear();
    recarregarDadosDaConta.mockClear();
  });

  // J13-09: `profile`/`tenantId` nulos tem DUAS causas -- conta realmente sem
  // empresa vinculada, e falha de LEITURA (rede, RLS, timeout). No fetch de
  // `useAuth` a falha so loga e deixa os dois nulos com loading=false, igual ao
  // primeiro caso. Tratar os dois como o mesmo trancaria o usuario legitimo fora
  // do sistema a cada falha transitoria, oferecendo apenas "Sair".
  describe('falha de leitura dos dados da conta nao e "sem empresa"', () => {
    it('com erro de leitura, nao diz que a conta esta sem empresa vinculada', () => {
      authState.erroDadosDaConta = 'Nao foi possivel carregar os dados da sua conta (perfil).';
      authState.profile = null;
      authState.tenantId = null;

      renderAt();

      expect(screen.queryByText('Conta sem empresa vinculada')).not.toBeInTheDocument();
      expect(screen.getByText('Nao foi possivel carregar sua conta')).toBeInTheDocument();
    });

    it('oferece tentar de novo em vez de so Sair', () => {
      authState.erroDadosDaConta = 'Nao foi possivel carregar os dados da sua conta (empresa).';
      authState.profile = null;
      authState.tenantId = null;

      renderAt();

      const botao = screen.getByRole('button', { name: /Tentar de novo/i });
      botao.click();

      expect(recarregarDadosDaConta).toHaveBeenCalledTimes(1);
      expect(signOut).not.toHaveBeenCalled();
    });

    // O botao limpa o erro e dispara a leitura; no intervalo ate a resposta,
    // `profile` e `tenantId` seguem nulos e `loading` segue false. Sem marcar a
    // leitura em voo, a tela que aparece nesse intervalo e justamente
    // "Conta sem empresa vinculada" -- a afirmacao falsa que este fix combate.
    it('durante a nova tentativa mostra carregando, nao "sem empresa vinculada"', () => {
      authState.erroDadosDaConta = null;
      authState.carregandoDadosDaConta = true;
      authState.profile = null;
      authState.tenantId = null;

      renderAt();

      expect(screen.queryByText('Conta sem empresa vinculada')).not.toBeInTheDocument();
      expect(screen.queryByText('Nao foi possivel carregar sua conta')).not.toBeInTheDocument();
      expect(screen.getByText('Carregando...')).toBeInTheDocument();
    });

    it('sem erro de leitura e sem vinculo, continua barrando por falta de empresa', () => {
      authState.erroDadosDaConta = null;
      authState.profile = null;
      authState.tenantId = null;

      renderAt();

      expect(screen.getByText('Conta sem empresa vinculada')).toBeInTheDocument();
      expect(screen.queryByText('conteudo')).not.toBeInTheDocument();
    });
  });

  it('renderiza o conteudo quando o papel tem permissao', () => {
    authState.role = 'buyer';
    renderAt(['admin', 'coordinator', 'buyer', 'finance']);
    expect(screen.getByText('conteudo')).toBeInTheDocument();
  });

  it('mostra acesso restrito em vez de redirecionar silenciosamente', () => {
    authState.role = 'viewer';
    renderAt(['admin', 'coordinator', 'buyer', 'finance']);
    expect(screen.queryByText('conteudo')).not.toBeInTheDocument();
    expect(screen.getByText('Acesso restrito')).toBeInTheDocument();
    expect(screen.queryByText('dashboard')).not.toBeInTheDocument();
  });

  it('redireciona para o login quando nao ha sessao', () => {
    authState.user = null;
    renderAt('admin');
    expect(screen.getByText('login')).toBeInTheDocument();
  });

  it('manda a conta do portal do fornecedor para /portal, sem renderizar tela da empresa', () => {
    authState.user = { id: 'f1', role: 'supplier' };
    authState.role = 'supplier';
    authState.profile = null;
    authState.tenantId = null;
    render(
      <MemoryRouter initialEntries={['/auditoria']}>
        <Routes>
          <Route path="/auditoria" element={<ProtectedRoute>conteudo</ProtectedRoute>} />
          <Route path="/portal" element={<div>portal</div>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText('portal')).toBeInTheDocument();
    expect(screen.queryByText('conteudo')).not.toBeInTheDocument();
    expect(screen.queryByText('Conta sem empresa vinculada')).not.toBeInTheDocument();
  });

  // QA-043 (AUT-08): sem o state.from o login sempre voltava para /compras e o
  // usuario perdia a tela onde estava, inclusive a query string.
  it('entrega a rota de origem (path + busca) para o login devolver o usuario la', () => {
    authState.user = null;
    const AuthProbe = () => {
      const location = useLocation();
      const from = (location.state as { from?: string } | null)?.from;
      return <div>{`origem=${from ?? 'sem-origem'}`}</div>;
    };
    render(
      <MemoryRouter initialEntries={['/auditoria?tab=2']}>
        <Routes>
          <Route path="/auditoria" element={<ProtectedRoute>conteudo</ProtectedRoute>} />
          <Route path="/auth" element={<AuthProbe />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText('origem=/auditoria?tab=2')).toBeInTheDocument();
    expect(screen.queryByText('conteudo')).not.toBeInTheDocument();
  });

  // Fix MFA: com fator verificado a sessao de senha e aal1; o app nao pode
  // renderizar antes do codigo, nem se a pagina for recarregada no meio do passo.
  it('manda para o login quando falta o segundo fator, mesmo com sessao e papel', () => {
    authState.mfaPendente = true;
    renderAt('admin');
    expect(screen.getByText('login')).toBeInTheDocument();
    expect(screen.queryByText('conteudo')).not.toBeInTheDocument();
  });

  // J13-09: sem linha em `profiles` o get_user_grupo_id() devolve NULL, a RLS
  // zera toda tabela por tenant e o app abria inteiro e vazio, sem aviso.
  it('barra quem nao tem profile em vez de abrir o app vazio', () => {
    authState.profile = null;
    renderAt();
    expect(screen.queryByText('conteudo')).not.toBeInTheDocument();
    expect(screen.getByText('Conta sem empresa vinculada')).toBeInTheDocument();
  });

  // J13-09/J13-10: sem user_tenants e sem profiles.tenant_id o current_tenant_id()
  // devolve NULL — mesma tela vazia, e a auditoria da conta fica com furo.
  it('barra quem nao tem empresa resolvida em vez de abrir o app vazio', () => {
    authState.tenantId = null;
    renderAt();
    expect(screen.queryByText('conteudo')).not.toBeInTheDocument();
    expect(screen.getByText('Conta sem empresa vinculada')).toBeInTheDocument();
  });

  it('mostra a falta de empresa antes de "Acesso restrito", que esconderia a causa', () => {
    authState.tenantId = null;
    authState.role = 'viewer';
    renderAt('admin');
    expect(screen.getByText('Conta sem empresa vinculada')).toBeInTheDocument();
    expect(screen.queryByText('Acesso restrito')).not.toBeInTheDocument();
  });

  it('bloqueia quando o papel nao foi carregado', () => {
    authState.role = null;
    renderAt('admin');
    expect(screen.getByText('Acesso restrito')).toBeInTheDocument();
  });
});