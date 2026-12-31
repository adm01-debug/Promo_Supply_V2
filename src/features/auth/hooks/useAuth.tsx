import { useEffect, useState, useRef, useCallback, ReactNode, useMemo } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { queryClient } from '@/lib/query-client';
import { logger, hashIdentifier } from '@/lib/logger';
import { toast } from 'sonner';
import type { AppRole } from '../types/authRoles';
import { UserProfileSchema, type UserProfile, type Tenant } from '../schemas/auth.schemas';
import { AuthContext } from './AuthContext';
import { getStorageTenantId } from '@/lib/storageFiles';
import { sessaoExigeSegundoFator } from '@/lib/mfaSessao';
import { registrarEventoSeguranca } from '@/lib/eventosSeguranca';
import { limparCachesPrivados } from '../limparCachesPrivados';

/** Id da linha em `active_sessions` que representa este navegador (lido pelo painel de Seguranca). */
export const ACTIVE_SESSION_STORAGE_KEY = 'promo-supply:active-session-id';

/**
 * QA 038: `active_sessions.session_token` e UNIQUE e o trigger `sanitize_session_token`
 * corta qualquer valor em 8 caracteres + "...redacted". Um JWT colidiria no UNIQUE,
 * porque todo access token do Supabase comeca com "eyJhbGci"; por isso gravamos um id
 * curto e aleatorio por navegador.
 */
const newSessionToken = (): string => {
  const raw =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '')
      : Math.random().toString(16).slice(2).padEnd(12, '0');
  return raw.slice(0, 12);
};

/**
 * QA 038: registra a sessao do navegador em `active_sessions` para o painel "Sessoes
 * Ativas". Cria a linha no primeiro login e atualiza nos seguintes (id guardado em
 * localStorage). Falha de RLS/rede nunca bloqueia o login.
 */
