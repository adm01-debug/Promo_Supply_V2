import { supabase } from "@/integrations/supabase/client";
import {
  criarFonteDeRegras,
  criarFonteTarefas,
  registrarAdaptadorTarefas,
  type ClienteSupabase,
} from "@/vendor/promo-tarefas";
import { criarFonteDeAvisos } from "@/vendor/promo-tarefas/adapters/supabaseModelosAviso";
import { criarFonteDeRobos } from "@/vendor/promo-tarefas/adapters/supabaseRobosTarefa";
import { useUsuarioTarefasId } from "./useUsuarioTarefasId";

/** `sistema` do Supply em `tarefas`, `tarefa_quadros` e `regras_tarefa` (E076). */
export const SISTEMA_TAREFAS = "supply";

let registrado = false;

/**
 * Registra o adaptador do modulo promo-tarefas no vocabulario do Supply (E076):
 * fonte na tabela `tarefas` com `sistema = 'supply'`, identidade pelo
 * `colaborador_id` de `acesso_usuario` e as abas opcionais de regras, robos e
 * modelos de aviso (RPCs do motor `promo_tarefas_modelo`).
 */
export function registrarTarefasDoSupply(): void {
  if (registrado) return;
  registrado = true;

  const cliente = supabase as unknown as ClienteSupabase;
  registrarAdaptadorTarefas({
    fonte: criarFonteTarefas(cliente, { sistema: SISTEMA_TAREFAS }),
    useUsuarioId: useUsuarioTarefasId,
    regras: criarFonteDeRegras(cliente),
    robos: criarFonteDeRobos(cliente),
    avisos: criarFonteDeAvisos(cliente),
    log: { error: (...args: unknown[]) => console.error("[tarefas]", ...args) },
  });
}
