import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { SupplierIntelligenceConsole } from '../SupplierIntelligenceConsole';
import type { SupplierHistory } from '@/hooks/usePurchaseHistory';

// Regressao: a matriz plotava no eixo Y `100 - averageDiscount * 2` ("mocked logic for cost
// efficiency") e exibia uma previsao de preco fixa no codigo ("Aluminio deve subir 8% no proximo
// mes") como se fosse IA. Nenhum dos dois tinha fonte. Agora os eixos vem dos pedidos e, sem
// dado, nada e plotado — a ausencia e declarada em texto, nao desenhada em zero.

// recharts ResponsiveContainer usa ResizeObserver, ausente no jsdom
vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });

const base: SupplierHistory = {
  id: 's1',
  name: 'Fornecedor A',
  cnpj: '00000000000000',
  avgDeliveryDays: 10,
  onTimeRate: 90,
  onTimeRateMeasured: 90,
  onTimeSampleSize: 10,
  slaDiscardedNoDeliveryDate: 0,
  qualityScore: 4,
  totalOrders: 14,
  orderCount: 12,
  totalSpent: 50000,
  averageOrderValue: 4166,
  averageDiscount: 3.9,
  averageDiscountMeasured: 3.5,
  discountedOrders: 4,
  bestDiscount: 6,
  productCount: 5,
  returnRate: 0,
  monthlyVolume: [],
};

const renderConsole = (suppliers: SupplierHistory[]) =>
  render(
    <MemoryRouter>
      <SupplierIntelligenceConsole suppliers={suppliers} />
    </MemoryRouter>,
  );

describe('SupplierIntelligenceConsole — nenhuma métrica inventada', () => {
  it('não renderiza eixo de "eficiência de custo" nem previsão de IA', () => {
    renderConsole([base]);
    expect(screen.queryByText(/Efici[êe]ncia (de )?Custo/i)).toBeNull();
    expect(screen.queryByText(/Neural/i)).toBeNull();
    expect(screen.queryByText(/IA Predictive/i)).toBeNull();
    expect(screen.queryByText(/deve subir 8%/i)).toBeNull();
    expect(screen.queryByText(/sazona/i)).toBeNull();
    expect(screen.queryByText(/PEDIDO PREDITIVO/i)).toBeNull();
  });

  it('declara no subtítulo a conta que o código executa e diz que previsão de preço não existe', () => {
    renderConsole([base]);
    // O denominador real exige previsao E data de entrega: o texto tem de dizer isso.
    expect(
      screen.getByText(
        /pedidos entregues no prazo ÷ pedidos entregues que tinham data de previsão e\s+data de entrega registradas/i,
      ),
    ).toBeTruthy();
    expect(screen.getByText(/não existe modelo de previsão/i)).toBeTruthy();
  });

  it('não promete mais do que garante: sem "nenhum número é estimado nesta tela"', () => {
    // A mesma pagina tem, em outra aba, `60 + bestDiscount * 2`
    // (SourcingHistoryConsole.tsx:189). A frase valia pela tela toda e era falsa.
    renderConsole([base]);
    expect(screen.queryByText(/estimado nesta tela/i)).toBeNull();
  });

  it('rotula a amostra por pedido, não por linha de item', () => {
    // `totalOrders` (14) e contagem de LINHA DE ITEM; o rotulo "pedido(s)" tem de usar
    // `orderCount` (12).
    renderConsole([base]);
    expect(screen.getByText('90% SLA')).toBeTruthy();
    expect(
      screen.getByText(/10 pedido\(s\) entregue\(s\) com previsão e data\s+de entrega/i),
    ).toBeTruthy();
    expect(screen.getByText('3.5% Médio')).toBeTruthy();
    expect(screen.getByText('4 de 12 pedido(s) com desconto')).toBeTruthy();
    expect(screen.queryByText(/de 14 pedido/)).toBeNull();
  });

  it('declara quantos pedidos entregues ficaram fora do SLA por falta de data de entrega', () => {
    renderConsole([{ ...base, slaDiscardedNoDeliveryDate: 2 }]);
    expect(
      screen.getByText(/2 pedido\(s\) marcado\(s\) como entregue\(s\)[\s\S]*sem data de entrega/i),
    ).toBeTruthy();
  });
});