export async function registerActiveSession(userId: string, session: Session): Promise<void> {
  // `active_sessions` e' tabela interna: a conta do portal do fornecedor nao grava nela.
  if (session.user?.role === 'supplier') return;
  try {
    const tenantId = await getStorageTenantId(userId, null);
    if (!tenantId) return;
    const nowIso = new Date().toISOString();
    const expiresIso = new Date(
      (session.expires_at ?? Math.floor(Date.now() / 1000) + 3600) * 1000
    ).toISOString();
    const userAgent = typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 500) : null;
    const payload = {
      last_activity: nowIso,
      expires_at: expiresIso,
      tenant_id: tenantId,
      user_agent: userAgent,
    };

    const storedId = window.localStorage.getItem(ACTIVE_SESSION_STORAGE_KEY);
    if (storedId) {
      const { data, error } = await supabase
        .from('active_sessions')
        .update(payload)
        .eq('id', storedId)
        .eq('user_id', userId)
        .select('id');
      if (!error && data && data.length > 0) return;
    }

    // Sem isso o painel acumula linha expirada de todo login antigo.
    await supabase.from('active_sessions').delete().eq('user_id', userId).lt('expires_at', nowIso);

    const { data, error } = await supabase
      .from('active_sessions')
      .insert({
        ...payload,
        user_id: userId,
        session_token: newSessionToken(),
        device_info: {
          language: typeof navigator !== 'undefined' ? navigator.language : null,
          platform: typeof navigator !== 'undefined' ? navigator.platform : null,
        },
      })
      .select('id')
      .single();
    if (error) throw error;
    if (data?.id) window.localStorage.setItem(ACTIVE_SESSION_STORAGE_KEY, data.id);
  } catch (error) {
    logger.warn('Falha ao registrar sessao ativa', {
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

/** Remove a linha desta sessao ao sair; apagar a linha e o que o painel sabe fazer de verdade. */
export async function unregisterActiveSession(): Promise<void> {
  try {
    const storedId = window.localStorage.getItem(ACTIVE_SESSION_STORAGE_KEY);
    if (!storedId) return;
    await supabase.from('active_sessions').delete().eq('id', storedId);
  } catch (error) {
    logger.warn('Falha ao remover sessao ativa', {
      error: error instanceof Error ? error.message : String(error),
    });
  } finally {
    window.localStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY);
  }
}

// 'supplier' e papel de portal (o fornecedor so enxerga os proprios dados): o
// atalho de superusuario do admin nao pode atravessar essa fronteira.
const pedePapelDeFornecedor = (requiredRole: AppRole | AppRole[]): boolean =>
  (Array.isArray(requiredRole) ? requiredRole : [requiredRole]).includes('supplier');

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [role, setRole] = useState<AppRole | null>(null);
  const [organizationId, setOrganizationId] = useState<string | null>(null);
  const [tenantId, setTenantId] = useState<string | null>(null);
  // J13-09: a leitura dos dados da conta falhando (rede, RLS, timeout) zerava
  // `profile`/`tenantId` com um logger.error e nada mais -- indistinguivel de
  // conta sem empresa vinculada. A tela que barra por falta de vinculo precisa
  // dessa diferenca, senao uma falha transitoria tranca o usuario legitimo.
  const [erroDadosDaConta, setErroDadosDaConta] = useState<string | null>(null);
  // J13-09: a leitura dos dados da conta esta em voo. Sem isso, o botao "Tentar
  // de novo" limpava o erro e, no intervalo ate a resposta, `profile`/`tenantId`
  // seguiam nulos: a ProtectedRoute mostrava "sem empresa vinculada" -- exatamente
  // a tela falsa que esta correcao existe para evitar.
  const [carregandoDadosDaConta, setCarregandoDadosDaConta] = useState(false);
  const [availableTenants, setAvailableTenants] = useState<Tenant[]>([]);
  const [selectedEmpresaId, setSelectedEmpresaIdState] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return window.localStorage.getItem('selectedEmpresaId');
  });
  const [loading, setLoading] = useState(true);
  // Fix MFA: sessao de senha (aal1) de quem tem fator TOTP verificado fica
  // retida aqui ate o codigo ser confirmado; o app nao renderiza nesse estado.
  const [mfaPendente, setMfaPendente] = useState(false);
  const fetchedUserIdRef = useRef<string | null>(null);
  const isFetchingRef = useRef(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // CRIT-C1/C8: monotonic generation invalidates in-flight fetches when
  // signOut / SIGNED_OUT / user-switch occurs, preventing stale data from a
  // previous user leaking into the newly-cleared state.
  const fetchGenerationRef = useRef(0);
  // QA-043: distingue logout pedido pelo usuario de sessao expirada, para
  // nao avisar 'sessao expirou' em quem clicou em Sair.
  const logoutVoluntarioRef = useRef(false);

  const setSelectedEmpresa = useCallback((empresaId: string | null) => {
    setSelectedEmpresaIdState(empresaId);
    if (typeof window !== 'undefined') {
      if (empresaId) window.localStorage.setItem('selectedEmpresaId', empresaId);
      else window.localStorage.removeItem('selectedEmpresaId');
    }
    // Queries com queryKeyPart já usam cache-key diferente por empresa;
    // invalidação blanket removida para não causar refetch desnecessário.
  }, []);

  const fetchUserData = useCallback(async (userId: string, papelDaConta?: string) => {
    // Conta do portal do fornecedor (papel `supplier` no JWT): nao tem privilegio em tabela
    // nenhuma, entao nao ha perfil nem empresa para ler. A geracao avanca para descartar uma
    // leitura em voo de quem estava logado antes nesta aba.
    if (papelDaConta === 'supplier') {
      fetchGenerationRef.current += 1;
      fetchedUserIdRef.current = userId;
      setRole('supplier');
      setProfile(null);
      setOrganizationId(null);
      setTenantId(null);
      logger.setTenantId(null);
      setAvailableTenants([]);
      setErroDadosDaConta(null);
      return;
    }
    // Deduplicate: skip if already fetched for this user or currently fetching
    if (fetchedUserIdRef.current === userId || isFetchingRef.current) return;
    isFetchingRef.current = true;
    setCarregandoDadosDaConta(true);
    // CRIT-C1/C8: snapshot generation at start; any signOut / user-switch
    // increments fetchGenerationRef and we discard the result silently.
    const gen = fetchGenerationRef.current;
    logger.debug('Fetching auth user data', { userId, gen });

    try {
      const [profileRes, roleRes, tenantIdRes, availableTenantsRes] = await Promise.all([
        supabase.from('profiles').select('*').eq('user_id', userId).maybeSingle(),
        supabase.from('user_roles').select('role').eq('user_id', userId).maybeSingle(),
        supabase.rpc('current_tenant_id'),
        supabase.from('user_tenants').select('tenant:tenants(id, name, slug, cnpj, razao_social, nome_fantasia, uf, regime_tributario, cor_identificacao, empresa_codigo, organization_id)').eq('user_id', userId),
      ]);

      // Discard obsolete result — user changed / signed out mid-flight.
      if (gen !== fetchGenerationRef.current) {
        logger.debug('Discarding stale auth fetch result', { userId, gen, current: fetchGenerationRef.current });
        return;
      }

      // J13-09: o erro de leitura vira estado, para a UI poder dizer "nao deu para
      // ler" em vez de "sem empresa".
      //
      // Só as duas leituras que DEFINEM o vinculo entram aqui: `profiles` e
      // `current_tenant_id()`. Erro em `user_roles` ou em `user_tenants` continua
      // degradando como sempre degradou (papel nulo barra apenas as rotas com
      // papel exigido; lista de empresas vazia some do seletor do topo). Jogar as
      // quatro no mesmo estado trancava o usuario fora de TODAS as rotas por uma
      // falha que nao tem nada a ver com empresa.
      const falhas = [
        profileRes.error && 'perfil',
        tenantIdRes.error && 'empresa',
      ].filter(Boolean) as string[];

      if (profileRes.error) {
        logger.error('Error fetching profile', { error: profileRes.error, userId });
      }
      if (roleRes.error) {
        logger.error('Error fetching role', { error: roleRes.error, userId });
      }
      if (tenantIdRes.error) {
        logger.error('Error fetching current tenant', { error: tenantIdRes.error, userId });
      }
      if (availableTenantsRes.error) {
        logger.error('Error fetching available tenants', { error: availableTenantsRes.error, userId });
      }

      if (profileRes.data) {
        const validatedProfile = UserProfileSchema.safeParse(profileRes.data);
        if (validatedProfile.success) {
          setProfile(validatedProfile.data);
        } else {
          logger.error('Profile validation failed', { error: validatedProfile.error, data: profileRes.data });
          setProfile(profileRes.data as UserProfile);
        }
      } else {
        setProfile(null);
      }
      setRole(roleRes.data?.role ? (roleRes.data.role as AppRole) : null);
      setOrganizationId(profileRes.data?.current_organization_id || tenantIdRes.data || null);
      setTenantId(tenantIdRes.data || null);
      logger.setTenantId(tenantIdRes.data || null);

      if (availableTenantsRes.data) {
        const tenants = availableTenantsRes.data
          .map((ut: { tenant: Tenant | null }) => ut.tenant)
          .filter(Boolean) as Tenant[];
        setAvailableTenants(tenants);
      }

      if (falhas.length > 0) {
        setErroDadosDaConta(
          'Nao foi possivel carregar os dados da sua conta (' + falhas.join(', ') + ').',
        );
      } else {
        setErroDadosDaConta(null);
        // Marca como lido quando as duas leituras do vinculo responderam. Com
        // falha nelas, NAO marcar aqui e o que permite uma nova tentativa (a
        // deduplicacao no topo da funcao desiste quando o id ja consta). Falha em
        // papel ou em empresas disponiveis nao impede marcar: elas degradam, e
        // segurar a marca por causa delas faria o app reler os dados da conta a
        // cada render.
        fetchedUserIdRef.current = userId;
      }
      logger.info('Auth user data loaded', { userId, role: roleRes.data?.role, tenantId: tenantIdRes.data, falhas: falhas.length });
    } catch (error) {
      logger.error('Error fetching user data', { error, userId });
      setErroDadosDaConta('Nao foi possivel carregar os dados da sua conta.');
    } finally {
      isFetchingRef.current = false;
      setCarregandoDadosDaConta(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    // Check existing session first
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!mounted) return;
      setSession(session);
      setUser(session?.user ?? null);

      if (session?.user) {
        // Fix MFA: recarregar a pagina no meio do passo do codigo devolve uma
        // sessao aal1 valida; sem reavaliar o AAL aqui o app abriria sozinho.
        const pendente = await sessaoExigeSegundoFator();
        if (mounted) setMfaPendente(pendente);
        await fetchUserData(session.user.id, session.user.role);
      }

      if (mounted) {
        // Delay setting loading to false slightly to prevent flicker
        timeoutRef.current = setTimeout(() => {
          if (mounted) setLoading(false);
        }, 100);
      }
    }).catch((error: unknown) => {
      logger.error('Error getting initial session', { error });
      if (mounted) setLoading(false);
    });

    // Fix #2: Synchronous callback — defer async work via setTimeout to avoid
    // deadlocks in Supabase's internal state machine (token refresh / tab switch).
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (!mounted) return;

        // Optimistic, synchronous session/user update
        setSession(session);
        setUser(session?.user ?? null);

        if (session?.user) {
          // Fix MFA: a sessao subiu para aal2, o passo do codigo acabou.
          if (event === 'MFA_CHALLENGE_VERIFIED') setMfaPendente(false);
          if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
            if (event === 'SIGNED_IN') setLoading(true);
            if (event === 'SIGNED_IN') void registerActiveSession(session.user.id, session);
            setTimeout(() => {
              if (!mounted) return;
              // Fix MFA: cobre tambem o login que nao passa por `signIn` (OAuth),
              // onde o SIGNED_IN e o unico aviso que chega. O `loading` so cai
              // depois do AAL: do contrario o app chegaria a montar com a sessao
              // aal1 na janela entre carregar o perfil e saber do fator.
              const tarefas: Promise<unknown>[] = [fetchUserData(session.user.id, session.user.role)];
              if (event === 'SIGNED_IN') {
                tarefas.push(
                  sessaoExigeSegundoFator().then((pendente) => {
                    if (mounted) setMfaPendente(pendente);
                  })
                );
              }
              Promise.all(tarefas).finally(() => {
                if (mounted) setLoading(false);
              });
            }, 0);
          }
        } else {
          // CRIT-C1/C8: invalidate any fetch in flight before clearing state
          fetchGenerationRef.current += 1;
          setProfile(null);
          setRole(null);
          setOrganizationId(null);
          setTenantId(null);
          logger.setTenantId(null);
          setAvailableTenants([]);
          setMfaPendente(false);
          fetchedUserIdRef.current = null;
          if (event === 'SIGNED_OUT') {
            queryClient.clear();
            setLoading(false);
            if (!logoutVoluntarioRef.current) {
              // Etapa 019: sessao expirada/revogada tambem precisa apagar os
              // arquivos privados de `supabase-storage-cache`. O `signOut`
              // voluntario ja limpava; esta saida nao.
              void limparCachesPrivados();
              toast.warning('Sua sessao expirou. Entre novamente para continuar.', { id: 'sessao-expirada' });
            }
            logoutVoluntarioRef.current = false;
          }
        }
      }
    );

    // Fix #5: Cross-tab logout sync — when Supabase clears its token in another
    // tab, mirror the cleanup here so in-memory state doesn't keep stale data.
    const handleStorageLogout = (e: StorageEvent) => {
      if (!mounted) return;
      if (e.key && e.key.startsWith('sb-') && e.key.endsWith('-auth-token') && e.newValue === null) {
        queryClient.clear();
        setUser(null);
        setSession(null);
        setProfile(null);
        setRole(null);
        setOrganizationId(null);
        setTenantId(null);
        setAvailableTenants([]);
        setMfaPendente(false);
        fetchedUserIdRef.current = null;
        // Etapa 019: o logout veio de outra aba, entao `signOut` nao rodou aqui.
        void limparCachesPrivados();
        toast.warning('Sua sessao foi encerrada em outra aba.', { id: 'sessao-expirada' });
      }
    };
    window.addEventListener('storage', handleStorageLogout);

    return () => {
      mounted = false;
      subscription.unsubscribe();
      window.removeEventListener('storage', handleStorageLogout);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [fetchUserData]);

  const signIn = useCallback(async (email: string, password: string) => {
    const normalizedEmail = email.trim().toLowerCase();

    const { error } = await supabase.auth.signInWithPassword({
      email: normalizedEmail,
      password,
    });
    if (error) {
      logger.warn('Sign in failed', { emailHash: hashIdentifier(normalizedEmail), error: error.message });
      return { error: error as Error, mfaPendente: false };
    }
    logger.info('Sign in successful', { emailHash: hashIdentifier(normalizedEmail) });

    // Fix MFA: senha certa entrega uma sessao aal1. Quem tem fator verificado
    // so entra depois do codigo — antes disso o login nao esta concluido.
    const pendente = await sessaoExigeSegundoFator();
    setMfaPendente(pendente);
    if (pendente) {
      logger.info('Login aguardando segundo fator', { emailHash: hashIdentifier(normalizedEmail) });
    }
    return { error: null, mfaPendente: pendente };
  }, []);

  /** Rele o AAL depois de o usuario confirmar o codigo do app autenticador. */
  const revalidarMfa = useCallback(async () => {
    setMfaPendente(await sessaoExigeSegundoFator());
  }, []);

  // Autocadastro desabilitado — contas são criadas pelo administrador.
  const signUp = useCallback(async (_email: string, _password: string, _fullName: string) => {
    return { error: new Error('Autocadastro desabilitado. Solicite acesso ao administrador.') };
  }, []);

  // Limpa caches do service worker para evitar vazamento de dados entre usuarios/tenants.
  // Implementacao em ../limparCachesPrivados (modulo proprio: o mesmo codigo e
  // usado pelas saidas involuntarias, dentro do useEffect acima).
  const clearSwCaches = useCallback(() => limparCachesPrivados().then(() => undefined), []);
  const signOut = useCallback(async (origem = 'ui') => {
    logoutVoluntarioRef.current = true;
    const userId = user?.id;
    logger.info('Signing out', { userId });
    // secao-03:3.11: precisa ser ANTES do auth.signOut() — depois dele nao ha JWT
    // e a edge responderia 401. Mesma razao de unregisterActiveSession abaixo.
    await registrarEventoSeguranca('logout', origem);
    // CRIT-C1/C8: invalidate any in-flight fetchUserData BEFORE clearing state
    // so a late-arriving Promise cannot restore the outgoing user's profile/role.
    fetchGenerationRef.current += 1;
    fetchedUserIdRef.current = null;
    // Antes do signOut: depois dele nao ha JWT e a policy de DELETE nao vale mais.
    await unregisterActiveSession();
    await clearSwCaches();
    await supabase.auth.signOut();
    queryClient.clear();
    setUser(null);
    setSession(null);
    setProfile(null);
    setRole(null);
    setOrganizationId(null);
    setTenantId(null);
    setAvailableTenants([]);
    setErroDadosDaConta(null);
    // Fix MFA: desistir do passo do codigo cai aqui; a sessao aal1 nao fica meio-aberta.
    setMfaPendente(false);
  }, [user?.id, clearSwCaches]);

  const hasRole = useCallback((requiredRole: AppRole | AppRole[]): boolean => {
    if (!role) return false;

    // Admin entra em tudo que a rota pede; o atalho so vale quando o papeis
    // exigidos sao papeis do sistema. Rota que pede 'supplier' (portal) precisa
    // barrar quem nao e fornecedor, mesmo admin.
    if (role === 'admin' && !pedePapelDeFornecedor(requiredRole)) return true;
    
    if (Array.isArray(requiredRole)) {
      return requiredRole.includes(role);
    }
    
    return role === requiredRole;
  }, [role]);

  // J13-09: nova tentativa de leitura dos dados da conta. Limpa a deduplicacao
  // antes, senao `fetchUserData` desiste no primeiro `if`.
  const recarregarDadosDaConta = useCallback(() => {
    const userId = user?.id;
    if (!userId) return;
    fetchedUserIdRef.current = null;
    // Ordem importa: marcar a leitura em voo ANTES de limpar o erro, senao o
    // intervalo entre os dois estados renderiza "sem empresa vinculada".
    setCarregandoDadosDaConta(true);
    setErroDadosDaConta(null);
    void fetchUserData(userId, user?.role);
  }, [user?.id, user?.role, fetchUserData]);

  const isAdmin = useMemo(() => role === 'admin', [role]);

  const ctxValue = useMemo(
    () => ({
      user,
      session,
      profile,
      role,
      organizationId,
      grupoId: organizationId,
      tenantId,
      selectedEmpresaId,
      availableTenants,
      availableEmpresas: availableTenants,
      loading,
      mfaPendente,
      erroDadosDaConta,
      carregandoDadosDaConta,
      recarregarDadosDaConta,
      signIn,
      signUp,
      signOut,
      revalidarMfa,
      setSelectedEmpresa,
      hasRole,
      isAdmin,
    }),
    [
      user,
      session,
      profile,
      role,
      organizationId,
      tenantId,
      selectedEmpresaId,
      availableTenants,
      loading,
      mfaPendente,
      erroDadosDaConta,
      carregandoDadosDaConta,
      recarregarDadosDaConta,
      signIn,
      signUp,
      signOut,
      revalidarMfa,
      setSelectedEmpresa,
      hasRole,
      isAdmin,
    ]
  );

  return <AuthContext.Provider value={ctxValue}>{children}</AuthContext.Provider>;
};
