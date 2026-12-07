import { describe, it, expect, vi } from 'vitest';
import { mensagemExclusaoCotacaoComPedido } from '@/features/cotacoes';
import { motivoBloqueioCotacao } from '../cotacaoHelpers';

vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
vi.mock('@/features/auth', () => ({ useAuth: () => ({}) }));
vi.mock('@/hooks/useRealtimeSubscription', () => ({ useRealtimeSubscription: () => undefined }));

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

  it('bloqueia a cotacao ligada a pedido, mesmo nao selecionada e com a solicitacao ainda aberta', () => {
    const motivo = motivoBloqueioCotacao({ selecionada: false }, 'aprovada', ['PED-0042']);
    expect(motivo).toContain('PED-0042');
    expect(motivo).toContain('congelado');
    expect(motivoBloqueioCotacao({}, 'em_cotacao', ['PED-1', 'PED-2'])).toContain('PED-1, PED-2');
  });

  it('lista vazia de pedidos nao bloqueia', () => {
    expect(motivoBloqueioCotacao({ selecionada: false }, 'em_cotacao', [])).toBeNull();
  });
});

describe('mensagemExclusaoCotacaoComPedido', () => {
  it('traduz a FK de pedido (23503) e ignora outros erros', () => {
    const fk = { code: '23503', message: 'violates foreign key constraint "pedidos_cotacao_id_fkey" on table "pedidos"' };
    expect(mensagemExclusaoCotacaoComPedido(fk)).toContain('pedido ligado');
    expect(mensagemExclusaoCotacaoComPedido({ code: '23503', message: 'on table "outra"' })).toBeNull();
    expect(mensagemExclusaoCotacaoComPedido({ code: '42501', message: 'pedidos' })).toBeNull();
    expect(mensagemExclusaoCotacaoComPedido(null)).toBeNull();
  });
});
