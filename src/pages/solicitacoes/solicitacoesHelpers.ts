/**
 * E051: o conteudo desta regra mudou de casa para `src/lib/solicitacoesHelpers`.
 *
 * Motivo: `useSolicitacoes` (features) usa a mesma regra de transicao que a tela.
 * Importar daqui fechava o ciclo
 * `useSolicitacoes -> features/solicitacoes/index -> solicitacoesHelpers`,
 * porque este arquivo importa o tipo `Solicitacao` do barril da feature.
 * O barril nao pode ser quebrado (ele exporta o hook), entao a regra sai da pasta.
 */
export * from "@/lib/solicitacoesHelpers";
