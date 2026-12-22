/**
 * CRUD-01: gestao de usuarios e papeis.
 *
 * Regras e acesso a dados da tela /admin/usuarios e do "Meu perfil".
 * O que a RLS do snapshot permite: `user_roles` -> "Admins can manage all roles" (ALL);
 * `profiles` -> "Admins can manage all profiles" (ALL) e "Users can update their own
 * profile" (UPDATE). Ativar/desativar e o ban do GoTrue, que so a edge `admin-usuarios`
 * (service_role) altera, restrito ao grupo do admin (403), sem desativar o ultimo admin
 * ativo (409) e com registro em `audit_logs`.
 *
 * O app le o papel com `.maybeSingle()` (useAuth.tsx), entao o modelo e UM papel por
 * usuario: trocar papel e atualizar a linha existente, nao empilhar linhas.
 */
import type { supabase } from '@/integrations/supabase/client';
import { mensagemDeErroDaEdge } from '@/lib/invokeEdge';

type Cliente = typeof supabase;

/**
 * Valores do enum `app_role` no banco, em ordem de hierarquia. `supplier` existe
 * no front mas NAO no enum. `diretor` e `assistente` entraram pela migration
 * `20261213260000_app_role_diretor_assistente.sql` e sao exigidos pela alcada de
 * solicitacao (`src/features/aprovacoes/alcadaSolicitacao.ts`): sem eles aqui, a
 * regra existe no banco e nao tem a quem atribuir.
 */
export const PAPEIS_ATRIBUIVEIS = ['admin', 'diretor', 'coordinator', 'assistente', 'buyer', 'finance', 'viewer'] as const;
export type PapelAtribuivel = (typeof PAPEIS_ATRIBUIVEIS)[number];

export const ehPapelAtribuivel = (valor: unknown): valor is PapelAtribuivel =>
  typeof valor === 'string' && (PAPEIS_ATRIBUIVEIS as readonly string[]).includes(valor);

export interface PerfilLinha {
  user_id: string;
  full_name: string | null;
  display_name: string | null;
  email: string | null;
  department: string | null;
  phone: string | null;
  created_at: string;
}
export interface PapelLinha {
  id: string;
  user_id: string;
  role: string;
}
export interface StatusLinha {
  user_id: string;
  ativo: boolean;
  ultimo_login: string | null;
}

export interface UsuarioAdmin {
  userId: string;
  nome: string;
  /** Valores crus do perfil, para o formulario de edicao nao sobrescrever com o rotulo de fallback. */
  nomeCompleto: string | null;
  nomeExibicao: string | null;
  email: string | null;
  departamento: string | null;
  telefone: string | null;
  /** Papel unico do usuario; null = sem papel (nao acessa nada alem do basico). */
  papel: PapelAtribuivel | null;
  /** null = a edge de status nao respondeu (o estado real e desconhecido). */
  ativo: boolean | null;
  ultimoLogin: string | null;
  criadoEm: string;
}

