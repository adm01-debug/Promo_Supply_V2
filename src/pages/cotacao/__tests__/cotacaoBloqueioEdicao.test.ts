import { describe, it, expect, vi } from 'vitest';
import { motivoBloqueioCotacao } from '../cotacaoHelpers';

vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));

describe('motivoBloqueioCotacao', () => {
  it('libera cotacao nao selecionada em solicitacao ainda em cotacao', () => {
    expect(motivoBloqueioCotacao({ selecionada: false }, 'em_cotacao')).toBeNull();
    expect(motivoBloqueioCotacao({}, 'pendente')).toBeNull();
    expect(motivoBloqueioCotacao({ selecionada: false }, 'aprovada')).toBeNull();
    expect(motivoBloqueioCotacao({ selecionada: false }, undefined)).toBeNull();
  });

  it('bloqueia a cotacao selecionada (preco congelado)', () => {
    expect(motivoBloqueioCotacao({ selecionada: true }, 'em_cotacao')).toContain('congelado');
  });

  it('bloqueia toda cotacao quando a solicitacao ja virou pedido', () => {
    expect(motivoBloqueioCotacao({ selecionada: false }, 'em_andamento')).toContain('virou pedido');
    expect(motivoBloqueioCotacao({ selecionada: false }, 'concluida')).toContain('virou pedido');
  });
});
