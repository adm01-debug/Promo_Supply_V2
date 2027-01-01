/**
 * E-mail com vinculo ATIVO no portal do fornecedor e' conta externa (migration 20270111120000):
 * criado por SCIM enquanto o convite esta pendente, o "funcionario" nasceria `supplier`, sem
 * profile nem papel, e ficaria trancado sem mensagem. Le o resultado da consulta a
 * `fornecedor_usuarios`; tabela ainda inexistente (edge publicada antes da migration) = sem vinculo.
 */
export function temVinculoNoPortal(consulta: {
  data: unknown[] | null;
  error: { code?: string; message?: string } | null;
}): boolean {
  if (consulta.error) {
    if (consulta.error.code === "PGRST205" || consulta.error.code === "42P01") return false;
    throw consulta.error;
  }
  return (consulta.data?.length ?? 0) > 0;
}
