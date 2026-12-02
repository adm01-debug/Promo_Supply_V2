import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MFASettings } from '../MFASettings';

// Fix MFA: com o portao de login ligado, esta tela e a UNICA saida self-service
// de quem tem fator verificado. O botao "Desativar MFA" nao pode depender do
// espelho em `mfa_settings` (que divergia), e erro de leitura nao pode virar
// "Inativo" — isso esconderia o 2FA ativo e o botao que o desliga.

const h = vi.hoisted(() => ({
  isMFAEnabled: false,
  isLoading: false,
  erroFatores: null as null | Error,
  mfaSettings: null as null | Record<string, unknown>,
  recarregarFatores: vi.fn(),
}));

vi.mock('@/hooks/useMFA', () => ({
  useMFA: () => ({
    mfaSettings: h.mfaSettings,
    isMFAEnabled: h.isMFAEnabled,
    isLoading: h.isLoading,
    erroFatores: h.erroFatores,
    recarregarFatores: h.recarregarFatores,
    disableMFA: { mutateAsync: vi.fn(), isPending: false },
  }),
}));

vi.mock('@/lib/feedbackToast', () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));

describe('MFASettings: a saida existe sempre que o portao estiver ligado', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.isMFAEnabled = false;
    h.isLoading = false;
    h.erroFatores = null;
    h.mfaSettings = null;
  });

  it('fator verificado com espelho em false ainda oferece Desativar', () => {
    // `isMFAEnabled` vem dos fatores (useMFA), nao de `mfa_settings.mfa_enabled`.
    h.isMFAEnabled = true;
    h.mfaSettings = { id: 'e1', user_id: 'u1', mfa_enabled: false };

    render(<MFASettings />);

    expect(screen.getByRole('button', { name: /Desativar MFA/i })).toBeInTheDocument();
    expect(screen.getByText('Ativo')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Configurar Autenticação/i })).not.toBeInTheDocument();
  });

  it('erro de leitura mostra erro, nunca "Inativo" com botao de configurar', () => {
    h.erroFatores = new Error('network');

    render(<MFASettings />);

    expect(screen.getByText(/Falha ao consultar os fatores/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Tentar de novo/i })).toBeInTheDocument();
    expect(screen.queryByText('Inativo')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Configurar Autenticação/i })).not.toBeInTheDocument();
  });

  it('sem fator nenhum a tela oferece ativar (e avisa que nao ha recuperacao)', () => {
    h.isMFAEnabled = false;

    render(<MFASettings />);

    expect(screen.getByText('Inativo')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Configurar Autenticação/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Desativar MFA/i })).not.toBeInTheDocument();
  });
});
