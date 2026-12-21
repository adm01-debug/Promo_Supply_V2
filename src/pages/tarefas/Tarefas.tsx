import { registrarTarefasDoSupply } from "@/features/tarefas/registrarTarefas";
import { TasksModule } from "@/vendor/promo-tarefas";

registrarTarefasDoSupply();

/**
 * E076 — quadro de tarefas do Promo Supply (modulo promo-tarefas): lista,
 * quadro e agenda das tarefas do sistema `supply` (Compras), mais as abas de
 * regras e robos quando a sessao tem permissao (RPCs `tarefas_pode_configurar*`).
 */
export default function Tarefas() {
  return <TasksModule />;
}
