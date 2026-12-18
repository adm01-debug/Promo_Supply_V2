/**
 * `diretor` e `assistente` entraram no enum `app_role` pela migration
 * `20261213260000_app_role_diretor_assistente.sql` e sao os papeis da alcada de
 * solicitacao revisada pelo dono em 13/12/2026 (`src/features/aprovacoes/alcadaSolicitacao.ts`).
 * `supplier` e o contrario: existe no front e NAO esta no enum do banco.
 */
export type AppRole = 'admin' | 'diretor' | 'coordinator' | 'assistente' | 'buyer' | 'finance' | 'viewer' | 'supplier';

// Role labels in Portuguese
export const roleLabels: Record<AppRole, string> = {
  admin: 'Administrador',
  diretor: 'Diretor',
  coordinator: 'Coordenador',
  assistente: 'Assistente',
  buyer: 'Comprador',
  finance: 'Financeiro',
  viewer: 'Visualizador',
  supplier: 'Fornecedor',
};

// Role colors
export const roleColors: Record<AppRole, string> = {
  admin: 'bg-destructive/10 text-destructive border-destructive/20',
  diretor: 'bg-amber-500/10 text-amber-600 border-amber-500/20',
  coordinator: 'bg-purple-500/10 text-purple-600 border-purple-500/20',
  assistente: 'bg-sky-500/10 text-sky-600 border-sky-500/20',
  buyer: 'bg-primary/10 text-primary border-primary/20',
  finance: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20',
  viewer: 'bg-muted text-muted-foreground border-border',
  supplier: 'bg-orange-500/10 text-orange-600 border-orange-500/20',
};
