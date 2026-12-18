// Validacao pura do grafo de etapas de um template de workflow (sem Supabase, testavel).
// Regra vem do motor: supabase/functions/workflow-engine/index.ts busca o no 'start' com
// .single() (exige exatamente um) e a aresta que sai dele tambem com .single() (exige uma).
export type TipoEtapa = "start" | "end" | "approval" | "condition" | "action" | "delay";

export const TIPOS_ETAPA: ReadonlyArray<{ valor: TipoEtapa; rotulo: string }> = [
  { valor: "start", rotulo: "Início" },
  { valor: "approval", rotulo: "Aprovação" },
  { valor: "condition", rotulo: "Condição" },
  { valor: "action", rotulo: "Ação" },
  { valor: "delay", rotulo: "Espera" },
  { valor: "end", rotulo: "Fim" },
];

export type EtapaGrafo = { id: string; type: TipoEtapa };
export type ArestaGrafo = { source_node_id: string; target_node_id: string };

/** Lista os problemas que impedem o motor de iniciar o template; vazia = pode ativar. */
export const validarGrafoParaAtivar = (
  etapas: ReadonlyArray<EtapaGrafo>,
  arestas: ReadonlyArray<ArestaGrafo>,
): string[] => {
  const problemas: string[] = [];
  const inicios = etapas.filter((e) => e.type === "start");
  if (inicios.length === 0) {
    problemas.push("Falta a etapa de Início: o motor aborta com “Start node not found”.");
  } else if (inicios.length > 1) {
    problemas.push("Há mais de uma etapa de Início: o motor exige exatamente uma.");
  } else {
    const saidas = arestas.filter((a) => a.source_node_id === inicios[0].id).length;
    if (saidas === 0) problemas.push("A etapa de Início não tem conexão de saída.");
    else if (saidas > 1) problemas.push("A etapa de Início tem mais de uma conexão de saída: o motor exige uma só.");
  }
  if (!etapas.some((e) => e.type === "end")) problemas.push("Falta uma etapa de Fim.");
  return problemas;
};