describe('SupplierIntelligenceConsole — ausência não vira zero', () => {
  it('sem SLA medível: fora do gráfico, nomeado e com o motivo', () => {
    renderConsole([{ ...base, onTimeRateMeasured: null, onTimeSampleSize: 0 }]);
    expect(screen.getByText(/Sem dado para posicionar fornecedor na matriz/i)).toBeTruthy();
    expect(screen.queryByText(/% SLA/)).toBeNull();
    expect(
      screen.getByText(/1 fornecedor\(es\) fora do gráfico por não ter pedido\s+entregue/i),
    ).toBeTruthy();
    expect(
      screen.getByText(/Nenhum pedido entregue com previsão e data de entrega registradas/i),
    ).toBeTruthy();
  });

  it('sem desconto registrado: não é plotado em y=0 e o SLA medido continua visível', () => {
    renderConsole([
      { ...base, averageDiscount: 0, averageDiscountMeasured: null, discountedOrders: 0 },
    ]);
    expect(screen.getByText(/Nenhum desconto registrado nos pedidos/i)).toBeTruthy();
    expect(screen.queryByText(/% Médio/)).toBeNull();
    // fora do grafico, mas o SLA medido nao se perde
    expect(
      screen.getByText(/fora do gráfico por não ter\s+nenhum pedido com desconto/i),
    ).toBeTruthy();
    expect(screen.getByText(/Fornecedor A 90% em 10 pedido\(s\)/i)).toBeTruthy();
    // nenhum ponto no grafico: o estado vazio e o que aparece
    expect(screen.getByText(/Sem dado para posicionar fornecedor na matriz/i)).toBeTruthy();
  });

  it('sem nenhum fornecedor: estado vazio, sem número algum', () => {
    renderConsole([]);
    expect(screen.getByText(/Sem dado para posicionar fornecedor na matriz/i)).toBeTruthy();
    expect(screen.queryByText(/% SLA/)).toBeNull();
    expect(screen.getByText(/Nenhum fornecedor com pedido registrado/i)).toBeTruthy();
  });
});

describe('SupplierIntelligenceConsole — risco avaliado em todos os fornecedores', () => {
  it('devolução alta sem SLA medível ainda cai em Atenção Crítica', () => {
    // Regressao: o card passou a buscar risco so entre fornecedores com SLA medivel, embora
    // `returnRate` nao dependa de data de previsao nenhuma.
    renderConsole([
      base,
      {
        ...base,
        id: 's2',
        name: 'Fornecedor Ruim',
        onTimeRateMeasured: null,
        onTimeSampleSize: 0,
        returnRate: 66.7,
      },
    ]);
    expect(screen.getByText('Fornecedor Ruim')).toBeTruthy();
    expect(screen.getByText(/devolução\/cancelamento 66.7%/i)).toBeTruthy();
    expect(screen.getByText(/SLA[\s\S]*não medido/i)).toBeTruthy();
    expect(screen.queryByText(/Nenhum risco detectado/i)).toBeNull();
    expect(screen.queryByText(/não há base para avaliar risco/i)).toBeNull();
  });

  it('"Nenhum risco detectado" declara quantos fornecedores foram avaliados', () => {
    renderConsole([
      base,
      { ...base, id: 's2', name: 'Fornecedor B', onTimeRateMeasured: null, onTimeSampleSize: 0 },
    ]);
    expect(screen.getByText(/Nenhum risco detectado/i)).toBeTruthy();
    expect(
      screen.getByText(
        /2 fornecedor\(es\) avaliados por\s+devolução\/cancelamento; 1 com SLA medido/i,
      ),
    ).toBeTruthy();
  });

  it('SLA medido abaixo de 70% continua caindo em Atenção Crítica', () => {
    renderConsole([
      { ...base, name: 'Fornecedor Lento', onTimeRateMeasured: 40, onTimeSampleSize: 5 },
    ]);
    // o mesmo nome aparece em 'Melhor SLA' (e o unico com SLA medido) e em 'Atencao Critica'
    expect(screen.getAllByText('Fornecedor Lento').length).toBeGreaterThan(0);
    expect(screen.getByText(/SLA 40% em 5 pedido\(s\)/i)).toBeTruthy();
  });
});
