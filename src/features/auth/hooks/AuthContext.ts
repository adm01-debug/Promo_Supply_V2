import { createContext } from 'react';
import type { User, Session } from '@supabase/supabase-js';
import type { AppRole } from '../types/authRoles';
import type { UserProfile, Tenant, Empresa } from '../schemas/auth.schemas';

export interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: UserProfile | null;
  role: AppRole | null;
  /** ID do grupo empresarial (organization). */
  organizationId: string | null;
  /** Alias semântico de organizationId — o grupo do usuário. */
  grupoId: string | null;
  /** ID da empresa atualmente selecionada (null = "Todas as empresas"). */
  tenantId: string | null;
  selectedEmpresaId: string | null;
  availableTenants: Tenant[];
  /** Alias semântico — todas as empresas do grupo às quais o usuário tem acesso. */
  availableEmpresas: Empresa[];
  loading: boolean;
  /**
   * Sessao autenticada so com senha (aal1) enquanto o usuario tem fator TOTP
   * verificado: o login ainda nao terminou e o app nao deve renderizar.
   */
  mfaPendente: boolean;
  /**
   * J13-09: mensagem quando a LEITURA dos dados da conta falhou (rede, RLS,
   * timeout). Diferente de `profile`/`tenantId` nulos com leitura bem-sucedida,
   * que significa conta realmente sem empresa vinculada. Sem essa separacao, uma
   * falha transitoria seria indistinguivel de "sem empresa" e trancaria o
   * usuario legitimo fora do sistema.
   */
  erroDadosDaConta: string | null;
  /** Leitura dos dados da conta em voo (inclusive a nova tentativa). */
  carregandoDadosDaConta: boolean;
  /** Tenta ler de novo os dados da conta depois de uma falha de leitura. */
  recarregarDadosDaConta: () => void;
  signIn: (
    email: string,
    password: string
  ) => Promise<{ error: Error | null; mfaPendente: boolean }>;
  /** @deprecated Autocadastro desabilitado — contas são criadas pelo administrador. */
  signUp: (email: string, password: string, fullName: string) => Promise<{ error: Error | null }>;
  /** origem vira metadata do evento de segurança (ui, idle-timeout, ...). */
  signOut: (origem?: string) => Promise<void>;
  /** Rele o AAL da sessao atual (usado apos verificar o codigo do segundo fator). */
  revalidarMfa: () => Promise<void>;
  /** Troca a empresa em foco (null = visão consolidada de todas). */
  setSelectedEmpresa: (empresaId: string | null) => void;
  hasRole: (requiredRole: AppRole | AppRole[]) => boolean;
  isAdmin: boolean;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);
