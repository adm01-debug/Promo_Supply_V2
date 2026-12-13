import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

// QA J10-13: o carrinho SPOT adicionava sempre 1 unidade. O minimo do fornecedor
// (lote) existe no PIM em `min_quantity`; a tela agora mostra o campo de
// quantidade com esse piso e recusa valor abaixo dele antes de chamar a edge.
const estado = vi.hoisted(() => ({ produtos: [] as Array<Record<string, unknown>> }));

vi.mock('../useSpotCatalog', () => ({
  SPOT_CATALOG_PAGE_SIZE: 60,
  useSpotProducts: () => ({ data: estado.produtos, isLoading: false }),
  useSpotSkus: () => ({ data: [] }),
  useSpotStock: () => ({ data: [] }),
}));

const toastErro = vi.hoisted(() => vi.fn());
vi.mock('@/lib/feedbackToast', () => ({ toast: { error: toastErro, success: vi.fn(), info: vi.fn(), warning: vi.fn() } }));

import { SpotCatalogTab } from '../SpotCatalogTab';

const produto = (over: Record<string, unknown> = {}) => ({
  reference: 'REF-50',
  name: 'Caneca com lote minimo',
  category_name: 'Canecas',
  brand: 'SPOT',
  main_image_url: null,
  catalogs: [],
  type_code_legacy: null,
  type_code_new: null,
  country_of_origin: null,
  synced_at: '2026-12-12T10:00:00.000Z',
  min_quantity: 50,
  ...over,
});

describe('SpotCatalogTab / quantidade minima (QA J10-13)', () => {
  beforeEach(() => {
    estado.produtos = [produto()];
    toastErro.mockClear();
  });

  it('mostra o lote minimo no rotulo e ja preenche o campo com ele', () => {
    render(<SpotCatalogTab onAddToCart={() => {}} />);

    expect(screen.getByLabelText(/Quantidade \(mínimo 50\)/)).toBeTruthy();
    const campo = screen.getByLabelText(/Quantidade/) as HTMLInputElement;
    expect(campo.value).toBe('50');
  });

  it('adiciona ao carrinho com o lote minimo, nao com 1', async () => {
    const adicionar = vi.fn();
    render(<SpotCatalogTab onAddToCart={adicionar} />);

    await userEvent.click(screen.getByRole('button', { name: /Adicionar Caneca com lote minimo/ }));

    expect(adicionar).toHaveBeenCalledWith('REF-50', 50);
  });

  it('recusa quantidade abaixo do minimo e nao chama a edge', async () => {
    const adicionar = vi.fn();
    render(<SpotCatalogTab onAddToCart={adicionar} />);

    const campo = screen.getByLabelText(/Quantidade/) as HTMLInputElement;
    await userEvent.clear(campo);
    await userEvent.type(campo, '10');
    await userEvent.click(screen.getByRole('button', { name: /Adicionar Caneca com lote minimo/ }));

    expect(adicionar).not.toHaveBeenCalled();
    expect(toastErro).toHaveBeenCalledWith('A quantidade mínima deste produto é 50.');
  });

  it('sem minimo no PIM, o campo nasce em 1 e aceita qualquer quantidade', async () => {
    estado.produtos = [produto({ min_quantity: null })];
    const adicionar = vi.fn();
    render(<SpotCatalogTab onAddToCart={adicionar} />);

    const campo = screen.getByLabelText(/Quantidade/) as HTMLInputElement;
    expect(campo.value).toBe('1');

    await userEvent.clear(campo);
    await userEvent.type(campo, '7');
    await userEvent.click(screen.getByRole('button', { name: /Adicionar Caneca com lote minimo/ }));

    expect(adicionar).toHaveBeenCalledWith('REF-50', 7);
  });
});
