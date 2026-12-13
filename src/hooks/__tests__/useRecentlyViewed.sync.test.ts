import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useRecentlyViewed, useTrackPageView } from '../useRecentlyViewed';

// A busca monta uma instância do hook e a casca (MainLayout) monta outra: sem sincronia a
// página visitada era gravada só no localStorage e a seção "Visualizados recentemente"
// continuava mostrando a lista do mount.
describe('useRecentlyViewed entre instâncias', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('instância que não gravou recebe o item adicionado pela outra', () => {
    const casca = renderHook(() => useRecentlyViewed());
    const busca = renderHook(() => useRecentlyViewed());

    act(() => {
      casca.result.current.addRecentItem({ id: '/pedidos', type: 'page', title: 'Pedidos', url: '/pedidos' });
    });

    expect(busca.result.current.recentItems.map((item) => item.id)).toEqual(['/pedidos']);
  });

  it('remover em uma instância remove na outra', () => {
    const casca = renderHook(() => useRecentlyViewed());
    const busca = renderHook(() => useRecentlyViewed());

    act(() => {
      casca.result.current.addRecentItem({ id: '/cotacao', type: 'page', title: 'Cotações', url: '/cotacao' });
    });
    act(() => {
      busca.result.current.removeRecentItem('/cotacao');
    });

    expect(casca.result.current.recentItems).toHaveLength(0);
  });

  it('useTrackPageView grava a página visitada e não grava id vazio', () => {
    const busca = renderHook(() => useRecentlyViewed());

    renderHook(() => useTrackPageView('/fornecedores', 'Fornecedores'));
    renderHook(() => useTrackPageView('', 'Início'));

    expect(busca.result.current.recentItems.map((item) => item.title)).toEqual(['Fornecedores']);
  });
});
