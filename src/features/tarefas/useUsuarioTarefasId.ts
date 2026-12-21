import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/features/auth";
import { supabase } from "@/integrations/supabase/client";
import type { ClienteSupabase } from "@/vendor/promo-tarefas";

interface LinhaAcessoUsuario {
  colaborador_id?: string | null;
  valido_ate?: string | null;
}

/**
 * Identidade do modulo promo-tarefas: `tarefas.responsavel_id` e
 * `tarefas.criado_por_id` guardam o `colaborador_id` de `acesso_usuario`.
 * O login do Supply so conhece o id do `auth.users`; esta consulta le a linha
 * do proprio usuario (RLS `acesso_usuario_ler_proprio` e GRANT de SELECT) e
 * devolve o vinculo ativo, ou '' quando nao ha vinculo (a tela fica sem dados
 * ate o DP popular `acesso_usuario`).
 */
export function useUsuarioTarefasId(): string {
  const { user } = useAuth();
  const authUserId = user?.id ?? "";

  const { data } = useQuery({
    queryKey: ["tarefas", "colaborador-id", authUserId] as const,
    enabled: !!authUserId,
    staleTime: 5 * 60 * 1000,
    queryFn: async (): Promise<string> => {
      const cliente = supabase as unknown as ClienteSupabase;
      const { data: linha, error } = await cliente
        .from("acesso_usuario")
        .select("colaborador_id, valido_ate")
        .eq("auth_user_id", authUserId)
        .eq("ativo", true)
        .maybeSingle();
      if (error) {
        console.error("[tarefas] falha ao resolver colaborador_id em acesso_usuario:", error);
        return "";
      }
      const acesso = linha as LinhaAcessoUsuario | null;
      if (!acesso?.colaborador_id) return "";
      if (acesso.valido_ate && new Date(acesso.valido_ate).getTime() <= Date.now()) return "";
      return acesso.colaborador_id;
    },
  });

  return data ?? "";
}
