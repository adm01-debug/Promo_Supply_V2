import { VisualComparadorCotacoes } from '@/components/compras/VisualComparadorCotacoes';

/**
 * Harness dev-only para E2E dos graficos de comparacao de cotacoes
 * (radar / barras / prazo / donut de score) em recharts 3.
 *
 * O componente real nao tem dependencia de dados: recebe `cotacoes` por prop,
 * entao este harness permite monta-lo sem sessao autenticada.
 * Rota registrada apenas quando `import.meta.env.DEV` e verdadeiro.
 */
const COTACOES = [
  {
    id: 'c1',
    fornecedor: 'Fornecedor Alpha',
    valorUnitario: 10,
    quantidadeDisponivel: 500,
    prazoEntrega: 5,
    frete: 50,
    condicaoPagamento: '30 dias',
    total: 1050,
    rating: 4.8,
  },
  {
    id: 'c2',
    fornecedor: 'Fornecedor Beta',
    valorUnitario: 11,
    quantidadeDisponivel: 800,
    prazoEntrega: 3,
    frete: 40,
    condicaoPagamento: 'a vista',
    total: 1140,
    rating: 4.2,
  },
  {
    id: 'c3',
    fornecedor: 'Fornecedor Gamma',
    valorUnitario: 9.5,
    quantidadeDisponivel: 300,
    prazoEntrega: 9,
    frete: 70,
    condicaoPagamento: '45 dias',
    total: 1020,
    rating: 3.9,
  },
];

const VisualComparadorChartsHarness = () => (
  <div data-testid="comparador-harness" className="p-6">
    <VisualComparadorCotacoes
      cotacoes={COTACOES}
      quantidade={100}
      onSelecionar={() => undefined}
    />
  </div>
);

export default VisualComparadorChartsHarness;
