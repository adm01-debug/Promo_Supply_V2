import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const consulta = vi.hoisted(() => ({ resposta: { data: [] as unknown[] | null, error: null as { message: string } | null }, chamadas: [] as unknown[][] }));
vi.mock('@/integrations/supabase/client', () => {
  const elo: Record<string, unknown> = {};
  for (const nome of ['select', 'eq', 'is']) elo[nome] = (...args: unknown[]) => { consulta.chamadas.push([nome, ...args]); return elo; };
  elo.order = () => Promise.resolve(consulta.resposta);
  return { supabase: { from: (t: string) => { consulta.chamadas.push(['from', t]); return elo; } } };
});

import { AvisosRecusadosPeloFinanceiro } from '../AvisosRecusadosPeloFinanceiro';

const montar = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AvisosRecusadosPeloFinanceiro pedidoId="oc-1" />
    </QueryClientProvider>,
  );

describe('AvisosRecusadosPeloFinanceiro', () => {
  beforeEach(() => { consulta.chamadas.length = 0; consulta.resposta = { data: [], error: null }; });

  it('sem recusa aberta, não mostra nada', async () => {
    const { container } = montar();
    await waitFor(() => expect(consulta.chamadas).toContainEqual(['is', 'resolvido_em', null]));
    expect(consulta.chamadas).toContainEqual(['eq', 'pedido_id', 'oc-1']);
    expect(container).toBeEmptyDOMElement();
  });

  it('mostra o que foi recusado, quando e a frase do Financeiro', async () => {
    consulta.resposta = {
      data: [
        { aviso_id: 'a', aviso_tipo: 'pagamento.solicitado', texto: 'As parcelas não somam o total da compra.', recusado_em: '2026-12-29T13:05:00Z' },
        { aviso_id: 'b', aviso_tipo: 'tipo.novo', texto: 'Fale com o Financeiro.', recusado_em: '2026-12-29T12:00:00Z' },
      ],
      error: null,
    };
    montar();
    expect(await screen.findByText('Pedido de pagamento, em 29/12/2026 10:05')).toBeInTheDocument();
    expect(screen.getByText('As parcelas não somam o total da compra.')).toBeInTheDocument();
    expect(screen.getByText('Aviso de Compras, em 29/12/2026 09:00')).toBeInTheDocument();
  });

  it('se a consulta falha, diz que não conferiu, em vez de parecer que está tudo certo', async () => {
    consulta.resposta = { data: null, error: { message: 'x' } };
    montar();
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível conferir');
  });
});
