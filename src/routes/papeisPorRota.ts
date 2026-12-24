import type { AppRole } from "@/features/auth/types/authRoles";

/**
 * Papéis exigidos por rota, derivados das policies de RLS de `SELECT` vigentes.
 *
 * QA-016/017: estas constantes viviam dentro de `AppRoutes.tsx` e o menu lateral
 * (`AppSidebar.tsx`) repetia a decisão à mão. O resultado foi deriva: as rotas
 * `/aprovacoes` e `/auditoria` eram protegidas, mas o menu mostrava as duas para
 * todo mundo — um comprador clicava e batia na tela de acesso negado. Ficando num
 * módulo único, rota e menu leem a MESMA lista, e o teste
 * `src/features/layout/__tests__/menuPapeisCasamComRotas.test.ts` reprova se uma
 * das duas pontas mudar sozinha.
 *
 * Rota sem entrada aqui continua acessível a qualquer sessão autenticada.
 */
export const ROLES_ORDEM: AppRole[] = ["admin", "coordinator", "buyer", "finance"];
export const ROLES_FINANCEIRO: AppRole[] = ["admin", "coordinator", "finance", "buyer"];
export const ROLES_CONTRATO: AppRole[] = ["admin", "coordinator", "finance", "buyer"];
export const ROLES_APROVACAO: AppRole[] = ["admin", "coordinator", "finance", "diretor", "assistente"];
export const ROLES_ORCAMENTO: AppRole[] = ["admin", "coordinator", "finance"];
export const ROLES_ADMIN: AppRole[] = ["admin"];
export const ROLES_LICITACAO: AppRole[] = ["admin", "coordinator"];
/**
 * O portal e a tela DO fornecedor: ele ve os proprios pedidos, cotacoes e
 * contratos. O admin entra para dar suporte. Comprador nao entra.
 *
 * Nao entra em PAPEIS_POR_HREF: a rota declara os papeis em lista literal
 * (`requiredRole={['supplier', 'admin']}`), que e o unico formato que o
 * inventario de rotas (scripts/inventario/gerar-rotas.mjs:188) consegue ler.
 * O item do menu usa esta constante e o teste
 * menuPapeisCasamComRotas.test.ts exige que ela case com a lista da rota.
 */
export const ROLES_PORTAL_FORNECEDOR: AppRole[] = ["admin", "supplier"];

/**
 * Mapa `href` → papéis, para o menu. Só precisa listar o que o menu mostra; a
 * fonte da verdade do bloqueio continua sendo o `ProtectedRoute` da rota.
 */
export const PAPEIS_POR_HREF: Readonly<Record<string, AppRole[]>> = {
  "/acompanhamento": ROLES_ORDEM,
  "/aprovacoes": ROLES_APROVACAO,
  "/auditoria": ROLES_ADMIN,
  "/buyer-performance": ROLES_ORDEM,
  "/catalogo-spot": ROLES_ORDEM,
  "/catalogo-xbz": ROLES_ORDEM,
  "/compliance": ROLES_ORDEM,
  "/contratos": ROLES_CONTRATO,
  "/cotacao": ROLES_ORDEM,
  "/dashboard-executivo": ROLES_ORDEM,
  "/devolucoes": ROLES_ORDEM,
  "/documentos-fiscais": ROLES_ORDEM,
  "/fornecedores": ROLES_ORDEM,
  "/historico-compras": ROLES_ORDEM,
  "/licitacoes": ROLES_LICITACAO,
  "/negociacao-ia": ROLES_ORDEM,
  "/orcamentos": ROLES_ORCAMENTO,
  "/pagamentos": ROLES_FINANCEIRO,
  "/pedidos": ROLES_ORDEM,
  "/qualificacao-fornecedores": ROLES_ORDEM,
  "/recebimento": ROLES_ORDEM,
  "/recompra-inteligente": ROLES_ORDEM,
  "/relatorios": ROLES_ORDEM,
  "/relatorios/negociacoes": ROLES_ORDEM,
  "/sourcing": ROLES_ORDEM,
  "/supplier-performance": ROLES_ORDEM,
  "/tarefas": ROLES_ORDEM,
};