/** Junta perfil + papel + estado de ativacao. Ordena por nome. */
export function montarUsuarios(
  perfis: PerfilLinha[],
  papeis: PapelLinha[],
  status: StatusLinha[] | null,
): UsuarioAdmin[] {
  const papelPorUsuario = new Map<string, PapelAtribuivel>();
  for (const p of papeis) {
    // Se houver mais de uma linha (legado), mostra a de maior privilegio: e a que
    // o admin precisa ver antes de decidir.
    const atual = papelPorUsuario.get(p.user_id);
    if (!ehPapelAtribuivel(p.role)) continue;
    if (!atual || PAPEIS_ATRIBUIVEIS.indexOf(p.role) < PAPEIS_ATRIBUIVEIS.indexOf(atual)) {
      papelPorUsuario.set(p.user_id, p.role);
    }
  }
  const statusPorUsuario = new Map((status ?? []).map((s) => [s.user_id, s]));
  return perfis
    .map((p): UsuarioAdmin => {
      const s = statusPorUsuario.get(p.user_id);
      return {
        userId: p.user_id,
        nome: p.full_name?.trim() || p.display_name?.trim() || p.email || 'Sem nome',
        nomeCompleto: p.full_name,
        nomeExibicao: p.display_name,
        email: p.email,
        departamento: p.department,
        telefone: p.phone,
        papel: papelPorUsuario.get(p.user_id) ?? null,
        ativo: status === null ? null : (s?.ativo ?? null),
        ultimoLogin: s?.ultimo_login ?? null,
        criadoEm: p.created_at,
      };
    })
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

/** Filtro de texto (nome, e-mail, departamento) + papel + estado. */
export function filtrarUsuarios(
  usuarios: UsuarioAdmin[],
  filtros: { texto: string; papel: PapelAtribuivel | 'todos' | 'sem_papel'; estado: 'todos' | 'ativos' | 'inativos' },
): UsuarioAdmin[] {
  const texto = filtros.texto.trim().toLowerCase();
  return usuarios.filter((u) => {
    if (texto && !`${u.nome} ${u.email ?? ''} ${u.departamento ?? ''}`.toLowerCase().includes(texto)) return false;
    if (filtros.papel === 'sem_papel' && u.papel !== null) return false;
    if (filtros.papel !== 'todos' && filtros.papel !== 'sem_papel' && u.papel !== filtros.papel) return false;
    if (filtros.estado === 'ativos' && u.ativo !== true) return false;
    if (filtros.estado === 'inativos' && u.ativo !== false) return false;
    return true;
  });
}

/**
 * Impede as duas formas de o admin se trancar fora: mexer no proprio papel e tirar
 * o papel de admin do ultimo administrador. Devolve a mensagem de recusa ou null.
 */
export function validarAlteracaoDePapel(args: {
  atorId: string;
  alvoId: string;
  papelAtual: PapelAtribuivel | null;
  novoPapel: PapelAtribuivel | null;
  totalAdmins: number;
}): string | null {
  const { atorId, alvoId, papelAtual, novoPapel, totalAdmins } = args;
  if (papelAtual === novoPapel) return 'O usuário já está com esse papel.';
  if (atorId === alvoId) return 'Você não pode alterar o seu próprio papel.';
  if (papelAtual === 'admin' && novoPapel !== 'admin' && totalAdmins <= 1) {
    return 'Este é o último administrador: promova outro antes de tirar o papel dele.';
  }
  return null;
}

export interface PlanoDePapel {
  inserir: PapelAtribuivel | null;
  atualizar: { id: string; role: PapelAtribuivel } | null;
  remover: string[];
}

/**
 * Traduz "usuario deve ficar com o papel X" em operacoes minimas sobre as linhas
 * existentes: reaproveita a linha que ja tem X, senao atualiza a primeira, senao
 * insere; qualquer outra linha sobrando (legado) e removida. `null` remove tudo.
 */
export function planejarTrocaDePapel(existentes: PapelLinha[], novo: PapelAtribuivel | null): PlanoDePapel {
  if (novo === null) return { inserir: null, atualizar: null, remover: existentes.map((e) => e.id) };
  if (existentes.length === 0) return { inserir: novo, atualizar: null, remover: [] };
  const igual = existentes.find((e) => e.role === novo);
  if (igual) return { inserir: null, atualizar: null, remover: existentes.filter((e) => e.id !== igual.id).map((e) => e.id) };
  const [primeira, ...resto] = existentes;
  return { inserir: null, atualizar: { id: primeira.id, role: novo }, remover: resto.map((e) => e.id) };
}

export async function carregarPerfisEPapeis(client: Cliente): Promise<{ perfis: PerfilLinha[]; papeis: PapelLinha[] }> {
  const [perfis, papeis] = await Promise.all([
    client
      .from('profiles')
      .select('user_id, full_name, display_name, email, department, phone, created_at')
      .order('created_at', { ascending: false })
      .limit(1000),
    client.from('user_roles').select('id, user_id, role').limit(2000),
  ]);
  if (perfis.error) throw new Error(`Não foi possível ler os perfis: ${perfis.error.message}`);
  if (papeis.error) throw new Error(`Não foi possível ler os papéis: ${papeis.error.message}`);
  return { perfis: (perfis.data ?? []) as PerfilLinha[], papeis: (papeis.data ?? []) as PapelLinha[] };
}

/** Estado de ativacao vem da edge (ban do GoTrue). Falha aqui nao derruba a lista. */
export async function carregarStatus(client: Cliente): Promise<StatusLinha[]> {
  const { data, error } = await client.functions.invoke('admin-usuarios', { body: { acao: 'status' } });
  if (error) throw new Error(await mensagemDeErroDaEdge(error, 'Não foi possível ler o estado dos usuários.'));
  return ((data as { usuarios?: StatusLinha[] } | null)?.usuarios ?? []) as StatusLinha[];
}

export async function definirAtivo(client: Cliente, userId: string, ativo: boolean): Promise<void> {
  const { error } = await client.functions.invoke('admin-usuarios', {
    body: { acao: 'definir_ativo', user_id: userId, ativo },
  });
  if (error) throw new Error(await mensagemDeErroDaEdge(error, 'Não foi possível alterar o estado do usuário.'));
}

/** Aplica o papel (ou remove, com `null`). A RLS barra nao-admin: 0 linhas afetadas vira erro. */
export async function aplicarPapel(client: Cliente, userId: string, novo: PapelAtribuivel | null): Promise<void> {
  const atuais = await client.from('user_roles').select('id, user_id, role').eq('user_id', userId);
  if (atuais.error) throw new Error(`Não foi possível ler o papel atual: ${atuais.error.message}`);
  const plano = planejarTrocaDePapel((atuais.data ?? []) as PapelLinha[], novo);

  if (plano.atualizar) {
    const r = await client.from('user_roles').update({ role: plano.atualizar.role }).eq('id', plano.atualizar.id).select('id');
    if (r.error) throw new Error(`Não foi possível trocar o papel: ${r.error.message}`);
    if (!r.data?.length) throw new Error('Sem permissão para alterar papéis.');
  }
  if (plano.inserir) {
    const r = await client.from('user_roles').insert({ user_id: userId, role: plano.inserir }).select('id');
    if (r.error) throw new Error(`Não foi possível atribuir o papel: ${r.error.message}`);
  }
  if (plano.remover.length) {
    const r = await client.from('user_roles').delete().in('id', plano.remover).select('id');
    if (r.error) throw new Error(`Não foi possível remover o papel: ${r.error.message}`);
    if (!r.data?.length) throw new Error('Sem permissão para remover papéis.');
  }
}

export interface PerfilForm {
  full_name: string;
  display_name: string;
  department: string;
  phone: string;
}
export type PerfilValores = { [K in keyof PerfilForm]: string | null };

/** Telefone: aceita qualquer formato com 10 a 15 digitos (o banco normaliza para E.164). */
export function validarPerfil(form: PerfilForm): { valores: PerfilValores; erros: Partial<Record<keyof PerfilForm, string>> } {
  const limpo = (v: string) => v.trim() || null;
  const valores: PerfilValores = {
    full_name: limpo(form.full_name),
    display_name: limpo(form.display_name),
    department: limpo(form.department),
    phone: limpo(form.phone),
  };
  const erros: Partial<Record<keyof PerfilForm, string>> = {};
  if (!valores.full_name) erros.full_name = 'Informe o nome completo.';
  if (valores.phone) {
    const digitos = valores.phone.replace(/\D/g, '').length;
    if (digitos < 10 || digitos > 15) erros.phone = 'Telefone deve ter de 10 a 15 dígitos (com DDD).';
  }
  return { valores, erros };
}

/** UPDATE em profiles (admin: qualquer um; usuario: o proprio). 0 linhas = RLS barrou. */
export async function salvarPerfil(client: Cliente, userId: string, valores: PerfilValores): Promise<void> {
  const r = await client.from('profiles').update(valores).eq('user_id', userId).select('id');
  if (r.error) throw new Error(`Não foi possível salvar o perfil: ${r.error.message}`);
  if (!r.data?.length) throw new Error('Sem permissão para alterar este perfil.');
}
