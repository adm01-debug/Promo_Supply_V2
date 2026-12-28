import { ReactNode, useEffect } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Building2, Loader2, ShieldOff } from 'lucide-react';
import { useAuth } from '@/features/auth';
import type { AppRole } from '@/features/auth';
import { toast } from '@/lib/feedbackToast';
import { IllustratedEmptyState } from '@/components/ui/illustrated-empty-state';

interface ProtectedRouteProps {
  children: ReactNode;
  requiredRole?: AppRole | AppRole[];
}

const AccessDenied = ({ to }: { to: string }) => {
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    toast.warning('Acesso restrito. Você não tem permissão para acessar esta área.', { id: 'access-denied' });
  }, [location.pathname]);
  return (
    <div className="min-h-[60vh] flex items-center justify-center p-6">
      <IllustratedEmptyState
        type="custom"
        icon={ShieldOff}
        title="Acesso restrito"
        description="Seu perfil não tem permissão para ver este conteúdo. Se você precisa deste acesso, fale com um administrador da sua empresa."
        action={{ label: "Ir para o dashboard", onClick: () => navigate(to, { replace: true }) }}
        secondaryAction={{ label: "Voltar", onClick: () => navigate(-1) }}
        className="max-w-xl w-full"
      />
    </div>
  );
};

/**
 * J13-09: conta autenticada sem linha em `profiles` ou sem empresa resolvida por
 * `current_tenant_id()`. Nesse estado `get_user_grupo_id()` devolve NULL, logo
 * `tenant_in_my_group(tenant_id)` e falso para todo tenant e TODA tabela com
 * isolamento por empresa devolve 0 linhas sem erro: o app abre inteiro e vazio,
 * como se a base tivesse sido apagada. Barra com a causa escrita na tela.
 */
const SemEmpresaVinculada = () => {
  const { signOut } = useAuth();
  return (
    <div className="min-h-[60vh] flex items-center justify-center p-6">
      <IllustratedEmptyState
        type="custom"
        icon={Building2}
        title="Conta sem empresa vinculada"
        description="Seu login funcionou, mas a conta ainda nao esta vinculada a nenhuma empresa — por isso nao ha nada para mostrar. Nenhum dado foi perdido. Peca a um administrador para vincular seu usuario a uma empresa e entre novamente."
        action={{ label: 'Sair', onClick: () => void signOut() }}
        className="max-w-xl w-full"
      />
    </div>
  );
};

/**
 * J13-09: a LEITURA dos dados da conta falhou (rede, RLS, timeout). Isso NAO e
 * "sem empresa vinculada": tratar os dois como a mesma coisa trancaria o usuario
 * legitimo fora do sistema a cada falha transitoria, e a unica saida oferecida
 * seria Sair. Aqui ele ve a causa e um botao para tentar de novo.
 */
const FalhaAoLerConta = ({ mensagem }: { mensagem: string }) => {
  const { recarregarDadosDaConta } = useAuth();
  return (
    <div className="min-h-[60vh] flex items-center justify-center p-6">
      <IllustratedEmptyState
        type="custom"
        icon={ShieldOff}
        title="Nao foi possivel carregar sua conta"
        description={`${mensagem} Isso nao significa que falta vinculo de empresa nem que algum dado foi perdido: a leitura falhou. Tente de novo.`}
        action={{ label: 'Tentar de novo', onClick: recarregarDadosDaConta }}
        className="max-w-xl w-full"
      />
    </div>
  );
};

export const ProtectedRoute = ({ children, requiredRole }: ProtectedRouteProps) => {
  const { user, loading, hasRole, mfaPendente, profile, tenantId, erroDadosDaConta, carregandoDadosDaConta } = useAuth();
  const location = useLocation();

  // J13-09: `carregandoDadosDaConta` entra junto com `loading` porque a nova
  // tentativa do botao "Tentar de novo" roda com a sessao ja carregada: sem isso,
  // o intervalo entre limpar o erro e a resposta cai em "sem empresa vinculada".
  if (loading || carregandoDadosDaConta) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto mb-4" />
          <p className="text-sm text-muted-foreground">Carregando...</p>
        </div>
      </div>
    );
  }

  // Fix MFA: `mfaPendente` e sessao autenticada so com senha (aal1) de quem tem
  // fator verificado. Vale como "sem sessao" aqui: o app nao renderiza antes do
  // codigo, inclusive se a pagina for recarregada no meio do passo.
  if (!user || mfaPendente) {
    // QA-043: guarda a rota de origem para o login devolver o usuario ao lugar
    // onde ele estava. Vai no state do router, nao em localStorage - morre com
    // a navegacao e nao vaza entre contas na mesma maquina.
    return (
      <Navigate
        to="/auth"
        replace
        state={{ from: location.pathname + location.search }}
      />
    );
  }

  // Conta do portal do fornecedor: nenhuma tela da empresa e' dela (nem o Shell chega a montar).
  if (user.role === 'supplier') {
    return <Navigate to="/portal" replace />;
  }

  // J13-09: a falha de LEITURA vem antes de tudo. `profile`/`tenantId` nulos por
  // erro de rede ou RLS sao indistinguiveis de "sem empresa" olhando so o valor.
  if (erroDadosDaConta) {
    return <FalhaAoLerConta mensagem={erroDadosDaConta} />;
  }

  // J13-09: vinculo de empresa ausente vem antes do papel — sem empresa o papel
  // nao muda nada, e "Acesso restrito" esconderia a causa real.
  if (!profile || !tenantId) {
    return <SemEmpresaVinculada />;
  }

  if (requiredRole && !hasRole(requiredRole)) {
    return <AccessDenied to="/compras" />;
  }

  return <>{children}</>;
};
