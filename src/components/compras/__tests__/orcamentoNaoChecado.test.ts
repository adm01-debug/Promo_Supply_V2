import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect, vi } from 'vitest';
import { motivoParaNaoEnviarSolicitacao } from '../NovaSolicitacaoModal';

// O helper e puro, mas mora no mesmo modulo do modal, que instancia o client do
// Supabase no import (e exige env). O teste nao usa o client para nada.
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: () => ({}), storage: { from: () => ({ upload: () => Promise.resolve({ error: null }) }) } },
}));

// QA J1-07: `check_budget_availability` falhando (rede, RLS, timeout) virava
// setBudgetCheck(null), que e o mesmo valor de "ainda nao checado" -- o
// FINALIZAR voltava a ficar liberado e a solicitacao entrava como se houvesse
// saldo. Estourar o orcamento so aparecia depois, na aprovacao ou no pedido.

describe('motivoParaNaoEnviarSolicitacao (QA J1-07)', () => {
  it('recusa quando a consulta de saldo nao devolveu resposta', () => {
    const motivo = motivoParaNaoEnviarSolicitacao(true, null);

    expect(motivo).not.toBeNull();
    expect(motivo).toContain('nao foi enviada');
  });

  it('recusa quando o centro de custo nao tem saldo', () => {
    const motivo = motivoParaNaoEnviarSolicitacao(true, { available: false });

    expect(motivo).toContain('Saldo insuficiente');
  });

  it('libera quando o orcamento respondeu que ha saldo', () => {
    expect(motivoParaNaoEnviarSolicitacao(true, { available: true })).toBeNull();
  });

  it('libera a solicitacao sem centro de custo ou sem valor, que nao passa pelo orcamento', () => {
    expect(motivoParaNaoEnviarSolicitacao(false, null)).toBeNull();
  });
});

describe('NovaSolicitacaoModal - a recusa esta ligada na tela (QA J1-07)', () => {
  const fonte = readFileSync(
    join(process.cwd(), 'src/components/compras/NovaSolicitacaoModal.tsx'),
    'utf-8',
  );

  it('o FINALIZAR fica bloqueado quando a checagem de saldo falhou', () => {
    // O botao do FINALIZAR e o unico que olha o resultado do orcamento.
    const disabled = fonte
      .match(/disabled=\{isSubmitting[^}\n]*\}/g)
      ?.find((trecho) => trecho.includes('budgetCheck')) ?? '';

    expect(disabled).toContain('checagemDeSaldoFalhou');
  });

  it('o handleSubmit consulta o orcamento antes do insert, e nao depois', () => {
    const corpo = fonte.slice(fonte.indexOf('const handleSubmit'));
    const posicaoDaRecusa = corpo.indexOf('motivoParaNaoEnviarSolicitacao(');
    const posicaoDoInsert = corpo.indexOf(".from('solicitacoes')");

    expect(posicaoDaRecusa).toBeGreaterThan(-1);
    expect(posicaoDoInsert).toBeGreaterThan(posicaoDaRecusa);
  });
});
