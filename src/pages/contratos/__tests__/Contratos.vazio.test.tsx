import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

// Regressao: a tabela de contratos nao tinha estado vazio -- com a busca ou os
// filtros sem resultado sobrava o cabecalho de uma tabela em branco.

const CONTRATOS = [
  {
    id: 'c1',
    title: 'Contrato de fornecimento',
    contract_number: 'CT-001',
    supplier_name: 'Fornecedor Alfa',
    status: 'active',
    contract_type: 'supply',
    end_date: '2030-01-01',
    total_value: 1000,
    created_at: '2026-01-01',
  },
];

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => ({
      select: () => ({ order: () => Promise.resolve({ data: CONTRATOS, error: null }) }),
    }),
  },
}));
vi.mock('@/components/compras/ContractModal', () => ({ ContractModal: () => null }));
vi.mock('@/components/compras/ContractDetailsModal', () => ({ ContractDetailsModal: () => null }));
vi.mock('@/components/compras/DigitalSignature', () => ({ DigitalSignature: () => null }));

import Contratos from '@/pages/contratos/Contratos';

const renderPage = () =>
  render(
    <MemoryRouter>
      <Contratos />
    </MemoryRouter>,
  );

describe('Contratos - estado vazio', () => {
  it('mostra o contrato da lista quando nao ha filtro', async () => {
    renderPage();
    expect(await screen.findByText('Contrato de fornecimento')).toBeTruthy();
    expect(screen.queryByText('Nenhum contrato encontrado')).toBeNull();
  });

  it('mostra o estado vazio quando a busca nao encontra nada', async () => {
    renderPage();
    await screen.findByText('Contrato de fornecimento');
    fireEvent.change(screen.getByPlaceholderText(/Pesquisar por/), { target: { value: 'inexistente' } });
    expect(await screen.findByText('Nenhum contrato encontrado')).toBeTruthy();
    expect(screen.queryByText('Contrato de fornecimento')).toBeNull();
  });
});
